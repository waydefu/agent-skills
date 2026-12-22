// Ported from Ponytail 5.3.2 tests/band.test.tsx (MIT, ../skills/LICENSE-Ponytail); level and webhook cases replaced.
import { describe, expect, mock, test } from 'claude-code/testing'

import { boardHtml, parseCsv, tasksFrom } from '../hooks/band/board'
import { CATALOG } from '../hooks/band/catalog'
import { MODE_HINTS, categoryOf, changeLevel } from '../hooks/band/register'
import type { Band } from '../hooks/band/types'
import {
  NO_TOKENS,
  addTokens,
  addedLines,
  callsIn,
  defsIn,
  duplicateOf,
  duration,
  elapsed,
  fmtTokens,
  isTestCommand,
  mainModel,
  markdown,
  lightSvg,
  parseDefs,
  percent,
  resume,
  sessionTitle,
  snapshot,
  testCounts,
  totalTokens,
  upsertCsv,
  wrapText,
  CSV_HEADER,
} from '../hooks/band/metrics'

describe('board', () => {
  const CSV = 'key,started,project,name,cost_usd,turns,agent_minutes,tokens_total,tokens_output,reuse_pct,reused,new,callers_open,tests,level\n' +
    'a-1,2026-10-15 12:00,shop,"Fix ""cart"", totals\nand tax",3.10,6,26.0,1200000,85000,83,5,1,0,14 passed,full\n' +
    'b-2,2026-10-14 09:30,shop,<script>alert(1)</script>,0.50,2,1.5,40000,900,,0,0,0,not run,lite\n'

  test('reads quoted CSV fields with commas, quotes and line breaks', () => {
    const rows = parseCsv(CSV)
    expect(rows.length).toBe(3)
    expect(rows[1]?.[3]).toBe('Fix "cart", totals\nand tax')
    const tasks = tasksFrom(CSV)
    expect(tasks[0]).toEqual({ started: '2026-10-15 12:00', project: 'shop', name: 'Fix "cart", totals\nand tax', cost: 3.1, turns: 6, agentMinutes: 26, tokens: 1_200_000, reuse: 83, tests: '14 passed', level: 'full', model: '' })
    expect(tasks[1]?.reuse).toBeNull()
    expect(tasksFrom('not,a,ledger\n1,2,3')).toEqual([])
  })

  const dataOf = (html: string) => JSON.parse(/<script type="application\/json" id="board-data">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? 'null')

  test('the board carries every task as data no name can break out of', () => {
    const html = boardHtml(tasksFrom(CSV), Date.UTC(2026, 9, 15, 12, 0))
    const data = dataOf(html)
    expect(data.tasks.length).toBe(2)
    expect(data.tasks[1].name).toBe('<script>alert(1)</script>')
    expect(html).not.toContain('<script>alert(1)')
    expect(html).toContain('\\u003cscript>alert(1)\\u003c/script>')
    expect(html).toContain('並非帳單')
    expect(html).toContain('id="card"')
    expect(html).toContain('<link rel="icon" href="data:image/svg+xml,')
    expect(html).toContain('id="c-time"')
    expect(html).not.toContain('innerHTML')
    expect(html).toContain('id="theme"')
    expect(html).toContain('<html lang="zh-Hant-TW" data-theme="dark">')
    expect(html).not.toContain('pt-logo')
    expect(!/ponytail\.dev|>ponytail</i.test(html)).toBe(true)
    expect(html).toContain('agent-skills-board-theme')
    expect(html).toContain(':root[data-theme=light]{')
    expect(html).toContain(':root[data-theme=system]{')
  })

  test('an empty board still loads and says there are no sessions yet', () => {
    const html = boardHtml([], Date.UTC(2026, 9, 15, 12, 0))
    expect(dataOf(html).tasks).toEqual([])
    expect(html).toContain('尚無工作階段')
  })
})

describe('metrics', () => {
  test('adds up tokens and prints them short', () => {
    const t = addTokens(addTokens(NO_TOKENS, { input_tokens: 10, output_tokens: 90, cache_read_input_tokens: 1000, cache_creation_input_tokens: 0 }), { input_tokens: 0, output_tokens: 10, cache_read_input_tokens: 140, cache_creation_input_tokens: 0 })
    expect(totalTokens(t)).toBe(1250)
    expect(t.output).toBe(100)
    expect([950, 9999, 12_340, 1_240_000, 99_994_999, 99_995_000, 123_000_000, 15_179_500_000].map(fmtTokens)).toEqual(['950', '9999', '1.2 萬', '124 萬', '9999.5 萬', '1 億', '1.23 億', '151.8 億'])
  })

  const BASE: Band = {
    model: 'claude-opus-5-5', cost: 31.9, spent: 3.1, turns: 6, turnCosts: [0.42], tokens: { input: 5000, output: 85_000, cacheRead: 1_100_000, cacheWrite: 10_000 },
    busyMs: 1_560_000, name: 'Fix the cart | totals, again', project: 'shop', session: '4c69e3db-57a0', transcript: '', reused: ['to_cents'], created: [],
    removed: [], openCallers: [], tests: { state: 'pass', passed: 14 }, panel: '', hidden: false,
  }

  test('a band that starts again mid-session goes on from its row instead of from zero', () => {
    const csv = `${CSV_HEADER}\nother-1,2026-10-14 09:00,shop,Other,1.00,2,3.0,500,50,,0,0,0,not run,full\n4c69e3db-7,2026-10-15 01:10,shop,"Fix the cart, again",46.09,32,55.5,107900000,250000,,0,0,0,stale,full\n`
    const fresh: Band = { ...BASE, name: '', busyMs: 0, tokens: NO_TOKENS }
    const b = resume(fresh, csv, '4c69e3db-7')
    expect(b.name).toBe('Fix the cart, again')
    expect(b.busyMs).toBe(55.5 * 60000)
    expect(totalTokens(b.tokens)).toBe(107_900_000)
    expect(b.tokens.output).toBe(250_000)
    // A write in the middle of the next turn carries these two as they were.
    expect(b.turns).toBe(32)
    const withModel = csv.split('\n').map(l => (l === CSV_HEADER || l === '' ? l : `${l},claude-opus-5-5`)).join('\n')
    expect(resume({ ...fresh, model: '' }, withModel, '4c69e3db-7').model).toBe('claude-opus-5-5')
    // A band that already counted more keeps its own numbers and name.
    const ahead: Band = { ...BASE, turns: 33, busyMs: 4_000_000, tokens: { input: 0, output: 1, cacheRead: 200_000_000, cacheWrite: 0 } }
    expect(resume(ahead, csv, '4c69e3db-7')).toEqual(ahead)
    expect(resume(fresh, csv, 'missing-1')).toEqual(fresh)
    expect(resume(fresh, '', '4c69e3db-7')).toEqual(fresh)
  })

  test('the row names the model that wrote most replies, and an older ledger keeps its rows', () => {
    expect(mainModel('"model":"claude-opus-5-5"\n"model":"claude-haiku-5-5"\n"model":"claude-opus-5-5"\n')).toBe('claude-opus-5-5')
    expect(mainModel('')).toBe('')
    const old = 'key,started,project,name,cost_usd,turns,agent_minutes,tokens_total,tokens_output,reuse_pct,reused,new,callers_open,tests,level\n' +
      'other-1,2026-10-14 09:00,shop,Other,1.00,2,3.0,500,50,,0,0,0,not run,full\n'
    const csv = upsertCsv(old, snapshot(BASE, Date.UTC(2026, 9, 15, 12, 0)))
    expect(csv.split('\n')[0]).toBe(CSV_HEADER)
    expect(csv.split('\n').filter(line => line.startsWith('key,')).length).toBe(1)
    expect(tasksFrom(csv).map(t => t.model)).toEqual(['', 'claude-opus-5-5'])
    expect(markdown(snapshot(BASE, Date.UTC(2026, 9, 15, 12, 0)))).toContain('| 模型 | claude-opus-5-5 |')
  })

  test('agent time reads in seconds, minutes, hours', () => {
    expect([elapsed(45_000), elapsed(130_000), elapsed(4_320_000)]).toEqual(['45 秒', '2 分 10 秒', '1 小時 12 分'])
  })

  test('the sidebar name is the last custom-title record of the transcript', () => {
    const lines = [
      JSON.stringify({ type: 'custom-title', customTitle: 'First name', sessionId: 's' }),
      JSON.stringify({ type: 'assistant', meta: { type: 'custom-title', customTitle: 'not a record' } }),
      JSON.stringify({ type: 'custom-title', customTitle: '  GitHub issues triage  ' }),
      '{"type":"custom-title", broken',
    ]
    expect(sessionTitle(lines.join('\n'))).toBe('GitHub issues triage')
    expect(sessionTitle(lines.slice(0, 2).join('\n'))).toBe('First name')
    expect(sessionTitle(JSON.stringify({ type: 'custom-title', customTitle: ' ' }))).toBeUndefined()
    expect(sessionTitle(JSON.stringify({ type: 'user', message: { content: 'no title yet' } }))).toBeUndefined()
    expect(sessionTitle(JSON.stringify({ type: 'custom-title', customTitle: 'x'.repeat(80) }))?.length).toBe(60)
  })

  test('the Markdown export holds every value and the task name', () => {
    const md = markdown(snapshot(BASE, Date.UTC(2026, 9, 15, 12, 0)))
    expect(md.split('\n')[0]).toBe('## Fix the cart \\| totals, again')
    expect(md).toContain('| 花費 | $3.10 · 上一回合 $0.42 · 平均 $0.52 / 回合 |')
    expect(md).toContain('| 執行時間 | 26 分 0 秒 · 平均 4 分 20 秒 / 回合 |')
    expect(md).toContain('| Token | 120 萬（輸入 5000、輸出 8.5 萬、快取讀取 110 萬、快取寫入 1 萬） |')
    expect(md).toContain('| 測試 | 14 通過 |')
  })

  test('the CSV keeps one row per task and replaces it on every turn', () => {
    const at = Date.UTC(2026, 9, 15, 12, 0)
    const first = upsertCsv('', snapshot(BASE, at))
    const lines = first.trim().split('\n')
    expect(lines.length).toBe(2)
    expect(lines[1]).toContain('"Fix the cart | totals, again"')
    const again = upsertCsv(first, snapshot({ ...BASE, spent: 4.2, turns: 7 }, at))
    expect(again.trim().split('\n').length).toBe(2)
    expect(again).toContain(',4.20,7,')
    const other = upsertCsv(again, snapshot({ ...BASE, session: 'ffff0000' }, at + 1))
    expect(other.trim().split('\n').length).toBe(3)
  })

  test('finds top-level definitions per language', () => {
    expect(defsIn('a.py', 'def to_cents(x):\n    pass\nclass Cart:\n    def total(self): pass')).toEqual(['to_cents', 'Cart'])
    expect(defsIn('a.ts', 'export function formatMoney() {}\nfunction local() {}\nconst x = 1')).toEqual(['formatMoney', 'local'])
    expect(defsIn('README.md', 'def nope():')).toEqual([])
  })

  test('counts calls of existing helpers, never new ones, test files or generic names', () => {
    const known = parseDefs('utils/money.py:4:def to_cents(v):\nutils/io.py:1:def load(p):\ntests/test_x.py:1:def helper():')
    expect([...known.keys()]).toEqual(['to_cents', 'load'])
    const added = addedLines('x = 1', 'x = 1\ny = to_cents(p)\nz = load(f)\nw = parse_price(s)')
    expect(added).not.toContain('x = 1')
    expect(callsIn(added, known, ['parse_price'])).toEqual(['to_cents'])
  })

  test('flags a new helper whose name exists in another file', () => {
    const known = new Map([['format_price', 'utils/money.py:9']])
    expect(duplicateOf('formatPrice', '/repo/cart.py', known)).toBe('format_price (utils/money.py:9)')
    expect(duplicateOf('format_price', '/repo/utils/money.py', known)).toBeUndefined()
    // Names only: a helper rewritten under another name is not found.
    expect(duplicateOf('parse_price', '/repo/cart.py', known)).toBeUndefined()
  })

  test('recognises test runs and their counts', () => {
    expect(isTestCommand('npm test')).toBe(true)
    expect(isTestCommand('cd api && python -m pytest -q')).toBe(true)
    expect(isTestCommand('npm install')).toBe(false)
    expect(testCounts('===== 14 passed, 1 failed in 0.31s =====')).toEqual({ passed: 14, failed: 1 })
    expect(testCounts('ℹ pass 141\nℹ fail 1')).toEqual({ passed: 141, failed: 1 })
    expect(testCounts('ok')).toEqual({ passed: undefined, failed: undefined })
  })

  test('hints are cut to the drawn width, so a desktop never leaves a short Chinese line running into the next cell', () => {
    const hint = '不刻意精簡，照平常的方式寫。'
    // At 1.7 columns a character, 18 columns hold 10 characters; the comma stays on the first line.
    expect(wrapText(hint, 18, 1.7)).toEqual(['不刻意精簡，照平常的', '方式寫。'])
    for (const [cols, wide] of [[18, 1.7], [14, 2], [40, 1.7]] as const) {
      const lines = wrapText('讓 Claude 看每件工作自己決定要寫多精簡。不確定就選這個。', cols, wide)
      expect(lines.join('').replace(/ /g, '')).toBe('讓Claude看每件工作自己決定要寫多精簡。不確定就選這個。')
      for (const l of lines) expect(/^[，。、；]/.test(l)).toBe(false)
    }
    // A line that fits stays whole; nothing to cut gives no line.
    expect(wrapText('lite', 18, 1.7)).toEqual(['lite'])
    expect(wrapText('', 18, 1.7)).toEqual([])
  })

  test('shows the reuse share only once there is something to share, and a readable time', () => {
    expect(percent(5, 1)).toBe(83)
    expect(percent(0, 1)).toBeUndefined()
    expect(percent(0, 0)).toBeUndefined()
    expect(duration(45)).toBe('45 分')
    expect(duration(210)).toBe('3 小時 30 分')
  })
})

