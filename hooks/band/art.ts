// What the desktop draws the band on. The look is one reference, copied number for number from that piece's own
// source: dinggao.design's "Optical Specular-Beam Command Bar" (motion-specular-command, a free piece). Its main
// pill is the band's status: an obsidian body, a hairline rim, a beam that goes all the way around the rim with a
// trail behind it, a bloom behind the beam's head, a sheen, a keycap. Its quiet second row is the bar every other
// control sits on. The art is SVG, drawn as an image, so it takes no press: register.tsx lays plain Buttons over it.
const FONT = "'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', 'Noto Sans CJK TC', sans-serif"
const MONO = "'SF Mono', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, 'DejaVu Sans Mono', monospace"
const SKY = '#38bdf8'
/** A control's height, in CSS pixels. */
export const H = 26
/** Room around the status pill, for the bloom. */
export const M = 5
/** Room above and below a bar. */
export const B = 2
// Seconds for the beam to go around once. The reference takes 2.5; the person asked for slower (2026-12-09).
const TURN = 11
// The bars and the keycaps on them sit on the app's own surface, so they follow its light or dark; the status pill
// is dark in both, as the reference is.
const STYLE = `.bar{fill:#fff;fill-opacity:.028;stroke:#fff;stroke-opacity:.065}.cap{fill:#fff;fill-opacity:.06;stroke:#fff;stroke-opacity:.12}.rail{stroke:#fff;stroke-opacity:.12}@media (prefers-color-scheme:light){.bar{fill:#000;fill-opacity:.03;stroke:#000;stroke-opacity:.1}.cap{fill:#000;fill-opacity:.05;stroke:#000;stroke-opacity:.16}.rail{stroke:#000;stroke-opacity:.16}}@media (prefers-reduced-motion:reduce){.moving{display:none}}`
const DEFS = `<linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#10131b"/><stop offset="1" stop-color="#090b10"/></linearGradient>
<radialGradient id="bloom"><stop offset="0" stop-color="${SKY}" stop-opacity=".30"/><stop offset=".45" stop-color="#2563eb" stop-opacity=".14"/><stop offset="1" stop-color="#2563eb" stop-opacity="0"/></radialGradient>
<radialGradient id="dotglow"><stop offset="0" stop-color="${SKY}" stop-opacity=".85"/><stop offset="1" stop-color="${SKY}" stop-opacity="0"/></radialGradient>`
const svg = (w: number, tall: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${tall}" viewBox="0 0 ${w} ${tall}"><defs>${DEFS}</defs><style>${STYLE}</style>${body}</svg>`
const n = (v: number) => Number(v.toFixed(2))
const esc = (text: string) => text.replace(/[&<>]/g, ch => `&#${ch.charCodeAt(0)};`)

// The reference's main pill, M in from each edge of a w by tall drawing, sc times the reference's size. While lit:
// the bloom behind, the sheen across, the beam on the rim. The beam is a trail a quarter of the way around, cut in
// pieces that go from white at the head to sky blue and thin out behind it. A <rect>'s outline starts at its top
// left and runs clockwise, and its length counts as 100 here, so the pieces and the bloom, which rides the same
// outline as a path, stay together. The bloom fades toward the drawing's edge, so it is never cut off square.
function pill(w: number, tall: number, r: number, sc: number, lit: boolean): string {
  const x = M + 0.5, y = M + 0.5, pw = w - 2 * M - 1, ph = tall - 2 * M - 1
  const shape = `x="${x}" y="${y}" width="${pw}" height="${ph}" rx="${r}"`
  const body = `<rect ${shape} fill="url(#body)"/>`
  const rim = `<rect ${shape} fill="none" stroke="#fff" stroke-opacity=".09" stroke-width="${n(1.1 * sc)}"/>`
  if (!lit) return body + rim
  const path = `M ${x + r} ${y} H ${x + pw - r} A ${r} ${r} 0 0 1 ${x + pw} ${y + r} V ${y + ph - r} A ${r} ${r} 0 0 1 ${x + pw - r} ${y + ph} H ${x + r} A ${r} ${r} 0 0 1 ${x} ${y + ph - r} V ${y + r} A ${r} ${r} 0 0 1 ${x + r} ${y} Z`
  const turn = `dur="${TURN}s" repeatCount="indefinite"`
  const pieces = 16, piece = 24 / pieces
  let beam = ''
  for (let i = 0; i < pieces; i++) {
    const k = Math.pow(1 - i / pieces, 1.85)
    const c = (from: number) => Math.round(from + (255 - from) * k * k)
    // A hair longer than its share, so no gap shows between two pieces.
    const len = piece + 0.2, off = n(len + i * piece)
    beam += `<rect ${shape} fill="none" pathLength="100" stroke="rgb(${c(56)},${c(189)},${c(248)})" stroke-opacity="${n(k * 0.96)}" stroke-width="${n((1.1 + 1.45 * k) * sc)}" stroke-dasharray="${len} ${100 - len}" stroke-dashoffset="${off}"${i === 0 ? ' stroke-linecap="round"' : ''}><animate attributeName="stroke-dashoffset" from="${off}" to="${n(off - 100)}" ${turn}/></rect>`
  }
  return `<defs><clipPath id="in"><rect ${shape}/></clipPath><filter id="soft" x="-.1" y="-.5" width="1.2" height="2"><feGaussianBlur stdDeviation="${n(M / 2.2)}"/></filter><mask id="edge"><rect x="${M}" y="${M}" width="${w - 2 * M}" height="${tall - 2 * M}" rx="${r}" fill="#fff" filter="url(#soft)"/></mask>
<linearGradient id="sheen" gradientUnits="userSpaceOnUse" x1="${n(-65 * sc)}" y1="${y}" x2="${n(65 * sc)}" y2="${y + ph}"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#bae6fd" stop-opacity=".055"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
<g class="moving" mask="url(#edge)"><circle r="${n(125 * sc)}" fill="url(#bloom)"><animateMotion path="${path}" ${turn}/></circle></g>${body}
<g class="moving" clip-path="url(#in)"><rect x="${n(-200 * sc)}" y="${y}" width="${n(400 * sc)}" height="${ph}" fill="url(#sheen)"><animateTransform attributeName="transform" type="translate" from="${n(x - 90 * sc)} 0" to="${n(x + pw + 90 * sc)} 0" ${turn}/></rect></g>${rim}
<g class="moving">${beam}</g>`
}
// The reference's second-row light: sky blue with a glow when on, a gray dot when off.
const lamp = (x: number, y: number, sc: number, lit: boolean) =>
  lit ? `<circle cx="${x}" cy="${y}" r="${n(10 * sc)}" fill="url(#dotglow)"/><circle cx="${x}" cy="${y}" r="${n(3 * sc)}" fill="${SKY}"/>` : `<circle cx="${x}" cy="${y}" r="${n(3 * sc)}" fill="#71717a"/>`
const bar = (w: number) => `<rect class="bar" x=".5" y="${B + 0.5}" width="${w - 1}" height="${H - 1}" rx="7.5"/>`

/**
 * The status: the reference's main pill with the band's words in the reference's places. A light where the lens is,
 * on while Claude works; the cost where the command is, then the time; the level on the keycap. The beam goes around
 * while Claude works. `cells` are the widths left of the keycap, of it and right of it, for the Button laid over it.
 * shortcut: the text's width is counted from its characters (digits of one width), a little on the wide side.
 */
export function statusArt(level: string, cost: string, time: string, working: boolean): { source: string; width: number; cells: [number, number, number] } {
  const cap = Math.round(level.length * 6.8) + 16
  const text = Math.round(cost.length * 7.6 + 9 + time.length * 6.8)
  const w = M + 26 + text + 12 + cap + 8 + M, tall = H + 2 * M, cy = tall / 2
  const capX = w - M - 8 - cap
  return {
    width: w,
    cells: [capX - 4, cap + 8, w - capX - cap - 4],
    source: svg(w, tall, `<style>.w{font:500 13px ${FONT};fill:#f8fafc}.s{font:500 11px ${MONO};fill:#94a3b8}.k{font:600 10.5px ${MONO};fill:#a1a1aa;letter-spacing:.3px}</style>
${pill(w, tall, 7, 0.62, working)}${lamp(M + 14, cy, 0.9, working)}
<text x="${M + 26}" y="${cy}" dy=".35em" class="w">${esc(cost)}<tspan class="s" dx="9">${esc(time)}</tspan></text>
<rect x="${capX + 0.5}" y="${cy - 8}" width="${cap - 1}" height="16" rx="5" fill="#fff" fill-opacity=".06" stroke="#fff" stroke-opacity=".12"/><text x="${capX + cap / 2}" y="${cy + 0.5}" dy=".35em" text-anchor="middle" class="k">${esc(level)}</text>`),
  }
}

/** A bar of items of these widths; the one at `at` sits on a keycap (-1: none does). */
export function trackArt(widths: number[], at: number): string {
  const w = widths.reduce((a, b) => a + b, 0)
  const x = widths.slice(0, at).reduce((a, b) => a + b, 0)
  return svg(w, H + 2 * B, `${bar(w)}${at < 0 ? '' : `<rect class="cap" x="${x + 4.5}" y="${B + 4.5}" width="${widths[at]! - 9}" height="${H - 9}" rx="5"/>`}`)
}

/** The switch that opens the skills: the bar, with the light at the right when on, a gray one at the left when off. */
export const SWITCH_W = 40
export function switchArt(lit: boolean): string {
  const cy = B + H / 2
  return svg(SWITCH_W, H + 2 * B, `${bar(SWITCH_W)}<path class="rail" d="M 12 ${cy} H ${SWITCH_W - 12}" stroke-width="2" stroke-linecap="round"/>${lamp(lit ? SWITCH_W - 12 : 12, cy, 1.1, lit)}`)
}

/**
 * The width a label takes on a bar, in CSS pixels, with the room a plain Button keeps around its text.
 * shortcut: counted from the characters (a Chinese one is an em, a Latin one about half), measured on F8.
 */
export const wide = (label: string) => Math.round([...label].reduce((sum, ch) => sum + (ch.charCodeAt(0) > 0x2e7f ? 14 : 7.6), 0)) + 26

/** Items in lines no wider than `limit`: an SVG does not wrap by itself. An item wider than the limit gets its own line. */
export function lines<T>(items: readonly T[], width: (x: T) => number, limit: number): T[][] {
  const out: T[][] = []
  let sum = 0
  for (const x of items) {
    if (out.length === 0 || sum + width(x) > limit) {
      out.push([])
      sum = 0
    }
    out[out.length - 1]!.push(x)
    sum += width(x)
  }
  return out
}
