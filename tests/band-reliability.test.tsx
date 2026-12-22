// Host-level regressions for #89 (warnings, tests, ledger) and #91 (update pin, level notice, draft).
// Run with `claude plugin test .`; CI does not (it needs the Claude Code CLI), the pure parts are in band-core.test.mjs.
import { expect, mock, test } from 'claude-code/testing'

import { CSV_HEADER } from '../hooks/band/metrics'
import { FAMILIES, LEVEL_UNSYNCED, changeLevel, sameProject } from '../hooks/band/register'

const BAND = {
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 12, bodyColumns: 120, scroll: { offset: 0, bodyRows: 12 }, view: {} },
} as const

type Ui = { find: (q: object) => Promise<unknown>; press: (q: object) => Promise<unknown>; select: (q: object) => Promise<unknown>; unmount: () => Promise<unknown> }
const tap = async (ui: Ui, key: string) => {
  for (let i = 0; i < 6 && !(await ui.find({ key })) && (await ui.find({ key: 'next-page' })); i++) await ui.press({ key: 'next-page' })
  return ui.press({ key })
}
const text = (re: RegExp) => ({ type: 'Text', text: re })

// A session in /repo/shop whose definitions already include format_price in lib/price.py.
const shop = (on: Parameters<Parameters<typeof test>[1]>[1], extra: { grep?: string; files?: Record<string, string>; written?: Record<string, string>; usage?: { value: object }; turns?: { value: number }; session?: { value: string } } = {}) => {
  const clock = mock.clock(on)
  mock.store(on)
  on('env.get', ($, e) => ({ value: e.name === 'HOME' ? '/home/u' : undefined }))
  on('session.repo', () => ({ value: { root: '/repo/shop' } }) as never)
  on('session.id', () => ({ value: extra.session?.value ?? 's1' }))
  on('session.turns', () => ({ value: extra.turns?.value ?? 1 }))
  on('session.usage', () => ({ value: extra.usage?.value ?? { startedAt: 0, cost: { usd: 0.5 } } }) as never)
  on('process.run', ($, e) => {
    const a = e.argv
    if (a[0] === 'git' && a.includes('-nE')) return { value: { exitCode: 0, stdout: extra.grep ?? 'lib/price.py:1:def format_price(x):', stderr: '' } } as never
    return { value: { exitCode: a[0] === 'node' ? 0 : 1, stdout: a[0] === 'node' ? 'missing' : '', stderr: '' } } as never
  })
  on('fs.read', async ($, e) => {
    return extra.files && e.path in extra.files ? ({ value: extra.files[e.path] } as never) : ({ deny: 'missing' } as never)
  })
  on('fs.list', () => ({ value: [] }))
  on('fs.write', ($, e) => {
    if (extra.written) extra.written[e.path] = (e as { content?: string }).content ?? (e as { text?: string }).text ?? ''
    return { value: undefined }
  })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('turn.complete', () => ({ text: '' }))
  return clock
}

test('a failed run with a passing count is a failure, and a quoted command is not a run', async ($, on) => {
  shop(on)
  let out = '1 failed, 8 passed'
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: out, stderr: '', interrupted: false }, text: out }) as never)
  await $.session.start({ cwd: '/repo/shop', surface: null } as never)
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  await $.tool.call({ tool: 'Bash', command: 'pytest | tee result.log' } as never)
  expect(await ui.find(text(/測試失敗 1 個/))).toBeDefined()
  // Words in an echo are not a run: neither a pass nor an unknown replaces the failure.
  out = '8 passed'
  await $.tool.call({ tool: 'Bash', command: 'echo "npm test"' } as never)
  expect(await ui.find(text(/測試失敗 1 個/))).toBeDefined()
  // A run that prints nothing countable is unknown, never a pass.
  out = 'done'
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  expect(await ui.find(text(/測試結果未確認/))).toBeDefined()
  expect(await ui.find(text(/測試失敗/))).toBeUndefined()
  await ui.unmount()
})