// A press the way the surface takes it: a Button's press, or on the desktop, where a panel cell is a Client, a left
// click (down, then up) on the card.
type Mounted = { find: (q: { key: string }) => Promise<unknown>; press: (t: { key: string }) => Promise<unknown>; pointer: (e: { type: 'down' | 'up'; x: number; y: number; button: 'left'; in: string }) => Promise<void> }
const tap = async (ui: Mounted, key: string) => {
  // A card on a later page of its panel: turn pages until it shows.
  for (let i = 0; i < 6 && !(await ui.find({ key })) && (await ui.find({ key: 'next-page' })); i++) await ui.press({ key: 'next-page' })
  if (((await ui.find({ key })) as { type?: string } | undefined)?.type !== 'Client') return ui.press({ key })
  await ui.pointer({ type: 'down', x: 1, y: 1, button: 'left', in: key })
  await ui.pointer({ type: 'up', x: 1, y: 1, button: 'left', in: key })
}

// What a panel cell shows, on either surface: a terminal Button's text, or the props a desktop card (Client) draws.
const shows = async (ui: Mounted, key: string) => JSON.stringify((await ui.find({ key })) ?? null)

const BAND = {
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 12, bodyColumns: 120, scroll: { offset: 0, bodyRows: 12 }, view: {} },
} as const

test('the line opens one panel at a time: the levels from the pill, the tools from ⋯, the skill list from the tools', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...BAND })
    expect(await ui.find({ key: 'details' })).toMatchObject({ props: { label: '⋯' } })
    for (const key of ['copy', 'board', 'catalog', 'back', 'category', 'mode-ultra']) expect(await ui.find({ key })).toBeUndefined()

    await tap(ui, 'details')
    for (const key of ['copy', 'board', 'update']) expect(await ui.find({ key })).toBeDefined()
    // The skill list is opened from the line (技能), not from a second entry among the tools.
    for (const key of ['catalog', 'category', 'mode-ultra']) expect(await ui.find({ key })).toBeUndefined()
    await tap(ui, 'skills-direct')
    // The skill list takes the tools' place, so the band keeps to its rows.
    expect(await ui.find({ key: 'category' })).toBeDefined()
    expect(await ui.find({ key: 'copy' })).toBeUndefined()
    // The pill swaps the tools for the levels.
    await tap(ui, 'mode')
    expect(await ui.find({ key: 'mode-ultra' })).toBeDefined()
    for (const key of ['copy', 'category']) expect(await ui.find({ key })).toBeUndefined()
    await tap(ui, 'mode')
    expect(await ui.find({ key: 'mode-ultra' })).toBeUndefined()
    // Each button opens its own panel over another's and closes its own: ⋯ over the skills shows the tools.
    await tap(ui, 'skills-direct')
    await tap(ui, 'details')
    expect(await ui.find({ key: 'copy' })).toBeDefined()
    expect(await ui.find({ key: 'category' })).toBeUndefined()
    await tap(ui, 'details')
    for (const key of ['copy', 'category']) expect(await ui.find({ key })).toBeUndefined()
    // No metrics row: the line and the board have the numbers.
    expect(await ui.find({ type: 'Text', text: /上一回合/ })).toBeUndefined()
    // Each number says what it is.
    expect(await ui.find({ type: 'Text', text: /本次花費 未知/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /Claude 已工作 0 秒/ })).toBeDefined()
    await ui.unmount()
  }
})

// What the model would read: the plugin's section of the composed system prompt, if any.
type Composer = { prompt: { compose: (facts: never) => Promise<{ sections: readonly { id: string; text: string }[] }> } }
const FACTS = { model: 'claude-test', promptModel: 'claude-test', surfaces: [], tools: [], outputStyle: null, traits: [] }
const modeText = async ($: Composer) =>
  (await $.prompt.compose(FACTS as never)).sections.find(x => x.id === 'agent-skills:task-mode')?.text
// The rows the band appended: how a level set mid-thread reaches the model.
const notes = (session: { appended: () => readonly { message: unknown }[] }) =>
  session.appended().map(r => JSON.stringify(r.message))

test('level buttons set the Ponytail level without a turn, and auto hands it back to the router', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  const session = mock.session(on)
  on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'engine', scope: 'shared' }] }) as never)
  const sent: string[] = []
  on('command.run', ($, e) => {
    sent.push(e.command)
    return { text: '' }
  })
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...BAND })
    expect(await ui.find({ key: 'mode', text: /精簡：auto/ })).toBeDefined()
    expect(await modeText($)).toBeUndefined()
    await tap(ui, 'mode')
    // Each level says what it does.
    expect(await shows(ui, surface === 'desktop' ? 'mode-ultra' : 'level-ultra')).toMatch(/先問需不需要/)
    // Each level has its own color, on its dot here and on the pill.
    const dots = new Set<unknown>()
    for (const m of ['auto', 'off', 'lite', 'full', 'ultra'])
      dots.add(/"(?:color|dot)":"([^"]+)"/.exec(await shows(ui, `mode-${m}`))?.[1])
    expect(dots.size).toBe(5)
    expect(dots.has('error')).toBe(false)
    await tap(ui, 'mode-lite')
    expect(await modeText($)).toContain('mode "lite"')
    // Picking closes the menu; the pill shows the level.
    expect(await ui.find({ key: 'mode-lite' })).toBeUndefined()
    expect(await ui.find({ key: 'mode', text: /精簡：lite/ })).toBeDefined()
    await tap(ui, 'mode')
    // The levels read as /task-mode takes them; the one in force is bold with a check.
    expect(await shows(ui, 'mode-lite')).toMatch(/lite ✓/)
    if (surface === 'terminal') expect(await ui.find({ key: 'mode-lite' })).toMatchObject({ props: { plain: true, label: 'lite' } })
    expect(await shows(ui, 'mode-auto')).not.toMatch(/✓/)
    await tap(ui, 'mode-auto')
    expect(await modeText($)).toBeUndefined()
    await tap(ui, 'mode')
    await tap(ui, 'mode-auto')
    await ui.unmount()
  }
  expect(sent).toEqual([])
  // One row per change, none for a click that changes nothing.
  const rows = notes(session)
  expect(rows).toHaveLength(4)
  expect(rows[0]).toContain('"type":"user"')
  expect(rows[0]).toContain('mode \\"lite\\"')
  expect(rows[1]).toContain('back to auto')
})

test('/task-mode sets, shows and clears the level, and refuses others', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  const session = mock.session(on)
  on('prompt.compose', () => ({ sections: [] }) as never)
  const run = async (args: string) => (await $.command.run({ command: 'task-mode', args } as never)).text
  expect(await run('')).toContain('auto')
  expect(await run('bogus')).toContain('用法')
  expect(await run('ULTRA')).toBe('本次工作階段的等級已設為 ultra。')
  expect(await run('')).toBe('等級：ultra。')
  expect(await modeText($)).toContain('mode "ultra"')
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  expect(await ui.find({ key: 'mode', text: /精簡：ultra/ })).toBeDefined()
  expect(await run('auto')).toContain('auto')
  expect(await modeText($)).toBeUndefined()
  const rows = notes(session)
  expect(rows).toHaveLength(2)
  expect(rows[0]).toContain('mode \\"ultra\\"')
  expect(rows[1]).toContain('back to auto')
  // Overlapping changes: the model's last note matches the level that stands.
  await Promise.all([run('lite'), run('auto')])
  expect(await run('')).toContain('auto')
  expect(notes(session).at(-1)).toContain('back to auto')
  await ui.unmount()
})

test('/task-band off hides the band, on and no argument bring it back', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  // What Claude Code draws without the band.
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>prompt only</Text>
  })
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  expect(await ui.find({ key: 'details' })).toBeDefined()
  expect((await $.command.run({ command: 'task-band', args: 'off' } as never)).text).toBe('任務列已隱藏。')
  expect(await ui.find({ key: 'details' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /prompt only/ })).toBeDefined()
  expect((await $.command.run({ command: 'task-band', args: '' } as never)).text).toBe('任務列已顯示。')
  expect(await ui.find({ key: 'details' })).toBeDefined()
  await $.command.run({ command: 'task-band', args: '' } as never)
  expect(await ui.find({ key: 'details' })).toBeUndefined()
  await $.command.run({ command: 'task-band', args: 'on' } as never)
  expect(await ui.find({ key: 'details' })).toBeDefined()
  await ui.unmount()
})

for (const command of ['clear', 'resume']) {
  test(`after /${command} the band picks up the new session's project, with no session.start`, async ($, on) => {
    mock.clock(on)
    mock.store(on)
    let session = 's1'
    let root = '/repo/shop'
    on('session.repo', () => ({ value: { root } }) as never)
    on('session.id', () => ({ value: session }))
    on('ui.toast', () => ({ value: undefined }))
    const copied: string[] = []
    on('ui.copy', ($, e) => {
      copied.push(e.text)
      return { value: { isCopied: true as const } }
    })
    // /clear and /resume go on under another session id; /help stays in this one.
    on('command.run', ($, e) => {
      if (e.command !== 'help') {
        session = 's2'
        root = '/repo/cart'
      }
      return { text: '' }
    })
    const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
    await tap(ui, 'details')
    await $.command.run({ command: 'help', args: '' } as never)
    await tap(ui, 'copy')
    expect(copied.at(-1)).not.toContain('cart')
    await $.command.run({ command, args: '' } as never)
    await tap(ui, 'copy')
    expect(copied.at(-1)).toContain('| 專案 | cart |')
    expect(copied.at(-1)).toContain('`s2`')
    await ui.unmount()
  })
}

test('the ledger is written on Windows, where there is no mkdir', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  const env: Record<string, string> = { OS: 'Windows_NT', XDG_CONFIG_HOME: 'C:/Users/u/.config' }
  on('env.get', ($, e) => ({ value: env[e.name] }))
  on('session.repo', () => ({ value: { root: 'C:/repo/shop' } }) as never)
  on('session.id', () => ({ value: 's1' }))
  on('session.turns', () => ({ value: 1 }))
  on('session.usage', () => ({ value: { startedAt: 0, cost: { usd: 0.5 } } }) as never)
  // A Windows desktop without Node on PATH: no mkdir and no node, so the ledger goes straight through the host.
  on('process.run', ($, e) => (e.argv[0] === 'node' || e.argv[0] === 'mkdir' ? { deny: `${e.argv[0]}: not found` } : ({ value: { exitCode: 1, stdout: '', stderr: '' } } as never)))
  on('fs.read', () => ({ deny: 'missing' }) as never)
  on('fs.list', () => ({ value: [] }))
  const written: string[] = []
  on('fs.write', ($, e) => {
    // The engine writes the path with this OS's separator.
    written.push(e.path.replace(/\\/g, '/'))
    return { value: undefined }
  })
  const status: unknown[] = []
  on('ui.status', ($, e) => {
    status.push(e)
    return { value: undefined }
  })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('turn.complete', () => ({ text: '' }))
  await $.session.start({ cwd: 'C:/repo/shop', surface: null } as never)
  await $.turn.complete({ answer: '', durationMs: 1000 } as never)
  expect(JSON.stringify(status)).not.toContain('無法寫入任務紀錄')
  // Off Windows a C: path is relative, so the working dir comes in front of it: compare the end.
  expect(written.length).toBe(2)
  expect(written[0]?.endsWith('C:/Users/u/.config/ponytail/band/shop.csv')).toBe(true)
  expect(written[1]?.endsWith('C:/Users/u/.config/ponytail/band/board.html')).toBe(true)
})

test('without HOME (Windows) the ledger goes under USERPROFILE', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  on('env.get', ($, e) => ({ value: e.name === 'USERPROFILE' ? 'C:/Users/u' : undefined }))
  on('session.repo', () => ({ value: { root: 'C:/repo/shop' } }) as never)
  on('session.id', () => ({ value: 's1' }))
  on('session.turns', () => ({ value: 1 }))
  on('session.usage', () => ({ value: { startedAt: 0, cost: { usd: 0.5 } } }) as never)
  on('process.run', ($, e) => ({ value: { exitCode: e.argv[0] === 'node' ? 0 : 1, stdout: 'missing', stderr: '' } }) as never)
  on('fs.read', () => ({ deny: 'missing' }) as never)
  on('fs.list', () => ({ value: [] }))
  const written: string[] = []
  on('fs.write', ($, e) => {
    written.push(e.path.replace(/\\/g, '/'))
    return { value: undefined }
  })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('turn.complete', () => ({ text: '' }))
  await $.session.start({ cwd: 'C:/repo/shop', surface: null } as never)
  await $.turn.complete({ answer: '', durationMs: 1000 } as never)
  expect(written[0]?.endsWith('C:/Users/u/.config/ponytail/band/shop.csv.lock/next')).toBe(true)
})

