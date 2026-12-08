// Ported from Ponytail 5.3.2 tests/band.test.tsx (MIT, ../skills/LICENSE-Ponytail); level and webhook cases replaced.
import { describe, expect, mock, test } from 'claude-code/testing'

import { H, M, lines, statusArt, switchArt, trackArt, wide } from '../hooks/band/art'
import { boardHtml, parseCsv, tasksFrom } from '../hooks/band/board'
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
    expect([fmtTokens(950), fmtTokens(1234), fmtTokens(1_240_000), fmtTokens(2000)]).toEqual(['950', '1.2k', '1.2M', '2k'])
  })

  const BASE: Band = {
    model: 'claude-opus-5-5', cost: 31.9, spent: 3.1, turns: 6, turnCosts: [0.42], tokens: { input: 5000, output: 85_000, cacheRead: 1_100_000, cacheWrite: 10_000 },
    busyMs: 1_560_000, name: 'Fix the cart | totals, again', project: 'shop', session: '4c69e3db-57a0', transcript: '', reused: ['to_cents'], created: [], dupes: [],
    removed: [], openCallers: [], tests: { state: 'pass', passed: 14 }, details: false, hidden: false,
  }

  test('a band that starts again mid-session goes on from its row instead of from zero', () => {
    const csv = `${CSV_HEADER}\nother-1,2026-10-14 09:00,shop,Other,1.00,2,3.0,500,50,,0,0,0,not run,full\n4c69e3db-7,2026-10-15 01:10,shop,"Fix the cart, again",46.09,32,55.5,107900000,250000,,0,0,0,stale,full\n`
    const fresh: Band = { ...BASE, name: '', busyMs: 0, tokens: NO_TOKENS }
    const b = resume(fresh, csv, '4c69e3db-7')
    expect(b.name).toBe('Fix the cart, again')
    expect(b.busyMs).toBe(55.5 * 60000)
    expect(totalTokens(b.tokens)).toBe(107_900_000)
    expect(b.tokens.output).toBe(250_000)
    // A band that already counted more keeps its own numbers and name.
    const ahead: Band = { ...BASE, busyMs: 4_000_000, tokens: { input: 0, output: 1, cacheRead: 200_000_000, cacheWrite: 0 } }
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
    expect([elapsed(45_000), elapsed(130_000), elapsed(4_320_000)]).toEqual(['45s', '2m 10s', '1h 12m'])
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
    expect(md).toContain('| 執行時間 | 26m 0s · 平均 4m 20s / 回合 |')
    expect(md).toContain('| Token | 1.2M（輸入 5k、輸出 85k、快取讀取 1.1M、快取寫入 10k） |')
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

  test('shows the reuse share only once there is something to share, and a readable time', () => {
    expect(percent(5, 1)).toBe(83)
    expect(percent(0, 1)).toBeUndefined()
    expect(percent(0, 0)).toBeUndefined()
    expect(duration(45)).toBe('45m')
    expect(duration(210)).toBe('3h 30m')
  })
})

const BAND = {
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 12, bodyColumns: 100, scroll: { offset: 0, bodyRows: 12 }, view: {} },
} as const