// A likely duplicate is for the model: it reads a short note after the edit's own result, once; the band shows nothing.
type Ran = { context?: readonly string[] }
const GREP = ['lib/price.py:1:def format_price(x):', 'src/main.rs:37:fn run() {', 'src/lib.rs:5:fn compute_total(x: i32) {'].join('\n')
const dupSession = async ($: Parameters<Parameters<typeof test>[1]>[0], on: Parameters<Parameters<typeof test>[1]>[1]) => {
  shop(on, { grep: GREP })
  on('tool.call', { tool: 'Edit' }, () => ({ result: {}, text: 'ok' }) as never)
  on('tool.call', { tool: 'Write' }, () => ({ result: {}, text: 'ok' }) as never)
  await $.session.start({ cwd: '/repo/shop', surface: null } as never)
  const edit = (file: string, new_string: string, old_string = '') =>
    $.tool.call({ tool: 'Edit', file_path: file, old_string, new_string, replace_all: false } as never) as Promise<Ran>
  return edit
}

test('a likely duplicate reaches the model once, after that edit, with both places; the band shows no warning', async ($, on) => {
  const edit = await dupSession($, on)
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  const first = await edit('/repo/shop/cart.py', 'def formatPrice(x):\n    return x')
  expect(first.context).toHaveLength(1)
  const note = first.context![0]!
  console.log(`NOTE (${note.length} chars):\n${note}`)
  for (const part of ['not from the user', 'formatPrice (cart.py)', 'format_price (lib/price.py:1)', 'Reuse the existing']) expect(note).toContain(part)
  // The next edit, and the same function edited again, carry nothing more.
  expect((await edit('/repo/shop/cart.py', 'x = 1')).context).toBeUndefined()
  expect(await ui.find(text(/重複/))).toBeUndefined()
  expect(await ui.find({ key: 'alerts' })).toBeUndefined()
  await ui.unmount()
})

test('no note: another language, outside the project, a short or common name, a plain edit, a removal', async ($, on) => {
  const edit = await dupSession($, on)
  // The reported case: a throwaway script outside the project, `run` and `med`, against a Rust `run`.
  expect((await edit('/home/u/docs/analysis.py', 'def run():\n    pass\n\ndef med(xs):\n    return xs')).context).toBeUndefined()
  // Inside the project, still a common name and a short one.
  expect((await edit('/repo/shop/tool.py', 'def run():\n    pass\n\ndef med(xs):\n    return xs')).context).toBeUndefined()
  // Same name in another language: a Rust compute_total, a Python compute_total.
  expect((await edit('/repo/shop/totals.py', 'def compute_total(x):\n    return x')).context).toBeUndefined()
  // Outside the project, a specific name of the same language.
  expect((await edit('/home/u/docs/other.py', 'def formatPrice(x):\n    return x')).context).toBeUndefined()
  // A plain edit says nothing, byte for byte what the tool answered.
  expect(await edit('/repo/shop/cart.py', 'def to_cents(x):\n    return x')).toEqual({ result: {}, text: 'ok' })
  // The function removed again in the edit that would have flagged it: nothing to say.
  expect((await edit('/repo/shop/cart.py', '', 'def formatPrice(x):')).context).toBeUndefined()
  // Same family under another extension still counts (.ts against .tsx is one family; .py against .rs is not).
  expect(sameProject('/repo/shop/a.py', '/repo/shop/b.py', '/repo/shop')).toBe(true)
  expect(sameProject('/repo/shop/a.py', '/repo/other/b.py', '/repo/shop')).toBe(false)
  expect(sameProject('/home/u/docs/a.py', '/home/u/docs/b.py', '', '/home/u')).toBe(true)
  expect(sameProject('/home/u/a.py', '/home/u/b.py', '', '/home/u')).toBe(false)
  expect(sameProject('/a.py', '/b.py', '')).toBe(false)
  expect(FAMILIES.tsx).toBe(FAMILIES.js)
  expect(FAMILIES.py).not.toBe(FAMILIES.rs)
})