test('the ledger option off writes nothing', { options: { ledger: false } }, async ($, on) => {
  mock.clock(on)
  mock.store(on)
  on('env.get', ($, e) => ({ value: e.name === 'HOME' ? '/home/u' : undefined }))
  on('session.repo', () => ({ value: { root: '/repo/shop' } }) as never)
  on('session.id', () => ({ value: 's1' }))
  on('session.turns', () => ({ value: 1 }))
  on('session.usage', () => ({ value: { startedAt: 0, cost: { usd: 0.5 } } }) as never)
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '' } }) as never)
  on('fs.read', () => ({ deny: 'missing' }) as never)
  const written: string[] = []
  on('fs.write', ($, e) => {
    written.push(e.path)
    return { value: undefined }
  })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('turn.complete', () => ({ text: '' }))
  await $.session.start({ cwd: '/repo/shop', surface: null } as never)
  // Nor mid-turn, when a subagent ends.
  await $.turn.complete({ answer: '', durationMs: 1000, agentId: 'a1' } as never)
  await $.turn.complete({ answer: '', durationMs: 1000 } as never)
  expect(written).toEqual([])
})

test('another mod drawing above the prompt shows below the band, in compact and in details', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  // Another mod in the same slot, beneath the band in the chain.
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>other band</Text>
  })
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...BAND })
    expect(await ui.find({ key: 'details' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /other band/ })).toBeDefined()

    await tap(ui, 'details')
    expect(await ui.find({ key: 'copy' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /other band/ })).toBeDefined()
    // back to compact for the next surface
    await tap(ui, 'details')
    await ui.unmount()
  }
})

// Opens the skill list at one category.
const openSkills = async (ui: { find: (q: object) => Promise<unknown>; press: (q: object) => Promise<unknown>; select: (q: object) => Promise<unknown> }, category: string) => {
  if (!(await ui.find({ key: 'category' }))) await ui.press({ key: 'skills-direct' })
  await ui.select({ key: 'category', value: category })
}

test('a skill button puts its command in the prompt box and sends nothing; a typed task stays behind it', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  const sent: string[] = []
  on('command.run', ($, e) => {
    sent.push(e.command)
    return { text: '' }
  })
  let draft = ''
  let box = true
  on('prompt.read', () => ({ value: { text: draft, cursor: draft.length } }) as never)
  on('prompt.fill', ($, e) => {
    if (box) draft = e.text
    return { isFilled: box } as never
  })
  const toasts: string[] = []
  on('ui.toast', ($, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  await openSkills(ui, '審查與驗證')
  await tap(ui, 'run-ponytail-review')
  expect(draft).toBe('/agent-skills:ponytail-review ')
  // A filled command closes the list.
  expect(await ui.find({ key: 'category' })).toBeUndefined()
  // A task typed first stays, behind the command; another skill replaces the command, not the task.
  draft = 'the cart totals'
  await openSkills(ui, '審查與驗證')
  await tap(ui, 'run-ponytail-review')
  expect(draft).toBe('/agent-skills:ponytail-review the cart totals')
  await openSkills(ui, '倉庫治理')
  await tap(ui, 'run-ponytail-audit')
  expect(draft).toBe('/agent-skills:ponytail-audit the cart totals')
  // No box to fill (a dialog, a headless run): the person is told the command, and the list stays open.
  box = false
  await openSkills(ui, '倉庫治理')
  await tap(ui, 'run-ponytail-audit')
  expect(toasts.at(-1)).toContain('/agent-skills:ponytail-audit')
  expect(draft).toBe('/agent-skills:ponytail-audit the cart totals')
  expect(await ui.find({ key: 'category' })).toBeDefined()
  expect(sent).toEqual([])
  await ui.unmount()
})

test('the skill list shows one category at a time, with no stars and no skills on the line', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  const sent: string[] = []
  on('command.run', ($, e) => {
    sent.push(e.command)
    return { text: '' }
  })
  const filled: string[] = []
  on('prompt.read', () => ({ value: { text: '', cursor: 0 } }) as never)
  on('prompt.fill', ($, e) => {
    filled.push(e.text)
    return { isFilled: true } as never
  })
  on('ui.toast', () => ({ value: undefined }))
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...BAND })
    await tap(ui, 'details')
    await tap(ui, 'skills-direct')
    // One picker for the categories, so they never read as skills.
    expect(await ui.find({ key: 'category' })).toMatchObject({ type: 'Select', props: { label: '分類' } })
    await ui.select({ key: 'category', value: '除錯' })
    expect(await ui.find({ key: 'category' })).toMatchObject({ props: { value: '除錯' } })
    expect(await shows(ui, 'run-evidence-first-debugging')).toMatch(/先取證再除錯/)
    expect(await ui.find({ key: 'run-design-and-plan' })).toBeUndefined()
    expect(await ui.find({ key: 'star-evidence-first-debugging' })).toBeUndefined()
    await tap(ui, 'run-variant-analysis')
    expect(JSON.stringify(await ui.find({ key: 'band-line' }))).not.toContain('fav-')
    await ui.unmount()
  }
  expect(filled).toEqual(['/agent-skills:variant-analysis ', '/agent-skills:variant-analysis '])
  expect(sent).toEqual([])
})

test('the ponytail level skill is not a button: the level buttons set it; it has no category, only a dim card in a search', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND, props: {...BAND.props,maxRows:40} })
  await openSkills(ui, '倉庫治理')
  expect(await ui.find({ key: 'run-ponytail' })).toBeUndefined()
  expect(await ui.find({ key: 'skill-ponytail' })).toBeUndefined()
  expect(await ui.find({ key: 'run-ponytail-debt' })).toBeDefined()
  await $.command.run({ command: 'task-skill', args: 'ponytail' } as never)
  expect(await ui.find({ key: 'run-ponytail' })).toBeUndefined()
  expect(await ui.find({ key: 'skill-ponytail', text: /按「精簡」鈕/ })).toBeDefined()
  await ui.unmount()
})

test('the line: what is read on the left, the level and ⋯ at the right end; favorites an older band stored draw nothing', async ($, on) => {
  mock.clock(on)
  const stored: Record<string, unknown> = { favorites: ['ponytail-review', 'review-work'], details: true }
  on('store.get', ($, e) => ({ value: stored[(e as { key: string }).key] }) as never)
  on('store.set', () => ({ value: undefined }) as never)
  on('session.repo', () => ({ value: { root: '/repo/shop' } }) as never)
  on('session.id', () => ({ value: 's1' }))
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '' } }) as never)
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/repo/shop', surface: null } as never)
  type Node = { type?: string; props: Record<string, unknown>; children: { type?: string; props?: { key?: string } }[] }
  for (const surface of ['terminal', 'desktop'] as const) {
    for (const width of [40, 200]) {
      const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...BAND, props: { ...BAND.props, bodyColumns: width } })
      const line = (await ui.find({ key: 'band-line' })) as Node
      // Always free to wrap: the desktop's text can be wider than bodyColumns counts, so nothing falls off its edge.
      expect(line.props).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap' })
      // The cost and the work light (a Text carries no key), then the controls last.
      expect(line.children.map(c => c.props?.key ?? c.type)).toEqual([...(width >= 64 ? ['Text'] : []), surface === 'desktop' ? 'busy' : 'Text', 'controls'])
      // The controls grow to the right edge and end there, also when they wrap to a line of their own.
      const controls = (await ui.find({ key: 'controls' })) as Node
      expect(controls.props).toMatchObject({ flexGrow: 1, justifyContent: 'flex-end', flexWrap: 'wrap' })
      expect(controls.children.map(c => c.props?.key)).toEqual(['mode', 'skills-direct', 'details'])
      // A stored details: true from an older band opens nothing.
      expect(await ui.find({ key: 'copy' })).toBeUndefined()
      await ui.unmount()
    }
  }
})

test('copy hands the task to the clipboard as Markdown', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  const copied: string[] = []
  on('ui.copy', ($, e) => {
    copied.push(e.text)
    return { value: { isCopied: true as const } }
  })
  on('ui.toast', () => ({ value: undefined }))
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  await tap(ui, 'details')
  expect(await ui.find({ key: 'task' })).toBeUndefined()
  await tap(ui, 'copy')
  expect(copied.length).toBe(1)
  expect(copied[0]).toContain('## 未命名工作階段')
  expect(copied[0]).toContain('| 回合 | 0 |')
  await ui.unmount()
})

test('the board button names the file, and says so when the opener fails', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  on('env.get', ($, e) => ({ value: e.name === 'HOME' ? '/home/u' : undefined }))
  on('fs.read', () => ({ deny: 'missing' }) as never)
  on('fs.write', () => ({ value: undefined }))
  on('fs.list', () => ({value:[]}))
  let code = 0
  on('process.run', ($, e) => ({ value: { exitCode: e.argv[0] === 'xdg-open' ? code : 0, stdout: 'Linux', stderr: '' } }) as never)
  const toasts: string[] = []
  on('ui.toast', ($, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  await tap(ui, 'details')
  await tap(ui, 'board')
  code = 1
  await tap(ui, 'board')
  expect(toasts).toEqual(['看板已交給系統開啟：/home/u/.config/ponytail/band/board.html', '無法開啟看板，檔案在 /home/u/.config/ponytail/band/board.html'])
  await ui.unmount()
})

test('a passing test run keeps the row quiet, and an edit after it marks the tests stale', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: 'ℹ pass 14', stderr: '', interrupted: false }, text: 'ℹ pass 14' }) as never)
  on('tool.call', { tool: 'Edit' }, () => ({ result: {}, text: 'ok' }) as never)
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })

  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  // Only what needs a look is drawn: a pass is not.
  expect(await ui.find({ type: 'Text', text: /通過/ })).toBeUndefined()

  await $.tool.call({ tool: 'Edit', file_path: '/repo/cart.py', old_string: 'a = 1', new_string: 'a = 2', replace_all: false } as never)
  expect(await ui.find({ type: 'Text', text: /改過程式，還沒重跑測試/ })).toBeDefined()
  await ui.unmount()
})

test('/task-band reads its argument in any case and refuses others without switching', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  expect((await $.command.run({ command: 'task-band', args: 'bogus' } as never)).text).toContain('用法')
  expect(await ui.find({ key: 'details' })).toBeDefined()
  expect((await $.command.run({ command: 'task-band', args: 'ON' } as never)).text).toBe('任務列已顯示。')
  expect((await $.command.run({ command: 'task-band', args: ' Off ' } as never)).text).toBe('任務列已隱藏。')
  expect(await ui.find({ key: 'details' })).toBeUndefined()
  await ui.unmount()
})

test('where the store refuses, /task-band still hides the band for this session and says so', async ($, on) => {
  mock.clock(on)
  on('store.get', () => ({ value: undefined }) as never)
  on('store.set', () => ({ deny: 'store refused' }) as never)
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  expect((await $.command.run({ command: 'task-band', args: 'off' } as never)).text).toContain('設定無法儲存')
  expect(await ui.find({ key: 'details' })).toBeUndefined()
  await ui.unmount()
})

test('a band hidden in an earlier session stays hidden after session.start', async ($, on) => {
  mock.clock(on)
  // What an earlier session's /task-band off left in the store.
  on('store.get', ($, e) => ({ value: (e as { key: string }).key === 'hidden' ? true : undefined }) as never)
  on('session.repo', () => ({ value: { root: '/repo/shop' } }) as never)
  on('session.id', () => ({ value: 's1' }))
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '' } }) as never)
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/repo/shop', surface: null } as never)
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  expect(await ui.find({ key: 'details' })).toBeUndefined()
  await ui.unmount()
})

test('while upstream Ponytail is enabled the band neither draws, sets the level nor writes the ledger', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  on('state.get', { plugin: 'engine', key: 'plugins' }, () => ({ value: [{ name: 'ponytail', scope: 'user', state: 'enabled' }] }) as never)
  on('env.get', ($, e) => ({ value: e.name === 'HOME' ? '/home/u' : undefined }))
  on('session.repo', () => ({ value: { root: '/repo/shop' } }) as never)
  on('session.id', () => ({ value: 's1' }))
  on('session.turns', () => ({ value: 1 }))
  on('session.usage', () => ({ value: { startedAt: 0, cost: { usd: 0.5 } } }) as never)
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '' } }) as never)
  on('fs.read', () => ({ deny: 'missing' }) as never)
  const written: string[] = []
  on('fs.write', ($, e) => {
    written.push(e.path)
    return { value: undefined }
  })
  on('turn.complete', () => ({ text: '' }))
  on('prompt.compose', () => ({ sections: [] }) as never)
  const session = mock.session(on)
  expect((await $.command.run({ command: 'task-mode', args: 'lite' } as never)).text).toContain('上游 Ponytail 外掛已啟用')
  expect(await modeText($)).toBeUndefined()
  expect(notes(session)).toEqual([])
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  expect(await ui.find({ key: 'details' })).toBeUndefined()
  await $.turn.complete({ answer: '', durationMs: 1000 } as never)
  expect(written).toEqual([])
  await ui.unmount()
})

