// From Ponytail 5.3.2 hooks/band/metrics.ts (MIT, ../../skills/LICENSE-Ponytail); webhook removed.
// Pure helpers for the band: no `$`, so the tests call them directly.

import { duration, elapsed, fmtTokens, parseCsv } from './board'
import type { Band, Tokens } from './types'

export { duration, elapsed, fmtTokens }

// Same skip rules as ponytail-map.js: tests, vendored and generated code are not "reuse".
const SKIP_DIR = /(^|\/)(node_modules|\.git|dist|build|out|vendor|venv|\.venv|__pycache__|coverage|\.next|target|migrations|fixtures|tests?|__tests__|spec)(\/|$)/
const SKIP_FILE = /(^|\/)(test_[^/]*|[^/]*(_test|\.test|\.spec|\.gen|\.min|\.d)\.[a-z]+)$/

// Top-level definitions per language, close to ponytail-map.js, plus plain JS functions.
// shortcut: regex, not a parser; nested and dynamic definitions are missed. Use tree-sitter if it matters.
const DEFS: [RegExp, RegExp[]][] = [
  [/\.py$/, [/^(?:async\s+)?def\s+([A-Za-z]\w*)/gm, /^class\s+([A-Za-z]\w*)/gm]],
  [/\.[cm]?[jt]sx?$/, [
    /^export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm,
    /^(?:async\s+)?function\*?\s+([A-Za-z_$][\w$]*)/gm,
  ]],
  [/\.go$/, [/^func\s+(?:\([^)]*\)\s*)?([A-Za-z]\w*)/gm]],
  [/\.rs$/, [/^(?:pub\s+)?(?:async\s+)?fn\s+(\w+)/gm]],
  [/\.rb$/, [/^\s*def\s+(?:self\.)?([A-Za-z]\w*[?!]?)/gm]],
]

// Lines worth a closer look; the per-language regexes above decide.
export const GREP_DEFS = '^[[:space:]]*(export|async|def|class|function|func|pub|fn)[[:space:]]'

// Names too generic to say anything about reuse.
const GENERIC = new Set(['main', 'init', 'run', 'get', 'set', 'test', 'setup', 'open', 'close', 'read', 'write', 'start', 'stop', 'load', 'save', 'update', 'create', 'delete', 'handle', 'render', 'index', 'new', 'call', 'apply'])

export const isCode = (file: string) => DEFS.some(([ext]) => ext.test(file))

export const isSource = (file: string) => isCode(file) && !SKIP_DIR.test(file) && !SKIP_FILE.test(file)

export function defsIn(file: string, text: string): string[] {
  const rules = DEFS.find(([ext]) => ext.test(file))?.[1] ?? []
  const names = new Set<string>()
  for (const re of rules) for (const m of text.matchAll(re)) if (m[1]) names.add(m[1])
  return [...names]
}

export type Hit = { file: string; line: string; text: string }

// `git grep -n` output, one "file:line:text" row each.
export const hits = (stdout: string): Hit[] =>
  stdout.split('\n').flatMap(row => {
    const m = /^(.+?):(\d+):(.*)$/.exec(row)
    return m ? [{ file: m[1] ?? '', line: m[2] ?? '', text: m[3] ?? '' }] : []
  })

// Existing definitions, name -> "file:line".
export function parseDefs(stdout: string): Map<string, string> {
  const known = new Map<string, string>()
  for (const hit of hits(stdout)) {
    if (!isSource(hit.file)) continue
    for (const name of defsIn(hit.file, hit.text.trimStart())) {
      if (!known.has(name)) known.set(name, `${hit.file}:${hit.line}`)
    }
  }
  return known
}

// Lines of `after` that `before` did not have: what an edit added.
export function addedLines(before: string, after: string): string {
  const old = new Set(before.split('\n'))
  return after.split('\n').filter(line => !old.has(line)).join('\n')
}