test('more than five new duplicates in one edit are cut with a count', async ($, on) => {
  const names = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf']
  shop(on, { grep: names.map((n, i) => `lib/p.py:${i + 1}:def price_${n}(x):`).join('\n') })
  on('tool.call', { tool: 'Edit' }, () => ({ result: {}, text: 'ok' }) as never)
  await $.session.start({ cwd: '/repo/shop', surface: null } as never)
  const ran = (await $.tool.call({ tool: 'Edit', file_path: '/repo/shop/cart.py', old_string: '', new_string: names.map(n => `def price${n}(x):\n    return x`).join('\n'), replace_all: false } as never)) as Ran
  const note = ran.context![0]!
  expect(note.split('\n').filter(l => l.startsWith('- '))).toHaveLength(6)
  expect(note).toContain('- and 2 more')
  expect(note).toContain('priceecho')
  expect(note).not.toContain('pricegolf')
})

test('an unknown cost stays unknown in the ledger, a real zero stays zero', async ($, on) => {
  const written: Record<string, string> = {}
  const usage = { value: { startedAt: 0 } as object }
  shop(on, { written, usage })
  await $.session.start({ cwd: '/repo/shop', surface: null } as never)
  await $.turn.complete({ answer: '', durationMs: 1000 } as never)
  const csv = (Object.entries(written).find(([p]) => p.endsWith('.lock/next')) ?? [])[1] ?? ''
  expect(csv.split('\n')[1]?.split(',')[4]).toBe('')
  usage.value = { startedAt: 0, cost: { usd: 0 } }
  await $.turn.complete({ answer: '', durationMs: 1000 } as never)
  const zero = (Object.entries(written).find(([p]) => p.endsWith('.lock/next')) ?? [])[1] ?? ''
  expect(zero.split('\n')[1]?.split(',')[4]).toBe('0.00')
})

// A main turn that runs for hours books its cost as it goes (subagent turn ends, tool calls), at most once a minute,
// so a turn cut off keeps what it spent; only the main turn's end counts a turn and the last turn's cost.
test('a long turn writes its cost so far once a minute; turns and the last turn wait for the main turn', async ($, on) => {
  const written: Record<string, string> = {}
  const usage = { value: { startedAt: 0, cost: { usd: 0.5 } } as object }
  const turns = { value: 0 }
  const clock = shop(on, { written, usage, turns })
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: '', stderr: '', interrupted: false }, text: '' }) as never)
  const copied: string[] = []
  on('ui.copy', ($, e) => (copied.push(e.text), { value: { isCopied: true as const } }))
  on('ui.toast', () => ({ value: undefined }))
  const row = () => {
    const [head, line] = ((Object.entries(written).find(([p]) => p.endsWith('shop.csv.lock/next')) ?? [])[1] ?? '').split('\n')
    const cols = (head ?? '').split(',')
    const cells = (line ?? '').split(',')
    return { cost: cells[cols.indexOf('cost_usd')], turns: cells[cols.indexOf('turns')] }
  }
  const sub = (out: number) => $.turn.complete({ answer: '', durationMs: 1000, agentId: 'a1', usage: { input_tokens: 10, output_tokens: out, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } as never)
  await $.session.start({ cwd: '/repo/shop', surface: null } as never)
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })

  // Mid-turn, a subagent ends: the row and the shown cost are current, no turn is counted.
  usage.value = { startedAt: 0, cost: { usd: 2 } }
  await sub(5)
  expect(row()).toEqual({ cost: '2.00', turns: '0' })
  expect(await ui.find(text(/\$2\.00/))).toBeDefined()

  // Within the minute neither a subagent nor a tool call writes again.
  usage.value = { startedAt: 0, cost: { usd: 3 } }
  await clock.advance(30_000)
  await sub(5)
  await $.tool.call({ tool: 'Bash', command: 'ls' } as never)
  expect(row().cost).toBe('2.00')

  // A minute on, a tool call of the main loop writes it.
  await clock.advance(31_000)
  await $.tool.call({ tool: 'Bash', command: 'ls' } as never)
  expect(row()).toEqual({ cost: '3.00', turns: '0' })

  // The main turn's end always writes, however soon, and counts the turn from the baseline as before.
  usage.value = { startedAt: 0, cost: { usd: 4 } }
  turns.value = 1
  await $.turn.complete({ answer: '', durationMs: 1000 } as never)
  expect(row()).toEqual({ cost: '4.00', turns: '1' })
  // The turn's end starts the minute over: a tool call right after it writes nothing.
  usage.value = { startedAt: 0, cost: { usd: 5 } }
  await clock.advance(1_000)
  await $.tool.call({ tool: 'Bash', command: 'ls' } as never)
  expect(row().cost).toBe('4.00')
  await tap(ui, 'details')
  await tap(ui, 'copy')
  expect(copied.at(-1)).toContain('上一回合 $3.50')
  await ui.unmount()
})