test('the Markdown export escapes backslashes before pipes, so a name cannot break the table', () => {
  const b: Band = { model: '', cost: 0, spent: 0, turns: 0, turnCosts: [], tokens: NO_TOKENS, busyMs: 0, name: 'a\\|b', project: 'p', session: 's', transcript: '',
    reused: [], created: [], removed: [], openCallers: [], tests: { state: 'none' }, panel: '', hidden: false }
  expect(markdown(snapshot(b, 0)).split('\n')[0]).toBe('## a\\\\\\|b')
  expect(markdown(snapshot(b, 0))).toContain('| 等級 | auto |')
  expect(markdown(snapshot(b, 0, 'lite'))).toContain('| 等級 | lite |')
})

test('update skills: no script says how to install; a check shows the change, a second press installs, cancel is not pressing', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  on('env.get', ($, e) => ({ value: e.name === 'HOME' ? '/home/u' : undefined }))
  let hasScript = false
  on('fs.read', ($, e) => (hasScript && e.path === '/home/u/.local/state/agent-skills/install-claude.sh' ? { value: '#!/bin/sh' } : ({ deny: 'missing' } as never)))
  const ran: string[][] = []
  on('process.run', ($, e) => {
    ran.push([...e.argv])
    const check = e.argv.includes('--check')
    return { value: { exitCode: 0, stdout: check ? 'installed: aaaaaaaaaaaa\navailable: bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb (main)\nchanged skills:\n  skills/review-work' : 'installed', stderr: '' } } as never
  })
  const toasts: string[] = []
  on('ui.toast', ($, e) => {
    toasts.push((e as { text: string }).text ?? JSON.stringify(e))
    return { value: undefined }
  })
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  await tap(ui, 'details')
  await tap(ui, 'update')
  expect(toasts.at(-1)).toContain('找不到安裝腳本')
  expect(ran.filter(a => a[0] === 'bash')).toEqual([])
  hasScript = true
  await tap(ui, 'update')
  expect(ran.filter(a => a[0] === 'bash').at(-1)).toEqual(['bash', '/home/u/.local/state/agent-skills/install-claude.sh', '--check'])
  expect(toasts.at(-1)).toContain('skills/review-work')
  expect(await ui.find({ key: 'update', text: /套用更新/ })).toBeDefined()
  await tap(ui, 'update')
  // The install runs detached, so it outlives the band when the host unloads the plugin being replaced.
  const detached = ran.at(-1) ?? []
  expect(detached.slice(0, 2)).toEqual(['sh', '-c'])
  expect(detached[2]).toContain('setsid -f sh -c "$3"')
  expect(detached[6]).toContain('bash "$0" --ref "$2"')
  expect(detached.slice(3, 6)).toEqual(['/home/u/.local/state/agent-skills/install-claude.sh', '/home/u/.local/state/agent-skills/last-update.log', 'b'.repeat(40)])
  expect(ran.filter(a => a[0] === 'bash' && !a.includes('--check'))).toEqual([])
  expect(toasts.at(-1)).toContain('開新的工作階段')
  expect(await ui.find({ key: 'update', text: /更新技能/ })).toBeDefined()
  await ui.unmount()
})

test('a portrait-narrow band keeps every tool and every level on screen', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  for (const width of [36, 50, 160]) {
    const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'desktop', ...BAND, props: { ...BAND.props, bodyColumns: width } })
    // In a narrow band a panel is fewer cards a page; every one is still reached by turning pages.
    const reach = async (key: string) => {
      for (let i = 0; i < 6 && !(await ui.find({ key })) && (await ui.find({ key: 'next-page' })); i++) await ui.press({ key: 'next-page' })
      expect(await ui.find({ key }), `${key} at ${width}`).toBeDefined()
    }
    await tap(ui, 'details')
    expect(await ui.find({ key: 'details' })).toBeDefined()
    for (const key of ['board', 'update', 'copy']) await reach(key)
    await tap(ui, 'mode')
    for (const key of ['mode-auto', 'mode-off', 'mode-lite', 'mode-full', 'mode-ultra']) await reach(key)
    await tap(ui, 'mode')
    expect(await ui.find({ key: 'copy' })).toBeUndefined()
    await ui.unmount()
  }
})

test('an update cut off mid-run does not leave the button stuck on 更新中', async ($, on) => {
  let now = 1_000_000
  on('clock.now', () => ({ value: now }) as never)
  mock.store(on)
  on('env.get', ($, e) => ({ value: e.name === 'HOME' ? '/home/u' : undefined }))
  on('fs.read', () => ({ value: '#!/bin/sh' }) as never)
  // A check that never returns: the band is unloaded before it ends.
  on('process.run', () => new Promise(() => {}) as never)
  on('ui.toast', () => ({ value: undefined }))
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  await tap(ui, 'details')
  void tap(ui, 'update')
  await new Promise(r => setTimeout(r, 50))
  expect(await ui.find({ key: 'update', text: /更新中/ })).toBeDefined()
  now += 11 * 60 * 1000
  await tap(ui, 'details')
  await tap(ui, 'details')
  expect(await ui.find({ key: 'update', text: /更新技能/ })).toBeDefined()
  await ui.unmount()
})

test('status lights: the work light turns yellow while Claude works', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  const dot = async (ui: { find: (q: object) => Promise<unknown> }) => {
    const n = (await ui.find({ type: 'Text', text: /● Claude 已工作 0 秒/ })) as { children: { props: { color?: string } }[] }
    return n.children[0]!.props.color
  }
  for (const [working, color] of [[false, 'inactive'], [true, 'warning']] as const) {
    const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND, props: { ...BAND.props, isWorking: working } })
    expect(await dot(ui)).toBe(color)
    await ui.unmount()
  }
  // The desktop draws the board's glowing lights, one per state.
  expect(lightSvg('success')).toContain('#6abf69')
  expect(lightSvg('warning')).toContain('filter="url(#g)"')
})

test('every button is plain: what is in force is bold with a check, not a fill that covers the hint below', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  type Node = { type: string; props?: Record<string, unknown>; children: (Node | string)[] }
  for (const surface of ['desktop', 'terminal'] as const) {
    const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...BAND })
    const primaries = async () => (JSON.stringify(await ui.find({ type: 'Box' })).match(/"variant":"primary"/g) ?? []).length
    expect(await ui.find({ key: 'mode', text: /▾/ })).toMatchObject({ props: { plain: true } })
    await tap(ui, 'mode')
    expect(await ui.find({ key: 'mode', text: /▴/ })).toBeDefined()
    expect(await shows(ui, 'mode-auto')).toMatch(/auto ✓/)
    expect(await primaries()).toBe(0)
    await tap(ui, 'details')
    expect(await ui.find({ key: 'details' })).toMatchObject({ props: { plain: true } })
    const desktop = surface === 'desktop'
    // A desktop cell is a card drawn by ./card.tsx; a terminal cell has its name as a plain button.
    for (const key of ['copy', 'board'])
      expect(await ui.find({ key })).toMatchObject(desktop ? { type: 'Client', props: { module: 'hooks/band/card.tsx' } } : { props: { plain: true } })
    // The update looks as pressable as the other tools (it was dim until it had something to apply, which read as
    // disabled); it is dim only while it runs.
    expect(await ui.find({ key: 'update' })).toMatchObject(desktop ? { props: { props: { pressable: true } } } : { props: { plain: true } })
    expect(JSON.stringify(await ui.find({ key: 'update' }))).not.toMatch(/"dim(Color)?":true/)
    await tap(ui, 'skills-direct')
    expect(await primaries()).toBe(0)
    if (desktop) {
      // The whole card is the target, so it has no button inside; the cards of a panel share one height.
      const rows = new Set<unknown>()
      for (const id of ['agent-router', 'design-and-plan', 'execute-plan']) rows.add(((await ui.find({ key: `run-${id}` })) as Node).props?.props)
      // The cards of a panel have the same number of hint lines, whatever their hints: one where the cards are wide.
      expect([...rows].map(p => (p as { lines: string[] }).lines.length)).toEqual([1, 1, 1])
    } else {
      // Each cell is a card: a faint round frame that lights under the pointer, its title the one button, the hint text.
      const card = (await ui.find({ key: 'skill-design-and-plan' })) as Node
      // (The test tree leaves hover styles out, so the lit frame is not asserted here.)
      expect(card.props).toMatchObject({ borderStyle: 'round', borderDimColor: true, paddingX: 1 })
      expect(card.props.flexGrow).toBeUndefined()
      expect(((await ui.find({ key: 'skill-list' })) as Node).props).toMatchObject({ alignItems: 'stretch' })
      expect(JSON.stringify(card).match(/"type":"Button"/g)).toHaveLength(1)
    }
    // No fill at rest, and nothing placed over the band.
    const tree = JSON.stringify(await ui.find({ type: 'Box' }))
    expect(tree).not.toContain('"position"')
    expect(tree).not.toContain('backgroundColor')
    // The skills sit in the same cells as the levels and the tools: equal widths, a name over what it does.
    const widths = new Set<unknown>()
    for (const id of ['agent-router', 'design-and-plan', 'execute-plan'])
      widths.add(((await ui.find({ key: desktop ? `run-${id}` : `skill-${id}` })) as Node).props?.width)
    // Three cards share the whole line.
    expect([...widths]).toEqual([Math.floor((120 - 2) / 3)])
    // Above the skills only the category (and a pager when the category has more than a line of cards).
    expect(await ui.find({ type: 'Text', text: /點一格把指令填入輸入框/ })).toBeUndefined()
    expect(await ui.find({ key: 'category' })).toBeDefined()
    for (const key of ['back', 'next-page']) expect(await ui.find({ key })).toBeUndefined()
    // No stray text node beside the category picker on the line when there is no search (the header has no row now).
    expect(await ui.find({ key: 'skills-head' })).toBeUndefined()
    expect(JSON.stringify(await ui.find({ key: 'controls' }))).not.toMatch(/"children":\[[^\]]*""/)
    await tap(ui, 'details')
    await ui.unmount()
  }
})

test('panels open above the line, so the line and the button just pressed stay put', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  type Node = { props: Record<string, unknown>; children: { props: { key?: string } }[] }
  const keys = (n: Node) => n.children.map(c => c.props.key)
  for (const width of [40, 200]) {
    // 40 columns and 9 rows: too short for cards, so the plain list.
    const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'desktop', ...BAND, props: { ...BAND.props, bodyColumns: width, ...(width === 40 ? { maxRows: 9 } : {}) } })
    // The band's own column, inside the slot's.
    const band = async () => ((await ui.find({ type: 'Box' })) as { children: Node[] }).children[0] as Node
    await tap(ui, 'details')
    expect(keys(await band())).toEqual(['tools', 'band-line'])
    const tools = (await ui.find({ key: 'tools' })) as Node
    if (width === 40) {
      expect(tools.props).toMatchObject({ flexDirection:'column', width })
      expect(await ui.find({key:'copy'})).toMatchObject({type:'Button'})
      await tap(ui,'details')
      await ui.unmount()
      continue
    }
    // Equal cells across the band, a button over what it does.
    expect(keys(tools)).toEqual(['copy', 'board', 'update'])
    expect(tools.props).toMatchObject({ flexDirection: 'row', flexWrap: 'nowrap', width })
    const cell = (tools.children[0] as unknown as Node).props
    expect(cell).toMatchObject({ width: Math.floor((width - 2) / 3) })
    expect(cell.flexGrow).toBeUndefined()
    await tap(ui, 'skills-direct')
    expect(keys(await band())).toEqual(['skills', 'band-line'])
    expect(keys((await ui.find({ key: 'skill-list' })) as Node)).toEqual(['run-agent-router', 'run-design-and-plan', 'run-execute-plan'])
    await tap(ui, 'mode')
    expect(keys(await band())).toEqual(['levels', 'band-line'])
    expect(keys((await ui.find({ key: 'levels' })) as Node)).toEqual(['mode-auto', 'mode-off', 'mode-lite', 'mode-full', 'mode-ultra'])
    await tap(ui, 'mode')
    await ui.unmount()
  }
})

test('a desktop card is pressed by a left click on it; dragging off it or another button presses nothing', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  mock.session(on)
  on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'engine', scope: 'shared' }] }) as never)
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'desktop', ...BAND })
  await tap(ui, 'mode')
  const at = (type: 'down' | 'up', x: number, button: 'left' | 'right' = 'left') => ui.pointer({ type, x, y: 1, button, in: 'mode-ultra' })
  // Down on the card, up off it: a press taken back.
  await at('down', 1)
  await at('up', -1)
  expect(await modeText($)).toBeUndefined()
  // A right click is not a press.
  await at('down', 1, 'right')
  await at('up', 1, 'right')
  expect(await modeText($)).toBeUndefined()
  expect(await ui.find({ key: 'mode-ultra' })).toBeDefined()
  // Anywhere on the card counts, not only its name.
  await ui.pointer({ type: 'down', x: 3, y: 4, button: 'left', in: 'mode-ultra' })
  await ui.pointer({ type: 'up', x: 3, y: 4, button: 'left', in: 'mode-ultra' })
  expect(await modeText($)).toContain('mode "ultra"')
  expect(await ui.find({ key: 'mode-ultra' })).toBeUndefined()
  await ui.unmount()
})

