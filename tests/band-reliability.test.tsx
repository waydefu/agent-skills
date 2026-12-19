// Host-level regressions for #89 (warnings, tests, ledger) and #91 (update pin, level notice, draft).
// Run with `claude plugin test .`; CI does not (it needs the Claude Code CLI), the pure parts are in band-core.test.mjs.
import { expect, mock, test } from 'claude-code/testing'

import { LEVEL_UNSYNCED, changeLevel } from '../hooks/band/register'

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
const shop = (on: Parameters<Parameters<typeof test>[1]>[1], extra: { files?: Record<string, string>; written?: Record<string, string>; usage?: { value: object }; } = {}) => {
  mock.clock(on)
  mock.store(on)
  on('env.get', ($, e) => ({ value: e.name === 'HOME' ? '/home/u' : undefined }))
  on('session.repo', () => ({ value: { root: '/repo/shop' } }) as never)
  on('session.id', () => ({ value: 's1' }))
  on('session.turns', () => ({ value: 1 }))
  on('session.usage', () => ({ value: extra.usage?.value ?? { startedAt: 0, cost: { usd: 0.5 } } }) as never)
  on('process.run', ($, e) => {
    const a = e.argv
    if (a[0] === 'git' && a.includes('-nE')) return { value: { exitCode: 0, stdout: 'lib/price.py:1:def format_price(x):', stderr: '' } } as never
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

test('a duplicate warning follows the code: fixed, renamed or deleted, it goes, and details name the function and place', async ($, on) => {
  shop(on)
  on('tool.call', { tool: 'Edit' }, () => ({ result: {}, text: 'ok' }) as never)
  const toasts: string[] = []
  on('ui.toast', ($, e) => (toasts.push(e.text), { value: undefined }))
  await $.session.start({ cwd: '/repo/shop', surface: null } as never)
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  const edit = (old_string: string, new_string: string) =>
    $.tool.call({ tool: 'Edit', file_path: '/repo/shop/cart.py', old_string, new_string, replace_all: false } as never)

  await edit('', 'def formatPrice(x):\n    return x')
  expect(await ui.find(text(/新函式可能跟現有的重複：1 個/))).toBeDefined()
  await tap(ui, 'alerts')
  expect(toasts.at(-1)).toContain('formatPrice')
  expect(toasts.at(-1)).toContain('lib/price.py:1')
  // Renamed: gone.
  await edit('def formatPrice(x):', 'def to_cents(x):')
  expect(await ui.find(text(/重複/))).toBeUndefined()
  // Again, then deleted.
  await edit('', 'def format_Price(x):\n    return x')
  expect(await ui.find(text(/新函式可能跟現有的重複：1 個/))).toBeDefined()
  await edit('def format_Price(x):\n    return x', '')
  expect(await ui.find(text(/重複/))).toBeUndefined()
  await ui.unmount()
})

test('a duplicate warning clears at the turn end when the file was deleted or fixed outside the edit tools', async ($, on) => {
  const files: Record<string, string> = {}
  shop(on, { files })
  on('tool.call', { tool: 'Write' }, () => ({ result: {}, text: 'ok' }) as never)
  await $.session.start({ cwd: '/repo/shop', surface: null } as never)
  const ui = await $.ui.mount({ plugin: 'agent-skills', surface: 'terminal', ...BAND })
  const write = (content: string) => $.tool.call({ tool: 'Write', file_path: '/repo/shop/cart.py', content } as never)
  await write('def formatPrice(x):\n    return x')
  expect(await ui.find(text(/重複/))).toBeDefined()
  // Still there at the turn end: the warning stays.
  files['/repo/shop/cart.py'] = 'def formatPrice(x):\n    return x'
  await $.turn.complete({ answer: '', durationMs: 1000 } as never)
  expect(await ui.find(text(/重複/))).toBeDefined()
  // Renamed with sed, say: the file no longer defines it.
  files['/repo/shop/cart.py'] = 'def to_cents(x):\n    return x'
  await $.turn.complete({ answer: '', durationMs: 1000 } as never)
  expect(await ui.find(text(/重複/))).toBeUndefined()
  await ui.unmount()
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
const updater = (on: Parameters<Parameters<typeof test>[1]>[1], state: { now: number; main: string; log?: string }) => {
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
    const out = e.argv.includes('--check') ? `installed: aaaaaaaaaaaa\navailable: ${state.main} (main)\nchanged skills:\n  skills/x` : ''
    return { value: { exitCode: 0, stdout: out, stderr: '' } } as never
  })
  const toasts: string[] = []
  on('ui.toast', ($, e) => (toasts.push(e.text), { value: undefined }))
  return { ran, toasts }
}
const A = 'a'.repeat(40)
const B = 'b'.repeat(40)
const installs = (ran: string[][]) => ran.filter(a => a[0] === 'sh')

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