// The band starts empty when the session's process does (a restart, an update) or when /resume moves to another session.
const ROW = (key: string, turns: number) => `${key},2026-12-22 00:15,shop,Fix the cart,15.36,${turns},25.6,1000,50,,0,0,0,not run,,claude-opus-5-5`
test('a write mid-turn keeps the turns and the model the ledger has, after a restart and after /resume', async ($, on) => {
  const written: Record<string, string> = {}
  const files = { '/home/u/.config/ponytail/band/shop.csv': [CSV_HEADER, ROW('s1-0', 12), ROW('s2-0', 3), ''].join('\n') }
  const session = { value: 's1' }
  const clock = shop(on, { written, files, usage: { value: { startedAt: 0, cost: { usd: 15.45 } } }, session })
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: '', stderr: '', interrupted: false }, text: '' }) as never)
  on('command.run', ($, e) => {
    session.value = e.command === 'resume' ? 's2' : 's3'
    return { text: '' }
  })
  const row = () => {
    const [head, line] = ((Object.entries(written).find(([p]) => p.endsWith('shop.csv.lock/next')) ?? [])[1] ?? '').split('\n')
    const cells = (line ?? '').split(',')
    return Object.fromEntries((head ?? '').split(',').map((c, i) => [c, cells[i]]))
  }
  const work = async () => {
    await clock.advance(61_000)
    await $.tool.call({ tool: 'Bash', command: 'ls' } as never)
    const { key, cost_usd, turns, model } = row()
    return { key, cost_usd, turns, model }
  }
  await $.session.start({ cwd: '/repo/shop', surface: null } as never)
  expect(await work()).toEqual({ key: 's1-0', cost_usd: '15.45', turns: '12', model: 'claude-opus-5-5' })
  await $.command.run({ command: 'resume', args: '' } as never)
  expect(await work()).toEqual({ key: 's2-0', cost_usd: '15.45', turns: '3', model: 'claude-opus-5-5' })
  // A session with no row yet takes none of the last one's.
  await $.command.run({ command: 'other', args: '' } as never)
  expect(await work()).toEqual({ key: 's3-0', cost_usd: '15.45', turns: '0', model: '' })
})

test('while upstream Ponytail is enabled a long turn writes no row either', async ($, on) => {
  const written: Record<string, string> = {}
  const clock = shop(on, { written })
  on('state.get', { plugin: 'engine', key: 'plugins' }, () => ({ value: [{ name: 'ponytail', scope: 'user', state: 'enabled' }] }) as never)
  on('tool.call', { tool: 'Bash' }, () => ({ result: { stdout: '', stderr: '', interrupted: false }, text: '' }) as never)
  await $.session.start({ cwd: '/repo/shop', surface: null } as never)
  await $.turn.complete({ answer: '', durationMs: 1000, agentId: 'a1' } as never)
  await clock.advance(61_000)
  await $.tool.call({ tool: 'Bash', command: 'ls' } as never)
  expect(Object.keys(written).filter(p => p.includes('ponytail/band'))).toEqual([])
})