test('the band switches between compact and details on terminal and desktop', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...BAND })
    // The desktop draws the switch as art, so its Button carries the word as its label only.
    expect(await ui.find({ key: 'details' })).toMatchObject({ props: { label: '展開' } })
    expect(await ui.find({ key: 'copy' })).toBeUndefined()
    expect(await ui.find({ key: 'board' })).toBeUndefined()
    expect(await ui.find({ key: 'mode-ultra' })).toBeUndefined()

    await ui.press({ key: 'details' })
    expect(await ui.find({ key: 'details' })).toMatchObject({ props: { label: '收合' } })
    for (const key of ['copy', 'board', surface === 'desktop' ? 'cat-除錯' : 'category', 'mode-ultra']) expect(await ui.find({ key })).toBeDefined()
    // No metrics row: the collapsed row and the board have the numbers.
    expect(await ui.find({ type: 'Text', text: /花費/ })).toBeUndefined()

    await ui.press({ key: 'details' })
    expect(await ui.find({ key: 'copy' })).toBeUndefined()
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
    if (surface === 'desktop') expect(await ui.find({ key: 'mode' })).toMatchObject({ props: { label: '精簡：auto' } })
    else expect(await ui.find({ key: 'mode', text: /精簡：auto/ })).toBeDefined()
    expect(await modeText($)).toBeUndefined()
    await ui.press({ key: 'mode' })
    await ui.press({ key: 'mode-lite' })
    expect(await modeText($)).toContain('mode "lite"')
    // The levels read as /task-mode takes them. The one that stands has the dot; on the desktop it is the one in
    // the heavier face, on the keycap, and the status names it.
    if (surface === 'desktop') {
      expect(JSON.stringify(await ui.find({ key: 'mode-lite' }))).toContain('"weight":"semibold"')
      expect(JSON.stringify(await ui.find({ key: 'mode-auto' }))).toContain('"dimColor":true')
      expect(await ui.find({ key: 'mode' })).toMatchObject({ props: { label: '精簡：lite' } })
    } else {
      expect(await ui.find({ key: 'mode-lite', text: /● \s?lite/ })).toBeDefined()
      expect(await ui.find({ key: 'mode-auto', text: /^\s?auto\s?$/ })).toBeDefined()
    }
    await ui.press({ key: 'mode-auto' })
    expect(await modeText($)).toBeUndefined()
    await ui.press({ key: 'mode-auto' })
    await ui.press({ key: 'details' })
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
    await ui.press({ key: 'details' })
    await $.command.run({ command: 'help', args: '' } as never)
    await ui.press({ key: 'copy' })
    expect(copied.at(-1)).not.toContain('cart')
    await $.command.run({ command, args: '' } as never)
    await ui.press({ key: 'copy' })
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
  on('process.run', ($, e) => (e.argv[0] === 'mkdir' ? { deny: 'mkdir: not found' } : ({ value: { exitCode: 1, stdout: '', stderr: '' } } as never)))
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
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '' } }) as never)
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
  expect(written[0]?.endsWith('C:/Users/u/.config/ponytail/band/shop.csv')).toBe(true)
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

    await ui.press({ key: 'details' })
    expect(await ui.find({ key: 'copy' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /other band/ })).toBeDefined()
    // back to compact for the next surface
    await ui.press({ key: 'details' })
    await ui.unmount()
  }
})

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
  // Without a stored choice the compact row shows the two skills the band always had.
  expect(await ui.find({ key: 'fav-ponytail-review', text: /審查/ })).toBeDefined()
  expect(await ui.find({ key: 'fav-ponytail-audit', text: /稽核/ })).toBeDefined()
  await ui.press({ key: 'fav-ponytail-review' })
  expect(draft).toBe('/agent-skills:ponytail-review ')
  // A task typed first stays, behind the command; another skill replaces the command, not the task.
  draft = 'the cart totals'
  await ui.press({ key: 'fav-ponytail-review' })
  expect(draft).toBe('/agent-skills:ponytail-review the cart totals')
  await ui.press({ key: 'fav-ponytail-audit' })
  expect(draft).toBe('/agent-skills:ponytail-audit the cart totals')
  // No box to fill (a dialog, a headless run): the person is told the command.
  box = false
  await ui.press({ key: 'fav-ponytail-audit' })
  expect(toasts.at(-1)).toContain('/agent-skills:ponytail-audit')
  expect(draft).toBe('/agent-skills:ponytail-audit the cart totals')
  expect(sent).toEqual([])
  await ui.unmount()
})

test('details browse skills by category; a star puts a skill on the compact row', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  const sent: string[] = []
  on('command.run', ($, e) => {
    sent.push(e.command)
    return { text: '' }
  })
  const filled: string[] = []
  on('prompt.fill', ($, e) => {
    filled.push(e.text)
    return { isFilled: true } as never
  })
  on('ui.toast', () => ({ value: undefined }))
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...BAND })
    await ui.press({ key: 'details' })
    if (surface === 'desktop') {
      // The categories are one bar with their own label; the open one is in the heavier face, on the keycap.
      expect(await ui.find({ type: 'Text', text: /^分類$/ })).toBeDefined()
      expect(await ui.find({ key: 'category' })).toMatchObject({ type: 'Box' })
      await ui.press({ key: 'cat-除錯' })
      expect(JSON.stringify(await ui.find({ key: 'cat-除錯' }))).toContain('"weight":"semibold"')
    } else {
      // One picker for the categories, so they never read as skills.
      expect(await ui.find({ key: 'category' })).toMatchObject({ type: 'Select', props: { label: '分類' } })
      expect(await ui.find({ key: 'cat-除錯' })).toBeUndefined()
      await ui.select({ key: 'category', value: '除錯' })
      expect(await ui.find({ key: 'category' })).toMatchObject({ props: { value: '除錯' } })
    }
    expect(await ui.find({ key: 'run-evidence-first-debugging', text: /先取證再除錯/ })).toBeDefined()
    expect(await ui.find({ key: 'run-design-and-plan' })).toBeUndefined()
    await ui.press({ key: 'run-variant-analysis' })
    await ui.press({ key: 'star-evidence-first-debugging' })
    await ui.press({ key: 'details' })
    expect(await ui.find({ key: 'fav-evidence-first-debugging' })).toBeDefined()
    // Unstar again so the next surface starts from the default.
    await ui.press({ key: 'details' })
    await ui.press({ key: 'star-evidence-first-debugging' })
    await ui.press({ key: 'details' })
    expect(await ui.find({ key: 'fav-evidence-first-debugging' })).toBeUndefined()
    await ui.unmount()
  }
  expect(filled).toEqual(['/agent-skills:variant-analysis ', '/agent-skills:variant-analysis '])
  expect(sent).toEqual([])
})