// Known names the added code calls, skipping its own new definitions.
export function callsIn(text: string, known: Map<string, string>, own: string[]): string[] {
  const names = new Set<string>()
  for (const m of text.matchAll(/(?<![\w$])([A-Za-z_$][\w$]*)\s*\(/g)) {
    const name = m[1] ?? ''
    if (known.has(name) && !own.includes(name) && !GENERIC.has(name.toLowerCase())) names.add(name)
  }
  return [...names]
}

const norm = (name: string) => name.toLowerCase().replace(/[_-]/g, '')

// A new definition whose name an existing one already has, ignoring case and _ (format_price vs formatPrice).
// shortcut: names only; a helper rewritten under another name (parse_price vs to_cents) is not found.
export function duplicateOf(name: string, file: string, known: Map<string, string>): string | undefined {
  for (const [other, where] of known) {
    const at = where.slice(0, where.lastIndexOf(':'))
    const sameFile = file === at || file.endsWith(`/${at}`)
    if (norm(other) === norm(name) && !sameFile) return `${other} (${where})`
  }
  return undefined
}

const TEST_RUNNER = /^(npm (run )?test|pnpm (run )?test|yarn test|bun test|npx (jest|vitest)|jest|vitest|pytest|python3? -m pytest|go test|cargo test|mvn test|gradle test|rspec|phpunit|dotnet test|node --test|deno test|make test)\b/
// Words that run the command after them: a queue, a timer, an environment, a project's runner.
const WRAPPERS = new Set(['f8-heavy', 'env', 'time', 'nice', 'timeout', 'sudo', 'command', 'exec', 'xvfb-run'])
const RUNNERS = new Set(['uv', 'poetry', 'pipenv', 'hatch', 'pdm'])

// Shell words of one command line, split into simple commands at && || ; | & and parentheses outside quotes.
function simpleCommands(line: string): string[][] {
  const commands: string[][] = []
  let words: string[] = []
  let word: string | undefined
  let quote = ''
  const endWord = () => {
    if (word !== undefined) words.push(word)
    word = undefined
  }
  const endCommand = () => {
    endWord()
    if (words.length) commands.push(words)
    words = []
  }
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!
    if (quote) {
      if (ch === quote) quote = ''
      else if (ch === '\\' && quote === '"' && i + 1 < line.length) word += line[++i]!
      else word += ch
    } else if (ch === '"' || ch === "'") {
      quote = ch
      word ??= ''
    } else if (ch === '\\' && i + 1 < line.length) word = (word ?? '') + line[++i]!
    else if (/\s/.test(ch)) {
      if (ch === '\n') endCommand()
      else endWord()
    } else if (';&|()'.includes(ch)) endCommand()
    else word = (word ?? '') + ch
  }
  endCommand()
  return commands
}

// The words a command really runs, past assignments and wrappers such as f8-heavy, timeout 600 or uv run.
function ranWords(words: string[]): string[] {
  let i = 0
  for (;;) {
    const w = words[i]
    if (w === undefined) return []
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w)) i++
    else if (WRAPPERS.has(w)) {
      i++
      // The wrapper's own options, and timeout's duration or nice's level.
      while (words[i]?.startsWith('-')) i += /^-(n|s|k|u)$/.test(words[i]!) ? 2 : 1
      if (w === 'timeout' && /^\d/.test(words[i] ?? '')) i++
    } else if (RUNNERS.has(w) && words[i + 1] === 'run') i += 2
    else return words.slice(i)
  }
}

// Whether a shell command runs a test suite, anywhere in a chain, behind a wrapper or inside bash -c; a test
// command only quoted as text, as in echo "npm test" or git commit -m "npm test", is not a run.
export function isTestCommand(command: string, depth = 0): boolean {
  return simpleCommands(command).some(words => {
    const ran = ranWords(words)
    const inner = /^(ba|z|da)?sh$/.test(ran[0] ?? '') ? ran.indexOf('-c') : -1
    if (inner > 0 && ran[inner + 1] !== undefined && depth < 3) return isTestCommand(ran[inner + 1]!, depth + 1)
    return TEST_RUNNER.test(ran.join(' '))
  })
}