// The level set while the notice to the model cannot be sent: not claimed as synced, rolled back, retried by the same choice.
// A host test cannot make session.append fail (a deny or a throw from the test's hook is skipped), so the rollback is
// driven through changeLevel, which the button, /task-mode and auto all call; a real offline host is NOT_RUN.
test('a level the model was not told of is rolled back, said so, and choosing it again retries', async () => {
  let level = 'full'
  let up = false
  const write = async (change: (prev: string) => string) => { level = change(level) }
  const sent: string[] = []
  const notify = async (t: string) => { if (!up) throw new Error('offline'); sent.push(t) }
  await expect(changeLevel('', write, notify)).rejects.toThrow('offline')
  expect(level).toBe('full')
  await expect(changeLevel('ultra', write, notify)).rejects.toThrow('offline')
  expect(level).toBe('full')
  up = true
  await changeLevel('ultra', write, notify)
  expect(level).toBe('ultra')
  await changeLevel('', write, notify)
  expect(level).toBe('')
  expect(sent).toHaveLength(2)
  // Undoing the choice fails as well: the level stays, and choosing it again still sends the notice.
  let stuck = ''
  let calls = 0
  const flaky = async (change: (prev: string) => string) => { if (++calls === 2) throw new Error('write failed'); stuck = change(stuck) }
  await expect(changeLevel('x', flaky, async () => { throw new Error('offline') })).rejects.toThrow('offline')
  expect(stuck).toBe('x')
  let again = 0
  await changeLevel('x', async c => { stuck = c(stuck) }, async () => { again++ })
  expect(again).toBe(1)
  expect(LEVEL_UNSYNCED).toContain('尚未同步')
  expect(LEVEL_UNSYNCED).toContain('再選')
})

test('a skill button keeps a multi-line draft, swaps the command prefix once, and an unreadable draft names the command to type', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  let draft = 'fix the cart\n  - totals\n\nthen tax'
  let readable = true
  const fills: string[] = []
  const sent: string[] = []
  on('prompt.read', () => (readable ? ({ value: { text: draft, cursor: draft.length } } as never) : ({ deny: 'offline' } as never)))
  on('prompt.fill', ($, e) => (fills.push(e.text), (draft = e.text), { isFilled: true } as never))
  on('prompt.submit', ($, e) => (sent.push(e.text), { value: undefined } as never))
  const toasts: string[] = []
  on('ui.toast', ($, e) => (toasts.push(e.text), { value: undefined }))
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  const run = async (id: string) => {
    if (!(await ui.find({ key: 'category' }))) await ui.press({ key: 'skills-direct' })
    await ui.select({ key: 'category', value: id === 'ponytail-review' ? '審查與驗證' : '倉庫治理' })
    await tap(ui, `run-${id}`)
  }
  await run('ponytail-review')
  expect(draft).toBe('/agent-skills:ponytail-review fix the cart\n  - totals\n\nthen tax')
  await run('ponytail-audit')
  expect(draft).toBe('/agent-skills:ponytail-audit fix the cart\n  - totals\n\nthen tax')
  expect(draft.match(/\/agent-skills:/g)).toHaveLength(1)
  readable = false
  const before = fills.length
  await run('ponytail-review')
  expect(fills.length).toBe(before)
  expect(toasts.at(-1)).toContain('/agent-skills:ponytail-review')
  expect(sent).toEqual([])
  await ui.unmount()
})

// The update button against a fake installer: what a check offered is what is installed, however main moves.
const updater = (on: Parameters<Parameters<typeof test>[1]>[1], state: { now: number; main: string; log?: string; check?: string }) => {
  on('clock.now', () => ({ value: state.now }) as never)
  mock.store(on)
  on('env.get', ($, e) => ({ value: e.name === 'HOME' ? '/home/u' : undefined }))
  on('fs.read', ($, e) =>
    e.path.endsWith('install-claude.sh') ? ({ value: '#!/bin/sh' } as never)
    : e.path.endsWith('last-update.log') && state.log !== undefined ? ({ value: state.log } as never)
    : ({ deny: 'missing' } as never))
  const ran: string[][] = []
  on('process.run', ($, e) => {
    ran.push([...e.argv])
    const out = e.argv.includes('--check') ? state.check ?? `installed: aaaaaaaaaaaa\navailable: ${state.main} (main)\nchanged skills:\n  skills/x` : ''
    return { value: { exitCode: 0, stdout: out, stderr: '' } } as never
  })
  const toasts: string[] = []
  on('ui.toast', ($, e) => (toasts.push(e.text), { value: undefined }))
  return { ran, toasts }
}
const A = 'a'.repeat(40)
const B = 'b'.repeat(40)
const installs = (ran: string[][]) => ran.filter(a => a[0] === 'sh')