test('the ponytail level skill is not a button: the level buttons set it', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  await ui.press({ key: 'details' })
  await ui.select({ key: 'category', value: '精簡模式' })
  expect(await ui.find({ key: 'run-ponytail' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /不能直接執行/ })).toBeDefined()
  expect(await ui.find({ key: 'run-ponytail-debt' })).toBeDefined()
  await ui.unmount()
})

test('stored favorites: unknown ids are skipped and at most six show, at any width', async ($, on) => {
  mock.clock(on)
  const stored: Record<string, unknown> = {
    favorites: ['gone-skill', 'ponytail-review', 'ponytail', 'review-work', 'no-guess-search', 'ponytail-debt', 'execute-plan', 'design-and-plan', 'safe-migration'],
  }
  on('store.get', ($, e) => ({ value: stored[(e as { key: string }).key] }) as never)
  on('store.set', () => ({ value: undefined }) as never)
  on('session.repo', () => ({ value: { root: '/repo/shop' } }) as never)
  on('session.id', () => ({ value: 's1' }))
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '' } }) as never)
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/repo/shop', surface: null } as never)
  // The row wraps by itself, so a narrow band shows the same six: nothing folds into +N.
  for (const cols of [40, 130]) {
    const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND, props: { ...BAND.props, bodyColumns: cols } })
    for (const id of ['ponytail-review', 'review-work', 'no-guess-search', 'ponytail-debt', 'execute-plan', 'design-and-plan'])
      expect(await ui.find({ key: `fav-${id}` })).toBeDefined()
    for (const key of ['fav-gone-skill', 'fav-ponytail', 'fav-safe-migration', 'more']) expect(await ui.find({ key })).toBeUndefined()
    await ui.unmount()
  }
})