test('with the band drawn in several places, a card in each of them still answers a click', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  mock.session(on)
  on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'engine', scope: 'shared' }] }) as never)
  const mount = () => $.ui.mount({ plugin: 'agent-skills', surface: 'desktop', ...BAND })
  const uis = [await mount(), await mount(), await mount()]
  for (const [i, level] of (['lite', 'full', 'ultra'] as const).entries()) {
    const ui = uis[i]!
    // Every instance redraws in the order mounted, so the first is the oldest when its card is clicked.
    await tap(uis[2]!, 'mode')
    for (const each of uis) expect(await each.find({ key: `mode-${level}` })).toBeDefined()
    await tap(ui, `mode-${level}`)
    expect(await modeText($)).toContain(`mode "${level}"`)
  }
  for (const ui of uis) await ui.unmount()
})

test('a failed notification rolls back and the same mode retries', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  let calls = 0
  const notify = async () => { if (++calls === 1) throw new Error('offline') }
  let mode = ''
  const write = async (change: (prev: string) => string) => { mode = change(mode) }
  await expect(changeLevel('full', write, notify)).rejects.toThrow('offline')
  expect(mode).toBe('')
  await changeLevel('full', write, notify)
  expect(mode).toBe('full')
  expect(calls).toBe(2)
})

test('unreadable draft never triggers fill', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  let fills = 0
  on('prompt.read', () => ({deny:'offline'}) as never)
  on('prompt.fill', () => { fills++; return {isFilled:true} as never })
  on('ui.toast', () => ({value:undefined}))
  const ui = await $.ui.mount({plugin:'agent-skills',surface:'terminal',...BAND})
  await openSkills(ui, '除錯')
  await tap(ui, 'run-variant-analysis')
  expect(fills).toBe(0)
  await ui.unmount()
})

test('short desktop and terminal use operable compact controls and return to tools', async ($,on) => {
  mock.clock(on)
  mock.store(on)
  for (const surface of ['terminal','desktop'] as const) {
    const ui = await $.ui.mount({ plugin:'agent-skills',surface,...BAND,props:{...BAND.props,bodyColumns:36,maxRows:10} })
    await tap(ui,'skills-direct')
    await ui.select({key:'category',value:'規劃'})
    expect(await ui.find({key:'run-design-and-plan'})).toMatchObject({type:'Button'})
    await ui.select({key:'category',value:'倉庫治理'})
    expect(await ui.find({key:'run-ponytail'})).toBeUndefined()
    expect(await ui.find({key:'run-ponytail-audit'})).toBeDefined()
    expect(await ui.find({key:'run-repository-governance-bootstrap'})).toBeUndefined()
    await tap(ui,'next-page')
    expect(await ui.find({key:'run-repository-governance-bootstrap'})).toBeDefined()
    await tap(ui,'prev-page')
    await tap(ui,'details')
    expect(await ui.find({key:'copy'})).toMatchObject({type:'Button'})
    await tap(ui,'details')
    await ui.unmount()
  }
})

test('explicit route preview is advisory, scoped and searchable', async ($,on) => {
  mock.clock(on)
  mock.store(on)
  on('session.id',()=>({value:'one'}))
  on('session.start',($,e)=>({cwd:e.cwd}))
  on('session.cwd',()=>({value:'/repo/test'}))
  await $.session.start({cwd:'/repo/test',surface:null} as never)
  const run = async (args:string,command='task-route') => (await $.command.run({command,args} as never)).text
  expect(await run('')).toContain('尚無')
  expect(await run('{"kind":"ci","risk":"high","size":"single","budget":"normal","writes":false}')).toContain('independent-review-unavailable')
  expect(await run('')).toContain('未執行')
  const ui = await $.ui.mount({plugin:'agent-skills',surface:'terminal',...BAND})
  expect(await ui.find({key:'route-preview'})).toBeDefined()
  for (const q of ['先取證','evidence-first-debugging']) {
    expect(await run(q,'task-skill')).toContain('找到 1')
    expect(await ui.find({key:'run-evidence-first-debugging'})).toBeDefined()
  }
  const execution = {
    host:{delegation:true,perAgentModel:true,effortControl:true,speedControl:true,nativeState:'off'},
    currentModel:'main', models:[{id:'main',available:true,authorized:true,roles:['controller','review'],profiles:[{effort:'inherit',speed:'inherit',units:1}]}],
    resources:{now:'2026-12-12T10:00:00Z',tiers:[{minMemAvailableMB:1500,maxWorkers:1,maxConcurrent:1}]}
  }
  const reroute = await run(JSON.stringify({kind:'ci',risk:'high',size:'single',writes:false,budget:'normal',reviewAvailable:true,execution}))
  expect(reroute).toContain('v2')
  expect(reroute).toContain('resource-facts-missing')
  expect(reroute).toContain('worker 上限 0')
  // A refused preview says what is wrong: broken JSON, or the fact the router names.
  expect(await run('{kind')).toContain('不是有效的 JSON')
  expect(await run('{"kind":"ci","size":"single","budget":"normal"}')).toMatch(/無法預覽：.*risk/)
  await run('clear')
  expect(await run('')).toContain('尚無')
  await ui.unmount()
})

// The host owns both sidebars. Redraw the same mounted panel with the remaining
// content area, including a move between displays while the menu stays open.
test('sidebars, rotation and external display keep the current menu usable', async ($,on) => {
  mock.clock(on)
  mock.store(on)
  const displays = [
    { name:'portrait', columns:48, rows:16, left:12, right:12 },
    { name:'landscape', columns:108, rows:6, left:24, right:28 },
    { name:'external', columns:200, rows:24, left:36, right:44 },
  ]
  for (const surface of ['desktop','terminal'] as const) {
    const ui = await $.ui.mount({ plugin:'agent-skills',surface,...BAND })
    await tap(ui,'skills-direct')
    await ui.select({key:'category',value:'規劃'})
    for (const d of displays) {
      for (const [left,right] of [[0,0],[d.left,0],[0,d.right],[d.left,d.right]]) {
        const width = d.columns - left - right
        await ui.redraw({...BAND.props,bodyColumns:width,maxRows:d.rows,scroll:{offset:0,bodyRows:d.rows}})
        expect(await ui.find({key:'band-line'})).toMatchObject({props:{width}})
        expect(await ui.find({key:'category'})).toMatchObject({props:{value:'規劃'}})
        const list = await ui.find({key:'skill-list'}) as {props:{flexDirection:string};children:unknown[]}
        expect(list.props.flexDirection).toBe('row')
        if (d.rows <= 6) expect(await ui.find({key:'next-page'})).toBeDefined()
        expect(await ui.find({key:'skills-direct'})).toBeDefined()
      }
    }
    await ui.redraw({...BAND.props,bodyColumns:36,maxRows:6})
    await tap(ui,'next-page')
    expect(await ui.find({key:'run-design-and-plan'})).toBeDefined()
    await ui.redraw({...BAND.props,bodyColumns:180,maxRows:24})
    expect(await ui.find({key:'run-execute-plan'})).toBeDefined()
    await tap(ui,'details')
    await ui.redraw({...BAND.props,bodyColumns:24,maxRows:6})
    expect(await ui.find({key:'copy'})).toBeDefined()
    await tap(ui,'details')
    await tap(ui,'mode')
    expect(await ui.find({key:'mode-auto'})).toBeDefined()
    await tap(ui,'mode')
    await ui.unmount()
  }
})

// The sizes the F8 really gives the band, read with /task-band size on 2026-12-12: 30 to 162 columns across portrait,
// landscape and either or both sidebars, always 12 rows. At every one of them every panel and every skill category
// is cards: as many a line as fit (five at most), sharing the whole width, pages of equal size, one number of hint
// lines in a panel, and every level, tool and skill reached by turning pages.
{
  type N = { type?: string; props: { key?: string; width?: number; borderStyle?: string; props?: { lines: string[] } }; children?: N[] }
  const walk = (n: N | undefined, hit: (n: N) => void) => {
    if (!n || typeof n !== 'object') return
    hit(n)
    for (const c of n.children ?? []) walk(c, hit)
  }
  const panels: { open: string; key: string; category?: string; want: string[]; all: number }[] = [
    { open: 'mode', key: 'levels', want: ['auto', 'off', 'lite', 'full', 'ultra'].map(m => `mode-${m}`), all: 5 },
    { open: 'details', key: 'tools', want: ['copy', 'board', 'update'], all: 3 },
    // The skill list's groups as the band files them (the level skill has none).
    ...[...new Set(CATALOG.filter(s => categoryOf(s) !== '精簡模式').map(categoryOf))].map(category => ({
      open: 'skills-direct',
      key: 'skill-list',
      category,
      want: CATALOG.filter(s => categoryOf(s) === category && s.runnable).map(s => `run-${s.id}`),
      all: CATALOG.filter(s => categoryOf(s) === category).length,
    })),
  ]
  const MEASURED = [30, 60, 72, 102, 128, 149, 162]
  for (const surface of ['desktop', 'terminal'] as const)
    test(`the cards adapt to every width measured on the F8 (${surface}): full width, equal pages, nothing unreachable`, async ($, on) => {
      mock.clock(on)
      mock.store(on)
      const minCard = surface === 'desktop' ? 19 : 20
      const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...BAND })
      for (const width of MEASURED) {
        await ui.redraw({ ...BAND.props, bodyColumns: width, maxRows: 12, scroll: { offset: 0, bodyRows: 12 } })
        const perLine = Math.max(1, Math.min(5, Math.floor((width + 1) / (minCard + 1))))
        // What the device showed: one card a line with both sidebars open in portrait, five with none in landscape.
        if (surface === 'desktop') expect(perLine).toBe({ 30: 1, 60: 3, 72: 3, 102: 5, 128: 5, 149: 5, 162: 5 }[width]!)
        for (const p of panels) {
          const where = `${surface} ${width} ${p.category ?? p.key}`
          if (!(await ui.find({ key: p.key }))) await tap(ui, p.open)
          if (p.category) await ui.select({ key: 'category', value: p.category })
          const seen = new Set<string>()
          const pageSizes: number[] = []
          const hintLines = new Set<number>()
          const firsts = new Set<string>()
          // The levels and the tools never turn pages: where their cards do not all fit one line they are a single
          // list of buttons, each reached, with no pager and no card.
          if (p.key !== 'skill-list' && perLine < p.all) {
            expect(await ui.find({ key: 'next-page' }), where).toBeUndefined()
            const list = await ui.find({ key: p.key })
            walk(list as N, n => n.props?.key && p.want.includes(n.props.key) && (expect(n.type, where).toBe('Button'), seen.add(n.props.key)))
            expect([...seen].sort(), where).toEqual([...p.want].sort())
            continue
          }
          for (let i = 0; i < 12; i++) {
            const cards: N[] = []
            walk((await ui.find({ key: p.key })) as N, n => {
              if (n.props?.key && p.want.includes(n.props.key)) seen.add(n.props.key)
              if (n.type === 'Client' || n.props?.borderStyle === 'round') cards.push(n)
            })
            expect(cards.length, where).toBeGreaterThan(0)
            // The pager goes round: back at the first page, every page has been seen.
            if (firsts.has(cards[0]!.props.key!)) break
            firsts.add(cards[0]!.props.key!)
            expect(cards.length, where).toBeLessThanOrEqual(perLine)
            pageSizes.push(cards.length)
            // One width on the line, no narrower than a card can be, and the line is the band's whole width: what is
            // left over is less than a column a card.
            const widths = new Set(cards.map(c => c.props.width!))
            expect(widths.size, where).toBe(1)
            const w = [...widths][0]!
            expect(w, where).toBeGreaterThanOrEqual(minCard)
            const used = cards.length * w + cards.length - 1
            expect(used, where).toBeLessThanOrEqual(width)
            expect(width - used, where).toBeLessThan(cards.length)
            if (surface === 'desktop') for (const c of cards) hintLines.add(c.props.props!.lines.length)
            if (!(await ui.find({ key: 'next-page' }))) break
            await ui.press({ key: 'next-page' })
          }
          expect([...seen].sort(), where).toEqual([...p.want].sort())
          // Every card of the panel is on exactly one page, and the pages are of equal size (seven: four and three).
          expect(pageSizes.reduce((a, c) => a + c, 0), where).toBe(p.all)
          expect(Math.max(...pageSizes) - Math.min(...pageSizes), where).toBeLessThanOrEqual(1)
          expect(pageSizes.length, where).toBe(Math.ceil(p.all / perLine))
          if (surface === 'desktop') {
            expect(hintLines.size, where).toBe(1)
            expect([1, 2], where).toContain([...hintLines][0]!)
          }
        }
        for (const key of ['band-line', 'mode', 'skills-direct', 'details']) expect(await ui.find({ key }), `${surface} ${width}`).toBeDefined()
      }
      await ui.unmount()
    })

  // Cards need a card's width and the rows to hold one: 10, or 12 where the narrow band's line wraps. Under either,
  // every panel is the plain list, and everything is still reached.
  test('too narrow for one card, or too short, every panel is the plain list', async ($, on) => {
    mock.clock(on)
    mock.store(on)
    const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'desktop', ...BAND })
    const cases: [number, number, boolean][] = [
      [18, 12, false], [19, 12, true],
      [75, 11, false], [75, 12, true],
      [76, 9, false], [76, 10, true],
      [162, 9, false], [162, 10, true],
    ]
    for (const [width, rows, cardsFit] of cases) {
      await ui.redraw({ ...BAND.props, bodyColumns: width, maxRows: rows, scroll: { offset: 0, bodyRows: rows } })
      for (const p of panels) {
        const where = `${width}x${rows} ${p.category ?? p.key}`
        if (!(await ui.find({ key: p.key }))) await tap(ui, p.open)
        if (p.category) await ui.select({ key: 'category', value: p.category })
        const seen = new Set<string>()
        for (let i = 0; i < 12; i++) {
          let cards = 0
          walk((await ui.find({ key: p.key })) as N, n => {
            if (n.props?.key && p.want.includes(n.props.key)) seen.add(n.props.key)
            if (n.type === 'Client') cards++
          })
          // The levels and the tools are a list of buttons, not cards, where all their cards do not fit one line.
          const fixedList = p.key !== 'skill-list' && Math.max(1, Math.min(5, Math.floor((width + 1) / 20))) < p.all
          expect(cards > 0, where).toBe(cardsFit && !fixedList)
          if (!(await ui.find({ key: 'next-page' }))) break
          await ui.press({ key: 'next-page' })
        }
        expect([...seen].sort(), where).toEqual([...p.want].sort())
      }
    }
    await ui.unmount()
  })
}

