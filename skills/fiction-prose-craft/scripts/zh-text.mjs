// Renwei MIT (mol), filesystem helpers removed; original column offsets retained.
// Local portable adaptation; quote state is document-scoped.


const HAN_G = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/gu;
const LETTER = /[\p{L}\p{N}]/u;
const LETTER_G = /[\p{L}\p{N}]/gu;
const CN_NUM = '0-9零〇一二两兩三四五六七八九十百千万萬';
const CHAPTER_TITLE = new RegExp(`^第\\s*[${CN_NUM}]+\\s*[章回节節卷集](?:\\s|$|[：:，,、·\\-—])`, 'u');

const TERMINAL = new Set(['。', '！', '？', '!', '?']);
const ELLIPSIS = new Set(['…', '⋯']);
const QUOTE_CLOSERS = new Set(['”', '’', '」', '』', '"', "'"]);
const CLOSERS = new Set([...QUOTE_CLOSERS, '）', ')', '】', '》', ']']);
const OPEN_QUOTES = new Set(['“', '「', '『', '‘']);
const CLOSE_QUOTES = new Set(['”', '」', '』', '’']);


export function countHan(text) {
  return text.match(HAN_G)?.length ?? 0;
}

export function countLetters(text) {
  return text.match(LETTER_G)?.length ?? 0;
}

export function countChars(text) {
  return text.replace(/\s/gu, '').length;
}

export function isLetter(ch) {
  return ch !== undefined && LETTER.test(ch);
}

export function isChapterTitle(line) {
  return CHAPTER_TITLE.test(line) && countLetters(line) <= 30;
}

function frontMatterEnd(lines) {
  if (lines[0]?.trim() !== '---') return -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === '---') return i;
  }
  return -1;
}

/** 把正文拆成段落：每个非空行算一段，跳过 Markdown 标题、分隔线、注释、代码块、front matter 和"第N章"标题行。 */
export function paragraphs(text) {
  const lines = text.split('\n');
  const skipUntil = frontMatterEnd(lines);
  const out = [];
  let fence = false;
  let comment = false;
  const quoteState = { depth: 0, straight: false };
  for (let i = skipUntil + 1; i < lines.length; i++) {
    const t = lines[i].trim();
    if (/^(```|~~~)/.test(t)) {
      fence = !fence;
      continue;
    }
    if (fence) continue;
    if (comment) {
      if (t.includes('-->')) comment = false;
      continue;
    }
    if (t.startsWith('<!--')) {
      if (!t.includes('-->')) comment = true;
      continue;
    }
    if (!t) continue;
    if (/^#{1,6}(\s|$)/.test(t)) continue;
    if (/^([-*_=]\s*){3,}$/.test(t)) continue;
    if (isChapterTitle(t)) continue;
    const body=t.replace(/^>\s?/, '');
    out.push({ line: i + 1, columnOffset: lines[i].indexOf(t)+t.length-body.length, text: body, mask: dialogueMask(body, quoteState) });
  }
  return out;
}

/** 中文分句。“……！”他说。 这类引语加说话人算一句；句中的省略号不断句。 */
export function sentences(text) {
  const out = [];
  const chars = Array.from(text);
  let buf = '';
  const push = () => {
    const s = buf.trim();
    if (countLetters(s) > 0) out.push(s);
    buf = '';
  };
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    buf += c;
    let end = TERMINAL.has(c);
    if (!end && ELLIPSIS.has(c)) {
      const next = chars[i + 1];
      end = next === undefined || CLOSERS.has(next) || /\s/u.test(next);
    }
    if (!end) continue;
    let closedQuote = false;
    while (i + 1 < chars.length) {
      const n = chars[i + 1];
      if (TERMINAL.has(n) || ELLIPSIS.has(n)) {
        buf += n;
        i++;
        closedQuote = false;
      } else if (CLOSERS.has(n)) {
        buf += n;
        i++;
        closedQuote = QUOTE_CLOSERS.has(n);
      } else {
        break;
      }
    }
    if (closedQuote && isLetter(chars[i + 1])) continue;
    push();
  }
  push();
  return out;
}

/** 返回与 text 等长的数组，1 表示该位置在引号（对话）里。 */
export function dialogueMask(text, state = { depth: 0, straight: false }) {
  const mask = new Uint8Array(text.length);
  let { depth, straight } = state;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (OPEN_QUOTES.has(c)) {
      depth++;
      mask[i] = 1;
    } else if (CLOSE_QUOTES.has(c)) {
      mask[i] = 1;
      if (depth > 0) depth--;
    } else if (c === '"') {
      mask[i] = 1;
      straight = !straight;
    } else {
      mask[i] = depth > 0 || straight ? 1 : 0;
    }
  }
  state.depth = depth;
  state.straight = straight;
  return mask;
}

/**
 * 只保留对话（keep = 1）或只保留叙述（keep = 0）。被遮住的字符换成"。"，
 * 让正则把遮住的部分当成句子边界，不会跨过它去匹配。
 */
export function maskText(text, mask, keep) {
  let out = '';
  for (let i = 0; i < text.length; i++) out += mask[i] === keep ? text[i] : '。';
  return out;
}

export function dialogueRatio(paras) {
  let inside = 0;
  let total = 0;
  const state = { depth: 0, straight: false };
  for (const p of paras) {
    const mask = p.mask ?? dialogueMask(p.text, state);
    for (let i = 0; i < p.text.length; i++) {
      if (isLetter(p.text[i])) {
        total++;
        if (mask[i]) inside++;
      }
    }
  }
  return total ? inside / total : 0;
}

export function mean(xs) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}

export function stdev(xs) {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
}

export function median(xs) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function round(x, digits = 2) {
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}

export function percent(x, digits = 0) {
  return `${round(x * 100, digits)}%`;
}

export function displayWidth(s) {
  let w = 0;
  for (const ch of String(s)) {
    const cp = ch.codePointAt(0);
    const wide =
      (cp >= 0x1100 && cp <= 0x115f) ||
      (cp >= 0x2e80 && cp <= 0xa4cf) ||
      (cp >= 0xac00 && cp <= 0xd7a3) ||
      (cp >= 0xf900 && cp <= 0xfaff) ||
      (cp >= 0xfe30 && cp <= 0xfe4f) ||
      (cp >= 0xff00 && cp <= 0xff60) ||
      (cp >= 0xffe0 && cp <= 0xffe6) ||
      (cp >= 0x20000 && cp <= 0x3fffd);
    w += wide ? 2 : 1;
  }
  return w;
}

export function padEnd(s, width) {
  s = String(s);
  return s + ' '.repeat(Math.max(0, width - displayWidth(s)));
}

export function padStart(s, width) {
  s = String(s);
  return ' '.repeat(Math.max(0, width - displayWidth(s))) + s;
}

/** 截取 [start, end) 附近的上下文，长了用省略号。 */
export function excerpt(text, start, end, radius = 12) {
  const from = Math.max(0, start - radius);
  const to = Math.min(text.length, end + radius);
  return (from > 0 ? '…' : '') + text.slice(from, to) + (to < text.length ? '…' : '');
}