test('a wrong version pin is offered as a repair, and the second press runs it', async ($, on) => {
  const s = { now: 1_000_000, main: B, check: `installed: ${B.slice(0, 12)}\navailable: ${B} (main)\npin to repair: ${A}` }
  const { ran, toasts } = updater(on, s)
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  await tap(ui, 'details')
  await tap(ui, 'update')
  expect(toasts.at(-1)).toContain(`需要修復： ${A}`)
  expect(toasts.at(-1)).toContain('套用更新')
  await tap(ui, 'update')
  expect(installs(ran)).toHaveLength(1)
  expect(installs(ran)[0]).toContain(B)
  await ui.unmount()
})

test('the update installs the commit the check showed, though main moved; a stale preview is checked again', async ($, on) => {
  const s = { now: 1_000_000, main: A }
  const { ran, toasts } = updater(on, s)
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  await tap(ui, 'details')
  await tap(ui, 'update')
  s.main = B
  await tap(ui, 'update')
  expect(installs(ran)).toHaveLength(1)
  expect(installs(ran)[0]).toContain(A)
  expect(installs(ran)[0]).not.toContain(B)
  // The next press checks again (the first was spent installing) and names B; once that preview is older than
  // the window, a press is not consent either: it checks again.
  await tap(ui, 'update')
  expect(toasts.at(-1)).toContain(B)
  s.now += 11 * 60 * 1000
  await tap(ui, 'update')
  expect(installs(ran)).toHaveLength(1)
  expect(ran.filter(a => a.includes('--check'))).toHaveLength(3)
  expect(toasts.at(-1)).toContain(B)
  await ui.unmount()
})

test('closing the tools cancels a preview, and a failed check leaves nothing to apply', async ($, on) => {
  const s = { now: 1_000_000, main: A }
  const { ran } = updater(on, s)
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  await tap(ui, 'details')
  await tap(ui, 'update')
  expect(await ui.find({ key: 'update', text: /套用更新/ })).toBeDefined()
  await tap(ui, 'details')
  await tap(ui, 'details')
  expect(await ui.find({ key: 'update', text: /更新技能/ })).toBeDefined()
  await tap(ui, 'update')
  expect(installs(ran)).toHaveLength(0)
  await ui.unmount()
})

test('starting the install is told apart from its result, and the last result shows with the next check', async ($, on) => {
  const s: { now: number; main: string; log?: string } = { now: 1_000_000, main: A }
  const { ran, toasts } = updater(on, s)
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  await tap(ui, 'details')
  await tap(ui, 'update')
  await tap(ui, 'update')
  // Only a start: the toast does not say it was installed.
  expect(toasts.at(-1)).toContain('背景開始')
  expect(toasts.at(-1)).not.toContain('已安裝')
  // The detached shell records how the installer ended, in the log the person is pointed to.
  expect(installs(ran)[0]?.join(' ')).toContain('install-exit')
  s.log = 'install-claude: npm test failed\ninstall-exit: 1\n'
  await tap(ui, 'update')
  expect(toasts.at(-1)).toContain('上次更新失敗')
  expect(toasts.at(-1)).toContain('last-update.log')
  s.log = 'installed agent-skills@waydefu-agent-skills\ninstall-exit: 0\n'
  await tap(ui, 'details')
  await tap(ui, 'details')
  await tap(ui, 'update')
  expect(toasts.at(-1)).toContain('上次更新已完成')
  await ui.unmount()
})