test('the collapsed band is one row that wraps by itself, its buttons ending at the right edge with 展開 last', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  type Node = { props: Record<string, unknown>; children: { props: { key?: string } }[] }
  for (const surface of ['terminal', 'desktop'] as const) {
    for (const width of [40, 200]) {
      const ui = await $.ui.mount({ plugin: 'agent-skills', surface, ...BAND, props: { ...BAND.props, bodyColumns: width } })
      const status = (await ui.find({ key: 'status' })) as Node
      const buttons = (await ui.find({ key: 'buttons' })) as Node
      // The same tree at every width: the surface wraps it, no line is cut here.
      expect(status.props).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap' })
      expect((await ui.find({ key: 'buttons-end' })) as Node).toMatchObject({ props: { flexWrap: 'wrap', justifyContent: 'flex-end', flexGrow: 1 } })
      if (surface === 'desktop') {
        // The status is one drawing with the level's Button over its keycap; the favorites are one bar, then the switch.
        expect(status.children[0]?.props.key).toBe('status-art')
        expect(((await ui.find({ key: 'buttons-end' })) as Node).children.map(c => c.props.key)).toEqual(['buttons', 'switch'])
        for (const key of ['mode', 'fav-ponytail-review', 'fav-ponytail-audit', 'details']) expect(await ui.find({ key })).toBeDefined()
      } else {
        expect(status.children[0]?.props.key).toBe('mode')
        expect(buttons.props).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap' })
        expect(((await ui.find({ key: 'buttons-end' })) as Node).children.map(c => c.props.key)).toEqual(['buttons'])
        expect(buttons.children.map(c => c.props.key)).toEqual(['fav-ponytail-review', 'fav-ponytail-audit', 'details'])
      }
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
  await ui.press({ key: 'details' })
  expect(await ui.find({ key: 'task' })).toBeUndefined()
  await ui.press({ key: 'copy' })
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
  let code = 0
  on('process.run', ($, e) => ({ value: { exitCode: e.argv[0] === 'xdg-open' ? code : 0, stdout: 'Linux', stderr: '' } }) as never)
  const toasts: string[] = []
  on('ui.toast', ($, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  await ui.press({ key: 'details' })
  await ui.press({ key: 'board' })
  code = 1
  await ui.press({ key: 'board' })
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
  expect(await ui.find({ type: 'Text', text: /變更後未測試/ })).toBeDefined()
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
    reused: [], created: [], dupes: [], removed: [], openCallers: [], tests: { state: 'none' }, details: false, hidden: false }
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
    return { value: { exitCode: 0, stdout: check ? 'installed: aaaaaaaaaaaa\navailable: bbbbbbbbbbbb (main)\nchanged skills:\n  skills/review-work' : 'installed', stderr: '' } } as never
  })
  const toasts: string[] = []
  on('ui.toast', ($, e) => {
    toasts.push((e as { text: string }).text ?? JSON.stringify(e))
    return { value: undefined }
  })
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  await ui.press({ key: 'details' })
  await ui.press({ key: 'update' })
  expect(toasts.at(-1)).toContain('找不到安裝腳本')
  expect(ran.filter(a => a[0] === 'bash')).toEqual([])
  hasScript = true
  await ui.press({ key: 'update' })
  expect(ran.filter(a => a[0] === 'bash').at(-1)).toEqual(['bash', '/home/u/.local/state/agent-skills/install-claude.sh', '--check'])
  expect(toasts.at(-1)).toContain('skills/review-work')
  expect(await ui.find({ key: 'update', text: /套用更新/ })).toBeDefined()
  await ui.press({ key: 'update' })
  // The install runs detached, so it outlives the band when the host unloads the plugin being replaced.
  const detached = ran.at(-1) ?? []
  expect(detached.slice(0, 2)).toEqual(['sh', '-c'])
  expect(detached[2]).toContain('setsid -f bash')
  expect(detached.slice(3)).toEqual(['/home/u/.local/state/agent-skills/install-claude.sh', '/home/u/.local/state/agent-skills/last-update.log'])
  expect(ran.filter(a => a[0] === 'bash' && !a.includes('--check'))).toEqual([])
  expect(toasts.at(-1)).toContain('開新的工作階段')
  expect(await ui.find({ key: 'update', text: /更新技能/ })).toBeDefined()
  await ui.unmount()
})

test('a portrait-narrow band keeps collapse, update and every level on screen', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  for (const width of [36, 50, 160]) {
    const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'desktop', ...BAND, props: { ...BAND.props, bodyColumns: width } })
    await ui.press({ key: 'details' })
    for (const key of ['details', 'board', 'update', 'copy', 'mode-auto', 'mode-ultra']) expect(await ui.find({ key })).toBeDefined()
    await ui.press({ key: 'details' })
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
  await ui.press({ key: 'details' })
  void ui.press({ key: 'update' })
  await new Promise(r => setTimeout(r, 50))
  expect(await ui.find({ key: 'update', text: /更新中/ })).toBeDefined()
  now += 11 * 60 * 1000
  await ui.press({ key: 'details' })
  await ui.press({ key: 'details' })
  expect(await ui.find({ key: 'update', text: /更新技能/ })).toBeDefined()
  await ui.unmount()
})

test('status lights: the work light turns yellow while Claude works; stars are yellow', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  const dot = async (ui: { find: (q: object) => Promise<unknown> }) => {
    const n = (await ui.find({ type: 'Text', text: /● 0s/ })) as { children: { props: { color?: string } }[] }
    return n.children[0]!.props.color
  }
  for (const [working, color] of [[false, 'inactive'], [true, 'warning']] as const) {
    const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND, props: { ...BAND.props, isWorking: working } })
    expect(await dot(ui)).toBe(color)
    await ui.unmount()
  }
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  await ui.press({ key: 'details' })
  await ui.select({ key: 'category', value: '精簡模式' })
  const star = (await ui.find({ key: 'star-ponytail-review' })) as { children: { props: { color?: string }; children: string[] }[] }
  expect(star.children[0]).toMatchObject({ props: { color: 'warning' }, children: ['★'] })
  await ui.unmount()
  // The desktop draws the board's glowing lights, one per state.
  expect(lightSvg('success')).toContain('#6abf69')
  expect(lightSvg('warning')).toContain('filter="url(#g)"')
})