// Pass and fail counts from common runners: pytest, jest/vitest, cargo, node --test, TAP.
export function testCounts(output: string): { passed?: number; failed?: number } {
  const num = (re: RegExp) => {
    const m = re.exec(output)
    return m ? Number(m[1]) : undefined
  }
  return {
    passed: num(/(\d+) (?:passed|passing)\b/) ?? num(/(?:ℹ |# )pass (\d+)/),
    failed: num(/(\d+) (?:failed|failing)\b/) ?? num(/(?:ℹ |# )fail (\d+)/),
  }
}

export function testResult(text: string, error: boolean): Band['tests'] {
  const counts = testCounts(text)
  const failure = error || (counts.failed ?? 0) > 0 || /\b[1-9]\d* (failed|failing|errors?)\b|(?:ℹ |# )fail [1-9]|^FAIL\b/m.test(text)
  return { ...counts, state: failure ? 'fail' : counts.passed ? 'pass' : 'unknown' }
}

// Status lights: the task board's glowing dot, in the official palette.
export type Tone = 'success' | 'error' | 'warning' | 'inactive'
const LIGHTS = `.success{fill:#2e7d32}.error{fill:#c62828}.warning{fill:#a86400}.inactive{fill:#87867f}@media (prefers-color-scheme:dark){.success{fill:#6abf69}.error{fill:#ef6a5a}.warning{fill:#e3a03d}.inactive{fill:#87867f}}`
const GLOW = '<filter id="g" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
const dot = (tone: Tone, cx: number, cy: number) => `<circle class="${tone}" cx="${cx}" cy="${cy}" r="4" filter="url(#g)"/>`

// One light for a row of text on surfaces that draw SVG.
export const lightSvg = (tone: Tone) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><defs>${GLOW}</defs><style>${LIGHTS}</style>${dot(tone, 8, 8)}</svg>`

export const NO_TOKENS: Tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }

type Usage = { input_tokens: number; output_tokens: number; cache_read_input_tokens: number; cache_creation_input_tokens: number }

export const addTokens = (t: Tokens, u: Usage): Tokens => ({
  input: t.input + u.input_tokens,
  output: t.output + u.output_tokens,
  cacheRead: t.cacheRead + u.cache_read_input_tokens,
  cacheWrite: t.cacheWrite + u.cache_creation_input_tokens,
})

export const totalTokens = (t: Tokens) => t.input + t.output + t.cacheRead + t.cacheWrite

export const stamp = (ms: number) => {
  const d = new Date(ms)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`
}

// The ledger keeps these English words (the board's pill reads them); people see testsZh.
export const testsLabel = (t: Band['tests']) =>
  t.state === 'unknown' ? 'unknown' : t.state === 'pass' ? `${t.passed ?? ''} passed`.trim() : t.state === 'fail' ? `${t.failed ?? ''} failed`.trim() : t.state === 'stale' ? 'stale' : 'not run'

export const testsZh = (label: string) =>
  label.replace('unknown', '未確認').replace('passed', '通過').replace('failed', '失敗').replace('not run', '未執行').replace('stale', '過期')

// Claude Code writes the session's sidebar name into its transcript on every rename.
export const TITLE_RECORD = '"type":"custom-title"'
// grep -o pattern for the model of every reply in a transcript.
export const MODEL_PATTERN = '"model":"claude-[^"]*"'

// The model that wrote most replies, from grep -o lines like "model":"claude-opus-5-5". Empty when none.
export function mainModel(grepOut: string): string {
  const count = new Map<string, number>()
  for (const m of grepOut.matchAll(/"model":"(claude-[^"]+)"/g)) count.set(m[1] ?? '', (count.get(m[1] ?? '') ?? 0) + 1)
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
}

// The newest sidebar name in transcript lines, or undefined when the session has none.
export function sessionTitle(jsonl: string): string | undefined {
  for (const line of jsonl.split('\n').reverse()) {
    if (!line.includes(TITLE_RECORD)) continue
    try {
      const r = JSON.parse(line) as { type?: unknown; customTitle?: unknown }
      if (r.type !== 'custom-title') continue
      const title = typeof r.customTitle === 'string' ? r.customTitle.trim() : ''
      return title === '' ? undefined : title.slice(0, 60)
    } catch {
      continue
    }
  }
  return undefined
}

// One session (one task) as it is exported, copied and sent.
export type Snapshot = {
  key: string
  started: string
  project: string
  name: string
  session: string
  level: string
  model: string
  cost: number | null
  lastTurn: number | null
  turns: number
  agentMs: number
  tokens: Tokens
  reuse: number | null
  reused: number
  created: number
  callersOpen: number
  tests: string
}

// A task's row in the ledger: the session and when it started (a /clear starts a new one).
export const taskKey = (session: string, startedAt: number) => `${session.slice(0, 8)}-${startedAt}`

// A band that starts again mid-session (a reload, an update, a second copy) picks up the session's
// row, so what only the band counts (tokens, agent time, the name) goes on instead of starting at zero, and a write in
// the middle of a turn keeps the turns and the model, which the band reads again only when the turn ends.
// shortcut: the ledger keeps only the token total and output, so a resumed band books the rest as input.
export function resume(b: Band, csv: string, key: string): Band {
  const [head, ...rows] = parseCsv(csv)
  const row = head ? rows.find(r => r[head.indexOf('key')] === key) : undefined
  if (!head || !row) return b
  const at = (col: string) => row[head.indexOf(col)] ?? ''
  const total = Number(at('tokens_total')) || 0
  const output = Number(at('tokens_output')) || 0
  return {
    ...b,
    name: b.name || at('name'),
    turns: Math.max(b.turns, Number(at('turns')) || 0),
    model: b.model || at('model'),
    busyMs: Math.max(b.busyMs, (Number(at('agent_minutes')) || 0) * 60000),
    tokens: total > totalTokens(b.tokens) ? { input: total - output, output, cacheRead: 0, cacheWrite: 0 } : b.tokens,
  }
}

export function snapshot(b: Band, startedAt: number, level = ''): Snapshot {
  return {
    key: taskKey(b.session, startedAt),
    started: stamp(startedAt),
    project: b.project,
    name: b.name,
    session: b.session,
    level,
    model: b.model,
    // The session's cost as /cost totals it, since its start or the last /clear.
    cost: b.spent == null ? null : +b.spent.toFixed(4),
    lastTurn: b.turnCosts[b.turnCosts.length - 1] ?? null,
    turns: b.turns,
    agentMs: b.busyMs,
    tokens: b.tokens,
    reuse: percent(b.reused.length, b.created.length) ?? null,
    reused: b.reused.length,
    created: b.created.length,
    callersOpen: b.openCallers.length,
    tests: testsLabel(b.tests),
  }
}

const per = (total: number, n: number) => (n > 0 ? total / n : 0)

export function markdown(s: Snapshot): string {
  const t = s.tokens
  const rows = [
    ['專案', s.project],
    ['開始', s.started],
    ['模型', s.model || '–'],
    ['花費', s.cost === null ? '未知' : `$${s.cost.toFixed(2)}${s.lastTurn === null ? '' : ` · 上一回合 $${s.lastTurn.toFixed(2)}`} · 平均 $${per(s.cost, s.turns).toFixed(2)} / 回合`],
    ['回合', `${s.turns}`],
    ['執行時間', `${elapsed(s.agentMs)} · 平均 ${elapsed(per(s.agentMs, s.turns))} / 回合`],
    ['Token', `${fmtTokens(totalTokens(t))}（輸入 ${fmtTokens(t.input)}、輸出 ${fmtTokens(t.output)}、快取讀取 ${fmtTokens(t.cacheRead)}、快取寫入 ${fmtTokens(t.cacheWrite)}）`],
    ['重用', `${s.reuse === null ? '–' : `${s.reuse}%`}（重用 ${s.reused}、新增 ${s.created}）`],
    ['未處理呼叫端', `${s.callersOpen}`],
    ['測試', testsZh(s.tests)],
    ['等級', s.level || 'auto'],
    ['工作階段', `\`${s.session}\``],
  ]
  // Backslashes first, so a name ending in one cannot unescape the pipe after it.
  const cell = (v: string) => v.replace(/\\/g, '\\\\').replace(/\|/g, '\\|')
  return [`## ${cell(s.name || '未命名工作階段')}`, '', '| | |', '|---|---|', ...rows.map(([k, v]) => `| ${k} | ${cell(v ?? '')} |`)].join('\n')
}

export const CSV_HEADER = 'key,started,project,name,cost_usd,turns,agent_minutes,tokens_total,tokens_output,reuse_pct,reused,new,callers_open,tests,level,model'

const csvField = (v: string | number | null) => {
  const s = v === null ? '' : String(v)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const csvRow = (s: Snapshot) =>
  [s.key, s.started, s.project, s.name, s.cost?.toFixed(2) ?? null, s.turns, (s.agentMs / 60000).toFixed(1), totalTokens(s.tokens), s.tokens.output, s.reuse, s.reused, s.created, s.callersOpen, s.tests, s.level, s.model]
    .map(csvField)
    .join(',')

// One row per session, replaced on every turn, so the file stays a table of tasks.
export function upsertCsv(existing: string, s: Snapshot): string {
  // A BOM (the file saved by Excel or Notepad) or only blank lines is still an empty or readable ledger.
  existing = existing.replace(/^\uFEFF/, '')
  if (existing.trim() === '') existing = ''
  const [header, ...records] = parseCsv(existing)
  const columns = CSV_HEADER.split(',')
  if (existing && (!header || !header.includes('key') || header.some(c => !columns.includes(c)))) throw new Error('Unknown ledger format')
  if (header && (new Set(header).size !== header.length || records.some(row => !row[header.indexOf('key')] || row.length > header.length)))
    throw new Error('Invalid ledger record')
  const rows = records.filter(row => row[header!.indexOf('key')] !== s.key)
    .map(row => columns.map(c => csvField(row[header!.indexOf(c)] ?? '')).join(','))
  return [CSV_HEADER, ...rows, csvRow(s)].join('\n') + '\n'
}

// shortcut: no share below 3 functions, where one new helper would read as "0% reuse"; tune the 3 if it shows too late.
export const percent = (reused: number, created: number) =>
  reused + created < 3 ? undefined : Math.round((reused / (reused + created)) * 100)

// Breaks text into lines of at most `cols` columns, a wide (CJK) character counting `wide` columns and any other one.
// A desktop band sizes text by its own measure, which counts Chinese narrower than it draws, so a line it thinks fits
// is left unwrapped and runs past its box; lines cut here to the drawn width never do. Closing punctuation stays on the
// line before, so no line starts with ，or 。.
// shortcut: wide means the CJK, full-width and Hangul blocks; a font that draws Latin wider than a column overflows.
const WIDE = /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/
const CLOSING = /[，。、；：！？）」』,.;:!?)]/
export function wrapText(text: string, cols: number, wide: number): string[] {
  const lines: string[] = []
  let line = ''
  let used = 0
  for (const ch of text) {
    const w = WIDE.test(ch) ? wide : 1
    if (used + w > cols && line !== '' && !CLOSING.test(ch)) {
      lines.push(line.trimEnd())
      line = ''
      used = 0
      if (ch === ' ') continue
    }
    line += ch
    used += w
  }
  if (line !== '') lines.push(line.trimEnd())
  return lines
}