test('/task-band size reports the space the host gave the band, at each change', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  const run = async () => (await $.command.run({ command: 'task-band', args: 'size' } as never)).text
  expect(await run()).toContain('還沒畫過')
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'desktop', ...BAND })
  await ui.redraw({ ...BAND.props, bodyColumns: 64, maxRows: 9 })
  await ui.redraw({ ...BAND.props, bodyColumns: 64, maxRows: 9 })
  const text = await run()
  expect(text).toContain('目前：desktop 64 欄 × 9 行')
  // A redraw at the same size adds nothing: exactly the two sizes, in order.
  expect(text).toBe('目前：desktop 64 欄 × 9 行\n這次看過（依序）：desktop 120 欄 × 12 行、desktop 64 欄 × 9 行')
  // Only the last 16 are kept.
  for (let width = 80; width < 100; width++) await ui.redraw({ ...BAND.props, bodyColumns: width, maxRows: 9 })
  const kept = (await run()).split('\n')[1]!.split('、')
  expect(kept.length).toBe(16)
  expect(kept.at(-1)).toBe('desktop 99 欄 × 9 行')
  // Asking changes nothing: the band is still shown.
  expect(await ui.find({ key: 'band-line' })).toBeDefined()
  await ui.unmount()
})

// ---- Issue #115, phase 1: no pages in the tools and the levels, the skills first screen, one row less in landscape ----
{
  type N = { type?: string; props?: Record<string, unknown> & { key?: string; props?: { lines?: string[]; pressable?: boolean }; options?: { value: string }[]; value?: string; flexDirection?: string; gap?: number; borderStyle?: string }; children?: (N | string)[] }
  const SURFACES = ['terminal', 'desktop'] as const
  const at = (width: number, rows: number) => ({ ...BAND, props: { ...BAND.props, bodyColumns: width, maxRows: rows, scroll: { offset: 0, bodyRows: rows } } })
  const walk = (n: unknown, hit: (n: N) => void) => {
    if (!n || typeof n !== 'object') return
    hit(n as N)
    for (const c of (n as N).children ?? []) walk(c, hit)
  }
  const keysIn = (n: unknown, want: (k: string) => boolean) => {
    const out: string[] = []
    walk(n, x => x.props?.key && want(x.props.key) && !out.includes(x.props.key) && out.push(x.props.key))
    return out
  }
  // A screen's height in rows as the tree gives it: a card is its border, its name and its hint lines; a column adds
  // its rows and gaps, a row is as tall as its tallest cell. (No text wraps at the widths this is used at.)
  const rowsOf = (n: N | string): number => {
    if (typeof n === 'string') return 1
    if (n.type === 'Client') return (n.props?.props?.lines?.length ?? 0) + 3
    const kids = (n.children ?? []).filter((c): c is N => typeof c === 'object' && c !== null)
    if (n.type !== 'Box' || kids.length === 0) return 1
    const border = n.props?.borderStyle ? 2 : 0
    if (n.props?.flexDirection === 'column') return kids.reduce((s, k) => s + rowsOf(k), 0) + (n.props.gap ?? 0) * (kids.length - 1) + border
    return Math.max(...kids.map(rowsOf)) + border
  }
  // Every key of the open panel, page by page, until the pager comes round.
  const allPages = async (ui: Mounted, panelKey: string, want: (k: string) => boolean) => {
    const seen: string[] = []
    const firsts = new Set<string>()
    for (let i = 0; i < 12; i++) {
      const page = keysIn(await ui.find({ key: panelKey }), k => k !== panelKey && want(k))
      if (firsts.has(page[0] ?? '')) break
      firsts.add(page[0] ?? '')
      for (const k of page) if (!seen.includes(k)) seen.push(k)
      if (!(await (ui.find({ key: 'next-page' })))) break
      await ui.press({ key: 'next-page' })
    }
    return seen
  }
  const MODE_CODES = ['auto', 'off', 'lite', 'full', 'ultra']
  const NAMES: Record<string, string> = { auto: '自動', off: '關閉', lite: '輕度', full: '標準', ultra: '極致' }
  const toolMocks = (on: Parameters<Parameters<typeof test>[1]>[1]) => {
    mock.clock(on)
    mock.store(on)
    on('env.get', ($, e) => ({ value: e.name === 'HOME' ? '/home/u' : undefined }))
    on('fs.read', ($, e) => (e.path.endsWith('install-claude.sh') ? { value: '#!/bin/sh' } : ({ deny: 'missing' } as never)))
    on('fs.write', () => ({ value: undefined }))
    on('fs.list', () => ({ value: [] }))
    const ran: string[][] = []
    on('process.run', ($, e) => {
      ran.push([...e.argv])
      const check = e.argv.includes('--check')
      return { value: { exitCode: 0, stdout: check ? 'installed: aaaaaaaaaaaa\navailable: bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb (main)' : 'Linux', stderr: '' } } as never
    })
    const copied: string[] = []
    on('ui.copy', ($, e) => (copied.push(e.text), { value: { isCopied: true as const } }))
    on('ui.toast', () => ({ value: undefined }))
    return { ran, copied }
  }

  test('#115 tools: no pages at 30, 60, 120 and 219 columns; the three tools are reached and do their work; a first update only checks', async ($, on) => {
    const { ran, copied } = toolMocks(on)
    for (const surface of SURFACES) for (const width of [30, 60, 120, 219]) {
      const where = `${surface} ${width}`
      ran.length = 0
      const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...at(width, 12) })
      await tap(ui, 'details')
      for (const key of ['next-page', 'prev-page']) expect(await ui.find({ key }), where).toBeUndefined()
      expect(keysIn(await ui.find({ key: 'tools' }), k => ['copy', 'board', 'update'].includes(k)), where).toEqual(['copy', 'board', 'update'])
      // The first press of update says what it does, and the step after it.
      expect(JSON.stringify(await ui.find({ key: 'tools' })), where).toContain('只檢查')
      const before = copied.length
      await tap(ui, 'copy')
      expect(copied.length, where).toBe(before + 1)
      await tap(ui, 'board')
      expect(ran.some(a => a[0] === 'xdg-open'), where).toBe(true)
      await tap(ui, 'update')
      expect(ran.filter(a => a[0] === 'bash' || a[0] === 'sh'), where).toEqual([['bash', '/home/u/.local/state/agent-skills/install-claude.sh', '--check']])
      expect(await shows(ui, 'update'), where).toContain('套用更新')
      expect(JSON.stringify(await ui.find({ key: 'tools' })), where).toContain('下一步')
      await tap(ui, 'details')
      await ui.unmount()
    }
  })

  test('#115 tools: with almost no rows (4 and 5) the tools are one list of three buttons, no pager', async ($, on) => {
    const { copied } = toolMocks(on)
    for (const surface of SURFACES) for (const [width, rows] of [[120, 4], [36, 5], [30, 4]] as const) {
      const where = `${surface} ${width}x${rows}`
      const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...at(width, rows) })
      await tap(ui, 'details')
      const tools = (await ui.find({ key: 'tools' })) as N
      expect(tools.props?.flexDirection, where).toBe('column')
      const buttons: string[] = []
      walk(tools, x => x.type === 'Button' && x.props?.key && buttons.push(x.props.key))
      expect(buttons, where).toEqual(['copy', 'board', 'update'])
      expect(await ui.find({ key: 'next-page' }), where).toBeUndefined()
      await tap(ui, 'copy')
      expect(copied.length, where).toBeGreaterThan(0)
      await tap(ui, 'details')
      await ui.unmount()
    }
  })

  test('#115 levels: all five in one list at every width, none of them paged; the check and the word 目前 each mark the current one; narrow shows only its hint', async ($, on) => {
    mock.clock(on)
    mock.store(on)
    mock.session(on)
    on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'engine', scope: 'shared' }] }) as never)
    for (const surface of SURFACES) {
      const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...BAND })
      let current = 'auto'
      for (const [i, width] of [30, 60, 90, 120, 219].entries()) {
        const where = `${surface} ${width}`
        await ui.redraw({ ...BAND.props, bodyColumns: width, maxRows: 12, scroll: { offset: 0, bodyRows: 12 } })
        if (!(await ui.find({ key: 'mode-auto' }))) await tap(ui, 'mode')
        expect(await ui.find({ key: 'next-page' }), where).toBeUndefined()
        for (const m of MODE_CODES) {
          const text = await shows(ui, `mode-${m}`)
          expect(text, where).toContain(NAMES[m]!)
          expect(text, where).toContain(m)
          expect(text.includes('✓'), `${where} ${m} check`).toBe(m === current)
          // The word 目前 in a list's row, the bold name on a button or card: each says it without the check. The list is
          // the narrowest layout only (60 and below on both surfaces); 90 is now one line of buttons, not the list.
          if (width <= 60) expect(text.includes('目前'), `${where} ${m} word`).toBe(m === current)
          else expect(text.includes('"bold":true'), `${where} ${m} bold`).toBe(m === current)
        }
        const panel = JSON.stringify(await ui.find({ key: 'levels' }))
        if (width <= 60) {
          // Narrow: the list carries the hint of the chosen one only.
          expect(panel, where).toContain(MODE_HINTS[current]!)
          for (const m of MODE_CODES) if (m !== current) expect(panel, where).not.toContain(MODE_HINTS[m]!)
        }
        // Pick another one on every width: it is taken, and the panel closes.
        const next = MODE_CODES[(i + 1) % 5]!
        await tap(ui, `mode-${next}`)
        expect(await modeText($) ?? 'mode "auto"', where).toContain(`mode "${next === 'auto' ? 'auto' : next}"`)
        expect(await ui.find({ key: 'mode-auto' }), where).toBeUndefined()
        current = next
      }
      await tap(ui, 'mode')
      await tap(ui, 'mode-auto')
      await ui.unmount()
    }
  })

  test('#115 skills: two columns put two pressable skills on the first screen of every category, and of a search', async ($, on) => {
    mock.clock(on)
    mock.store(on)
    on('prompt.read', () => ({ value: { text: '', cursor: 0 } }) as never)
    const filled: string[] = []
    on('prompt.fill', ($, e) => (filled.push(e.text), { isFilled: true } as never))
    on('ui.toast', () => ({ value: undefined }))
    const pressable = (n: unknown) => {
      const out: string[] = []
      walk(n, x => {
        if (x.type === 'Client' && x.props?.props?.pressable) out.push(x.props.key!)
        else if (x.type === 'Button' && x.props?.key?.startsWith('run-')) out.push(x.props.key)
      })
      return out
    }
    for (const surface of SURFACES) {
      const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...at(50, 12) })
      if (!(await ui.find({ key: 'category' }))) await tap(ui, 'skills-direct')
      const categories = ((await ui.find({ key: 'category' })) as N).props!.options!.map(o => o.value)
      for (const c of categories) {
        const where = `${surface} ${c}`
        if (!(await ui.find({ key: 'category' }))) await tap(ui, 'skills-direct')
        await ui.select({ key: 'category', value: c })
        const first = pressable(await ui.find({ key: 'skill-list' }))
        const total = (await allPages(ui, 'skill-list', k => k.startsWith('run-'))).length
        // Back to the first page, whatever the pager did.
        await ui.select({ key: 'category', value: c })
        expect(first.length, `${where}: pressable on the first screen`).toBe(Math.min(2, total))
        for (const key of first) {
          filled.length = 0
          await tap(ui, key)
          expect(filled, `${where} ${key}`).toEqual([`/agent-skills:${key.slice(4)} `])
          await tap(ui, 'skills-direct')
          await ui.select({ key: 'category', value: c })
        }
      }
      // A search lists what runs first, so its first screen holds two as well.
      await $.command.run({ command: 'task-skill', args: 'ponytail' } as never)
      expect(pressable(await ui.find({ key: 'skill-list' })).length, `${surface} search`).toBe(2)
      await ui.unmount()
    }
  })

  test('#115 skills: 稽核倉庫 and 列出技術債 sit in 倉庫治理, 審查變更 in 審查與驗證, 精簡程度 is gone with its empty category, every id stays, a stale choice falls back', async ($, on) => {
    mock.clock(on)
    mock.store(on, { category: '精簡模式' })
    on('session.id', () => ({ value: 's1' }))
    on('session.start', ($, e) => ({ cwd: e.cwd }))
    on('session.cwd', () => ({ value: '/repo/x' }))
    on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '' } }) as never)
    await $.session.start({ cwd: '/repo/x', surface: null } as never)
    for (const surface of SURFACES) {
      const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...at(120, 40) })
      if (!(await ui.find({ key: 'category' }))) await tap(ui, 'skills-direct')
      // The category kept from an older band names no list now: the first one opens, with its skills.
      const options = ((await ui.find({ key: 'category' })) as N).props!.options!.map(o => o.value)
      expect(options, surface).not.toContain('精簡模式')
      // (Only the first mount: the second finds the category the first left chosen.)
      if (surface === 'terminal') expect(((await ui.find({ key: 'category' })) as N).props!.value, surface).toBe(options[0])
      const where: Record<string, string[]> = {}
      for (const c of options) {
        await ui.select({ key: 'category', value: c })
        where[c] = await allPages(ui, 'skill-list', k => k.startsWith('run-') || k.startsWith('skill-'))
        expect(where[c]!.length, `${surface} ${c} is not empty`).toBeGreaterThan(0)
      }
      expect(where['倉庫治理'], surface).toEqual(expect.arrayContaining(['run-ponytail-audit', 'run-ponytail-debt']))
      expect(where['審查與驗證'], surface).toContain('run-ponytail-review')
      const all = Object.values(where).flat().map(k => k.replace(/^(run|skill)-/, ''))
      expect(all, surface).not.toContain('ponytail')
      expect([...new Set(all)].sort(), surface).toEqual(CATALOG.filter(s => s.id !== 'ponytail').map(s => s.id).sort())
      await ui.unmount()
    }
  })

  test('#115 skills: a search still shows the level skill as a card that cannot be pressed', async ($, on) => {
    mock.clock(on)
    mock.store(on)
    let fills = 0
    on('prompt.read', () => ({ value: { text: '', cursor: 0 } }) as never)
    on('prompt.fill', () => (fills++, { isFilled: true } as never))
    on('ui.toast', () => ({ value: undefined }))
    for (const surface of SURFACES) {
      const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...at(120, 12) })
      await $.command.run({ command: 'task-skill', args: 'ponytail' } as never)
      if (surface === 'desktop') expect(await ui.find({ key: 'run-ponytail' })).toMatchObject({ props: { props: { pressable: false } } })
      else expect(await ui.find({ key: 'run-ponytail' })).toBeUndefined()
      await ui.unmount()
    }
    expect(fills).toBe(0)
  })

  // The skills panel with a category of three, at 120 columns by 12 rows: before this change the category picker had a
  // row of its own over the cards (8 rows with the line, measured on 7f26d9e); it now sits on the line (7).
  for (const surface of SURFACES) for (const alert of [false, true])
    test(`#115 height (${surface}${alert ? ', one warning' : ''}): the skills panel and its line are 7 rows, 8 before`, async ($, on) => {
      mock.clock(on)
      mock.store(on)
      on('tool.call', { tool: 'Edit' }, () => ({ result: {}, text: 'ok' }) as never)
      on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: 'ℹ pass 14', stderr: '', interrupted: false }, text: 'ℹ pass 14' }) as never)
      const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...BAND })
      if (alert) {
        await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
        await $.tool.call({ tool: 'Edit', file_path: '/repo/cart.py', old_string: 'a = 1', new_string: 'a = 2', replace_all: false } as never)
        expect(await ui.find({ type: 'Text', text: /改過程式/ })).toBeDefined()
      }
      await tap(ui, 'skills-direct')
      await ui.select({ key: 'category', value: '規劃' })
      expect(rowsOf((await ui.find({ type: 'Box' })) as N), 'rows after (8 before)').toBe(7)
      // Nothing was dropped to get there: the picker and the three cards are all on screen.
      expect(await ui.find({ key: 'category' })).toBeDefined()
      expect(keysIn(await ui.find({ key: 'skill-list' }), k => k.startsWith('run-'))).toHaveLength(3)
      await ui.unmount()
    })

  test('#115 height holds with skills used: the names share the panel head', async ($, on) => {
    mock.clock(on)
    mock.store(on)
    on('skill.prompt', ($, e) => ({ text: e.text }))
    for (const surface of ['terminal', 'desktop'] as const) {
      const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...BAND })
      for (const id of ['design-and-plan', 'evidence-first-debugging', 'review-work', 'verification-integrity']) await $.skill.prompt({ skill: id, text: 'x' })
      if (!(await ui.find({ key: 'category' }))) await tap(ui, 'skills-direct')  // the panel stays open across mounts
      await ui.select({ key: 'category', value: '規劃' })
      expect(await ui.find({ type: 'Text', text: /^已用：/ }), surface).toBeDefined()
      expect(rowsOf((await ui.find({ type: 'Box' })) as N), surface).toBe(7)
      expect(keysIn(await ui.find({ key: 'skill-list' }), k => k.startsWith('run-'))).toHaveLength(3)
      await ui.unmount()
    }
  })

  test('#115 a panel left open while the width and the sidebars change keeps its selection and its page valid', async ($, on) => {
    mock.clock(on)
    mock.store(on)
    mock.session(on)
    on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'engine', scope: 'shared' }] }) as never)
    const sizes: [number, number][] = [[219, 24], [120, 12], [60, 12], [36, 12], [30, 12], [108, 6], [48, 16], [120, 12]]
    for (const surface of SURFACES) {
      const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...BAND })
      await tap(ui, 'mode')
      await tap(ui, 'mode-ultra')
      await tap(ui, 'mode')
      for (const [width, rows] of sizes) {
        const where = `${surface} ${width}x${rows} levels`
        await ui.redraw({ ...BAND.props, bodyColumns: width, maxRows: rows, scroll: { offset: 0, bodyRows: rows } })
        expect(await ui.find({ key: 'mode', text: /ultra/ }), where).toBeDefined()
        expect(await ui.find({ key: 'next-page' }), where).toBeUndefined()
        for (const m of MODE_CODES) expect((await shows(ui, `mode-${m}`)).includes('✓'), `${where} ${m}`).toBe(m === 'ultra')
      }
      await tap(ui, 'skills-direct')
      await ui.select({ key: 'category', value: '倉庫治理' })
      await ui.redraw({ ...BAND.props, bodyColumns: 36, maxRows: 12 })
      await tap(ui, 'next-page')
      await ui.redraw({ ...BAND.props, bodyColumns: 219, maxRows: 24 })
      expect(await ui.find({ key: 'category' }), surface).toMatchObject({ props: { value: '倉庫治理' } })
      expect(keysIn(await ui.find({ key: 'skill-list' }), k => k.startsWith('run-')).length, surface).toBeGreaterThan(0)
      await tap(ui, 'skills-direct')
      await tap(ui, 'mode')
      await tap(ui, 'mode-auto')
      await ui.unmount()
    }
  })

  test('#115 keyboard and pointer choose, cancel and return; the entry button stays to take the focus back', async ($, on) => {
    mock.clock(on)
    mock.store(on)
    mock.session(on)
    on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'engine', scope: 'shared' }] }) as never)
    // The focus going back is a $.ui.focus the band asks for; the test host cannot answer it from a hook ("no
    // implementation for ui.focus"), so the call is best effort here and its landing is a device check (NOT_RUN).
    for (const surface of SURFACES) {
      const ui = (await $.ui.mount({ plugin: 'agent-skills', surface, ...BAND })) as Mounted & { key: (k: { key: string; in: string }) => Promise<unknown> }
      // Choose with the keyboard: Enter on a card on the desktop, the Button's press in a terminal.
      for (const [m, k] of [['lite', 'return'], ['full', ' ']] as const) {
        await tap(ui, 'mode')
        if (surface === 'desktop') await ui.key({ key: k, in: `mode-${m}` })
        else await ui.press({ key: `mode-${m}` })
        expect(await modeText($), `${surface} ${m}`).toContain(`mode "${m}"`)
        expect(await ui.find({ key: `mode-${m}` }), `${surface} ${m} closed`).toBeUndefined()
      }
      // Cancel: the same button again closes the panel, changes nothing and takes the focus back.
      for (const [entry, inside] of [['mode', 'mode-ultra'], ['skills-direct', 'category'], ['details', 'copy']] as const) {
        await tap(ui, entry)
        expect(await ui.find({ key: inside }), `${surface} ${entry} open`).toBeDefined()
        await tap(ui, entry)
        expect(await ui.find({ key: inside }), `${surface} ${entry} closed`).toBeUndefined()
        // The entry button is still there to take the focus.
        expect(await ui.find({ key: entry }), `${surface} ${entry} entry`).toBeDefined()
      }
      expect(await modeText($)).toContain('mode "full"')
      await tap(ui, 'mode')
      await tap(ui, 'mode-auto')
      await ui.unmount()
    }
  })

  test('#115 a multi-line draft survives every panel action and the resizes; only a skill fill touches it, and nothing is sent', async ($, on) => {
    mock.session(on)
    on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'engine', scope: 'shared' }] }) as never)
    const { copied } = toolMocks(on)
    let draft = 'fix the cart\n  - totals\n\nthen tax'
    const original = draft
    const fills: string[] = []
    const sent: string[] = []
    on('prompt.read', () => ({ value: { text: draft, cursor: draft.length } }) as never)
    on('prompt.fill', ($, e) => (fills.push(e.text), (draft = e.text), { isFilled: true } as never))
    on('prompt.submit', ($, e) => (sent.push(e.text), { value: undefined } as never))
    on('command.run', ($, e) => (sent.push(e.command), { text: '' }))
    for (const surface of SURFACES) {
      draft = original
      const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...BAND })
      await tap(ui, 'mode')
      await ui.redraw({ ...BAND.props, bodyColumns: 36, maxRows: 12 })
      await tap(ui, 'mode-lite')
      await tap(ui, 'details')
      await ui.redraw({ ...BAND.props, bodyColumns: 219, maxRows: 24 })
      await tap(ui, 'copy')
      await tap(ui, 'update')
      await tap(ui, 'details')
      expect(copied.length).toBeGreaterThan(0)
      expect(fills, surface).toEqual([])
      expect(draft, surface).toBe(original)
      await tap(ui, 'skills-direct')
      await ui.select({ key: 'category', value: '倉庫治理' })
      await tap(ui, 'run-markdown-governance')
      expect(draft, surface).toBe(`/agent-skills:markdown-governance ${original}`)
      expect(sent, surface).toEqual([])
      await tap(ui, 'mode')
      await tap(ui, 'mode-auto')
      await ui.unmount()
      fills.length = 0
    }
  })

  test('#115 in a narrow band the warnings stay readable in full and the person goes back to the band', async ($, on) => {
    mock.clock(on)
    mock.store(on)
    on('env.get', ($, e) => ({ value: e.name === 'HOME' ? '/home/u' : undefined }))
    on('session.repo', () => ({ value: { root: '/repo/shop' } }) as never)
    on('session.id', () => ({ value: 's1' }))
    on('session.turns', () => ({ value: 1 }))
    on('session.usage', () => ({ value: { startedAt: 0, cost: { usd: 0.5 } } }) as never)
    on('fs.read', () => ({ deny: 'missing' }) as never)
    on('process.run', ($, e) => ({ value: e.argv[0] === 'git' && e.argv.includes('-nE') ? { exitCode: 0, stdout: 'lib/price.py:1:def format_price(x):', stderr: '' } : { exitCode: 1, stdout: '', stderr: '' } }) as never)
    on('session.start', ($, e) => ({ cwd: e.cwd }))
    on('tool.call', { tool: 'Edit' }, () => ({ result: {}, text: 'ok' }) as never)
    on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: '1 failed, 8 passed', stderr: '', interrupted: false }, text: '1 failed, 8 passed' }) as never)
    const toasts: string[] = []
    on('ui.toast', ($, e) => (toasts.push(e.text), { value: undefined }))
    await $.session.start({ cwd: '/repo/shop', surface: null } as never)
    for (const surface of SURFACES) {
      const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...at(36, 12) })
      await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
      await $.tool.call({ tool: 'Edit', file_path: '/repo/shop/cart.py', old_string: '', new_string: 'def formatPrice(x):\n    return x', replace_all: false } as never)
      expect(await ui.find({ key: 'alerts', text: /1 項/ }), surface).toBeDefined()
      await tap(ui, 'details')
      await tap(ui, 'alerts')
      for (const part of ['改過程式，還沒重跑測試']) expect(toasts.at(-1), `${surface} ${part}`).toContain(part)
      expect(toasts.at(-1), surface).not.toContain('重複')
      // The panel and the line are still there to go back to.
      expect(await ui.find({ key: 'copy' }), surface).toBeDefined()
      await tap(ui, 'details')
      expect(await ui.find({ key: 'copy' }), surface).toBeUndefined()
      expect(await ui.find({ key: 'band-line' }), surface).toBeDefined()
      await ui.unmount()
    }
  })
  // ---- the third layout: one line of small buttons between the cards and the list ----
  type Layout = 'cards' | 'row' | 'list'
  const layoutOf = (panel: unknown, key: string): Layout => {
    let row = false
    let cards = false
    walk(panel, x => {
      if (x.props?.key === `${key}-chips`) row = true
      if (x.type === 'Client' || x.props?.borderStyle) cards = true
    })
    return row ? 'row' : cards ? 'cards' : 'list'
  }
  const PANELS = [
    { name: 'levels', open: 'mode', keys: MODE_CODES.map(m => `mode-${m}`) },
    { name: 'tools', open: 'details', keys: ['copy', 'board', 'update'] },
  ] as const
  type Redrawable = Mounted & { redraw: (p: unknown) => Promise<unknown> }
  // The width range of each layout at 12 rows, read off the tree; the order must be list, row, cards with no gaps.
  const rangesOf = async (ui: Redrawable, panel: (typeof PANELS)[number]) => {
    const found: Record<Layout, number[]> = { list: [], row: [], cards: [] }
    for (let w = 20; w <= 230; w++) {
      await ui.redraw(at(w, 12).props)
      found[layoutOf(await ui.find({ key: panel.name }), panel.name)].push(w)
    }
    const r = (l: Layout) => [found[l][0]!, found[l].at(-1)!] as const
    expect(found.list.length > 0 && found.row.length > 0 && found.cards.length > 0, `${panel.name} has all three layouts`).toBe(true)
    expect(found.list.at(-1)! + 1, `${panel.name} list then row`).toBe(found.row[0])
    expect(found.row.at(-1)! + 1, `${panel.name} row then cards`).toBe(found.cards[0])
    return { list: r('list'), row: r('row'), cards: r('cards') }
  }

  for (const panel of PANELS)
    for (const surface of SURFACES)
      test(`#115 row layout (${panel.name}, ${surface}): list, one line of buttons, cards by width; the row is two lines high and every button works`, async ($, on) => {
        const { ran } = toolMocks(on)
        mock.session(on)
        on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'engine', scope: 'shared' }] }) as never)
        const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...at(120, 12) })
        await tap(ui, panel.open)
        const rg = await rangesOf(ui, panel)
        console.log(`RANGES ${surface} ${panel.name} ${JSON.stringify(rg)}`)
        const width = Math.floor((rg.row[0] + rg.row[1]) / 2)
        await ui.redraw(at(rg.list[1], 12).props)
        const listRows = rowsOf((await ui.find({ key: panel.name })) as N)
        for (const w of [rg.row[0], width, rg.row[1]]) {
          await ui.redraw(at(w, 12).props)
          const tree = (await ui.find({ key: panel.name })) as N
          const where = `${surface} ${panel.name} ${w}`
          expect(layoutOf(tree, panel.name), where).toBe('row')
          for (const key of ['next-page', 'prev-page']) expect(await ui.find({ key }), where).toBeUndefined()
          const chips = (await ui.find({ key: `${panel.name}-chips` })) as N
          expect(chips.props?.flexDirection, where).toBe('row')
          const inChips: string[] = []
          walk(chips, x => x.type === 'Button' && x.props?.key && inChips.push(x.props.key))
          expect(inChips, where).toEqual([...panel.keys])
          expect(rowsOf(tree), `${where}: ${rowsOf(tree)} rows against ${listRows} as a list`).toBeLessThan(listRows)
          expect(rowsOf(tree), where).toBe(2)
        }
        // Cut by one column from the narrowest row, it is the list; one past the widest, the cards.
        await ui.redraw(at(rg.row[0] - 1, 12).props)
        expect(layoutOf(await ui.find({ key: panel.name }), panel.name), `${surface} ${panel.name} one short`).toBe('list')
        await ui.redraw(at(rg.row[1] + 1, 12).props)
        expect(layoutOf(await ui.find({ key: panel.name }), panel.name), `${surface} ${panel.name} cards`).toBe('cards')
        // The row layout does what the cards and the list do.
        await ui.redraw(at(width, 12).props)
        if (panel.name === 'levels') {
          const text = async (m: string) => JSON.stringify(await ui.find({ key: `mode-${m}` }))
          for (const m of MODE_CODES) expect((await text(m)).includes('✓'), `${surface} ${m}`).toBe(m === 'auto')
          await tap(ui, 'mode-lite')
          expect(await modeText($)).toContain('mode "lite"')
          expect(await ui.find({ key: 'mode-auto' })).toBeUndefined()
          await tap(ui, 'mode')
          expect((await text('lite')).includes('✓')).toBe(true)
          expect((await text('auto')).includes('✓')).toBe(false)
          await tap(ui, 'mode-auto')
        } else {
          ran.length = 0
          await tap(ui, 'update')
          expect(ran.filter(a => a[0] === 'bash' || a[0] === 'sh'), 'first press only checks').toEqual([['bash', '/home/u/.local/state/agent-skills/install-claude.sh', '--check']])
          expect(JSON.stringify(await ui.find({ key: 'update' }))).toContain('套用更新')
          expect(layoutOf(await ui.find({ key: 'tools' }), 'tools')).toBe('row')
          await tap(ui, 'details')
        }
        await ui.unmount()
      })

  // Measured on an F8 desktop screenshot (2026-12-20): 14 px of padding on each side of a Button's text, a Chinese
  // character 20 px, and 1.7 columns to a Chinese character. Without the padding the last tool was cut at 30 columns.
  for (const panel of PANELS)
    test(`#115 row layout (${panel.name}, desktop): the buttons fit with their own padding at every width of the row`, async ($, on) => {
      toolMocks(on)
      mock.session(on)
      on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'engine', scope: 'shared' }] }) as never)
      const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'desktop', ...at(120, 12) })
      await tap(ui, panel.open)
      const rg = await rangesOf(ui, panel)
      const px = 20 / 1.7
      const textOf = (n: unknown): string =>
        typeof n === 'string' ? n : Array.isArray(n) ? n.map(textOf).join('') : n && typeof n === 'object' ? textOf((n as N).children) : ''
      for (let w = rg.row[0]; w <= rg.row[1]; w++) {
        await ui.redraw(at(w, 12).props)
        const chips = (await ui.find({ key: `${panel.name}-chips` })) as N
        const texts: string[] = []
        walk(chips, x => x.type === 'Button' && texts.push(textOf(x)))
        expect(texts.length, `${panel.name} ${w}`).toBe(panel.keys.length)
        expect(texts.every(x => x.length > 1), `${panel.name} ${w}: ${JSON.stringify(texts)}`).toBe(true)
        const drawn = texts.reduce((sum, x) => sum + 28 + [...x].reduce((a, ch) => a + (/[\u3000-\u9fff]/.test(ch) ? 20 : px), 0), 0)
        const gaps = (texts.length - 1) * Number(chips.props?.gap ?? 0) * px
        expect(drawn + gaps, `${panel.name} ${w}: ${drawn + gaps} px in ${w * px}`).toBeLessThanOrEqual(w * px)
      }
      // The narrowest band seen on the device still shows the tools in one line.
      if (panel.name === 'tools') expect(rg.row[0]).toBeLessThanOrEqual(30)
      await ui.unmount()
    })

  for (const surface of SURFACES)
    test(`#115 row layout (${surface}): with ultra chosen (the check added) the edges hold; a panel left open across the three layouts keeps its choice`, async ($, on) => {
      mock.clock(on)
      mock.store(on)
      mock.session(on)
      on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'engine', scope: 'shared' }] }) as never)
      const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...at(120, 12) })
      await tap(ui, 'mode')
      await tap(ui, 'mode-ultra')
      await tap(ui, 'mode')
      // The ✓ is on one button whichever is chosen, so the edges are the same with ultra as with auto.
      const rg = await rangesOf(ui, PANELS[0])
      const sweep = [rg.list[1], rg.row[1], rg.cards[0], rg.row[0], rg.list[0], rg.row[0], rg.cards[1]]
      const expected: Layout[] = ['list', 'row', 'cards', 'row', 'list', 'row', 'cards']
      for (const [i, w] of sweep.entries()) {
        const where = `${surface} ${w} ${expected[i]}`
        await ui.redraw(at(w, 12).props)
        expect(layoutOf(await ui.find({ key: 'levels' }), 'levels'), where).toBe(expected[i])
        expect(await ui.find({ key: 'next-page' }), where).toBeUndefined()
        for (const m of MODE_CODES) expect((await shows(ui, `mode-${m}`)).includes('✓'), `${where} ${m}`).toBe(m === 'ultra')
      }
      await tap(ui, 'mode-auto')
      await ui.unmount()
    })
}