test('off the desktop, buttons are plain text; the one that opens or folds the band is the only primary button', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  type Node = { type: string; props?: Record<string, unknown>; children: (Node | string)[] }
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  const primaries = async () => (JSON.stringify(await ui.find({ type: 'Box' })).match(/"variant":"primary"/g) ?? []).length
  expect(await ui.find({ key: 'details' })).toMatchObject({ props: { variant: 'primary', label: '展開' } })
  expect(await ui.find({ key: 'fav-ponytail-review' })).toMatchObject({ props: { plain: true } })
  expect(await primaries()).toBe(1)
  await ui.press({ key: 'details' })
  expect(await ui.find({ key: 'details' })).toMatchObject({ props: { variant: 'primary', label: '收合' } })
  for (const key of ['run-design-and-plan', 'mode-auto', 'mode-ultra', 'copy', 'board']) expect(await ui.find({ key })).toMatchObject({ props: { plain: true } })
  expect(await primaries()).toBe(1)
  const tree = JSON.stringify(await ui.find({ type: 'Box' }))
  expect(tree).not.toContain('borderStyle')
  expect(tree).not.toContain('backgroundColor')
  for (const key of ['levels', 'actions']) expect(((await ui.find({ key })) as Node).props?.columnGap).toBe(2)
  // Star and name take the longest name's width, so the hints start in one column.
  const widths = new Set<unknown>()
  for (const id of ['agent-router', 'design-and-plan', 'execute-plan']) widths.add((((await ui.find({ key: `skill-${id}` })) as Node).children[0] as Node).props?.width)
  expect([...widths]).toEqual([14])
  // The line above the list says what a press does.
  expect(await ui.find({ type: 'Text', text: /按名稱把指令填入輸入框/ })).toBeDefined()
  await ui.unmount()
})

test('on the desktop every button is a plain one over a drawing, and the status draws its beam only while Claude works', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  type Node = { type: string; props?: Record<string, unknown>; children?: (Node | string)[] }
  const all = (node: Node | string, type: string, out: Node[] = []): Node[] => {
    if (typeof node === 'string') return out
    if (node.type === type) out.push(node)
    for (const c of node.children ?? []) all(c, type, out)
    return out
  }
  for (const working of [false, true]) {
    const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'desktop', ...BAND, props: { ...BAND.props, isWorking: working } })
    if (!(await ui.find({ key: 'copy' }))) await ui.press({ key: 'details' })
    const tree = (await ui.find({ key: 'head' })) as Node
    // No filled button, no frame, no fill: the art is the only chrome.
    const whole = JSON.stringify(await ui.find({ type: 'Box' }))
    for (const word of ['"variant"', 'borderStyle', 'backgroundColor']) expect(whole).not.toContain(word)
    for (const key of ['mode', 'details', 'fav-ponytail-review', 'cat-規劃', 'run-design-and-plan', 'mode-auto', 'mode-ultra', 'copy', 'update', 'board'])
      expect(await ui.find({ key })).toMatchObject({ type: 'Button', props: { plain: true } })
    // A Button over a drawing: its cell's share of the width is the item's share of the drawing.
    const bar = (await ui.find({ key: 'levels' })) as Node
    expect(bar.props).toMatchObject({ position: 'relative' })
    const [art, layer] = bar.children as [Node, Node]
    expect(art).toMatchObject({ type: 'Svg', props: { width: 5 * 56, height: 30 } })
    expect(layer.props).toMatchObject({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 })
    expect((layer.children as Node[]).map(c => c.props?.flexGrow)).toEqual([56, 56, 56, 56, 56])
    // The status: one drawing as tall as a control and its bloom, moving only while Claude works.
    const status = all(tree, 'Svg')[0]
    expect(status?.props).toMatchObject({ height: H + 2 * M })
    expect(String(status?.props?.source).includes('<animate ')).toBe(working)
    expect(String(status?.props?.source)).toContain('>auto</text>')
    // Each skill's name sits on a bar of one width, so the hints start in one column.
    const names = new Set<unknown>()
    for (const id of ['agent-router', 'design-and-plan', 'execute-plan']) names.add(all((await ui.find({ key: `name-${id}` })) as Node, 'Svg')[0]?.props?.width)
    expect([...names]).toEqual([wide('自動選技能')])
    await ui.press({ key: 'details' })
    await ui.unmount()
  }
})

test('details on the desktop: skill cells that wrap, then the levels and the tools ending at the right edge', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  type Node = { props: Record<string, unknown>; children: { props: { key?: string; width?: number } }[] }
  const keys = (n: Node) => n.children.map(c => c.props.key)
  for (const width of [40, 200]) {
    const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'desktop', ...BAND, props: { ...BAND.props, bodyColumns: width } })
    if (!(await ui.find({ key: 'copy' }))) await ui.press({ key: 'details' })
    // The same tree at every width: the surface wraps each row.
    const list = (await ui.find({ key: 'skill-list' })) as Node
    expect(list.props).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap' })
    // A wide band fits three skill cells on a line, a narrow one a single cell.
    expect(list.children[0]?.props.width).toBe(width === 200 ? 64 : 38)
    const bottom = (await ui.find({ key: 'bottom' })) as Node
    expect(bottom.props).toMatchObject({ flexWrap: 'wrap' })
    expect(keys(bottom)).toEqual(['levels-row', 'actions-end'])
    // A drawing does not wrap by itself: a narrow band gets the levels and the categories on more bars.
    expect(await ui.find({ key: 'levels-1' }))[width === 200 ? 'toBeUndefined' : 'toBeDefined']()
    expect(await ui.find({ key: 'category-1' }))[width === 200 ? 'toBeUndefined' : 'toBeDefined']()
    for (const m of ['auto', 'off', 'lite', 'full', 'ultra']) expect(await ui.find({ key: `mode-${m}` })).toBeDefined()
    expect((await ui.find({ key: 'actions-end' })) as Node).toMatchObject({ props: { justifyContent: 'flex-end', flexGrow: 1 } })
    // The switch that folds the band is in the head row, where it was when the band was folded.
    expect(keys((await ui.find({ key: 'switch' })) as Node)).toContain('switch-art')
    await ui.unmount()
  }
})

describe('art', () => {
  test('the status is as wide as its words, and its cells put the Button on the keycap', () => {
    const short = statusArt('auto', '$0.00', '3s', false)
    const long = statusArt('ultra', '$1234.56', '2h 05m', false)
    expect(long.width).toBeGreaterThan(short.width)
    for (const art of [short, long]) {
      expect(art.cells.reduce((a, b) => a + b, 0)).toBe(art.width)
      expect(art.source).toContain(`width="${art.width}" height="${H + 2 * M}"`)
    }
    // Idle: no beam, no bloom, a gray light. Working: the beam's pieces go around, white at the head.
    expect(short.source).not.toContain('<animate')
    expect(short.source).toContain('#71717a')
    const working = statusArt('auto', '$0.00', '3s', true).source
    expect((working.match(/<animate attributeName="stroke-dashoffset"/g) ?? []).length).toBe(16)
    expect(working).toContain('stroke="rgb(255,255,255)"')
    expect(working).toContain('<animateMotion')
    expect(working).toContain('prefers-reduced-motion')
    // A level is text in the drawing: one that is markup stays text.
    expect(statusArt('<b>', '$0.00', '3s', false).source).not.toContain('<b>')
  })

  test('a bar is as wide as its items, with a keycap under the picked one only', () => {
    expect(trackArt([50, 70], -1)).not.toContain('class="cap"')
    const picked = trackArt([50, 70], 1)
    expect(picked).toContain('width="120"')
    expect(picked).toContain('<rect class="cap" x="54.5"')
    expect(switchArt(true)).toContain('url(#dotglow)')
    expect(switchArt(false)).not.toContain('url(#dotglow)')
  })

  test('labels are measured by their characters and packed into lines that fit', () => {
    expect(wide('除錯')).toBe(2 * 14 + 26)
    expect(wide('auto')).toBe(Math.round(4 * 7.6) + 26)
    expect(lines([40, 40, 40], x => x, 100)).toEqual([[40, 40], [40]])
    // One wider than the limit still gets a line.
    expect(lines([200, 40], x => x, 100)).toEqual([[200], [40]])
    expect(lines([], x => x, 100)).toEqual([])
  })
})