test('the skill list names what this task used: a skill counts once its text reached a model, and /clear starts over', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  on('session.end', () => ({ sessionId: 's1' }))
  mock.session(on)
  on('skill.prompt', ($, e) => ({ text: e.text }))
  for (const surface of ['terminal', 'desktop'] as const) {
    for (const bodyColumns of [120, 36]) {
      const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...BAND, props: { ...BAND.props, bodyColumns } })
      if (!(await ui.find({ key: 'category' }))) await tap(ui, 'skills-direct')  // the panel stays open across mounts
      // None seen is no claim: nothing says "used".
      expect(await ui.find({ type: 'Text', text: /^已用：/ })).toBeUndefined()
      expect(await shows(ui, 'skills-direct')).not.toContain('✓')
      // A route suggestion is not a use.
      await $.command.run({ command: 'task-route', args: '{"kind":"ci","risk":"high","size":"single","budget":"normal","writes":false}' } as never)
      expect(await ui.find({ type: 'Text', text: /^已用：/ })).toBeUndefined()

      await $.skill.prompt({ skill: 'agent-skills:evidence-first-debugging', text: 'x' })
      await $.skill.prompt({ skill: 'plugin-authoring', text: 'x' })
      // The same skill, named without the prefix by the plugin it comes from.
      await $.skill.prompt({ skill: 'evidence-first-debugging', pluginName: 'agent-skills', text: 'x' })
      // A person's own skill that shares a catalog id is not this plugin's.
      await $.skill.prompt({ skill: 'review-work', text: 'x' })
      const zh = CATALOG.find(s => s.id === 'evidence-first-debugging')!.zh
      expect(await ui.find({ type: 'Text', text: `已用：${zh}、plugin-authoring、review-work` }), `${surface} ${bodyColumns}`).toBeDefined()
      expect(await shows(ui, 'skills-direct')).toContain('技能 ✓3')
      // The names never set the line's width: a Box of none of its own that grows into what is free, cut at the end.
      type Node = { type?: string; props?: Record<string, unknown>; children?: unknown[] }
      const holder = (n: unknown): Node | undefined => {
        if (!n || typeof n !== 'object') return undefined
        const kids = ((n as Node).children ?? []) as Node[]
        return kids.some(c => c?.type === 'Text' && JSON.stringify(c).includes('已用：')) ? (n as Node) : kids.map(holder).find(Boolean)
      }
      const box = holder(JSON.parse(JSON.stringify(await ui.find({ type: 'Box' }))))
      expect([box?.props?.width, box?.props?.flexGrow, box?.props?.overflow], `${surface} ${bodyColumns}`).toEqual([0, 1, 'hidden'])
      await $.command.run({ command: 'task-skill', args: 'evidence-first-debugging' } as never)
      expect(/"(?:color|dot)":"([^"]+)"/.exec(await shows(ui, 'run-evidence-first-debugging'))?.[1]).toBe('success')
      await $.command.run({ command: 'task-skill', args: 'review-work' } as never)
      expect(await shows(ui, 'run-review-work')).not.toContain('success')

      await $.session.end({ reason: 'clear' } as never)
      expect(await ui.find({ type: 'Text', text: /^已用：/ })).toBeUndefined()
      expect(await shows(ui, 'skills-direct')).not.toContain('✓')
      // /resume goes on in another conversation: its skills were not seen, so none are claimed.
      await $.skill.prompt({ skill: 'agent-skills:review-work', text: 'x' })
      expect(await shows(ui, 'skills-direct')).toContain('技能 ✓1')
      await $.session.end({ reason: 'resume' } as never)
      expect(await shows(ui, 'skills-direct')).not.toContain('✓')
      await ui.unmount()
    }
  }
})
