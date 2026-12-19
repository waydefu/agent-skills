// Host-level regressions for #89 (warnings, tests, ledger).
// Run with `claude plugin test .`; CI does not (it needs the Claude Code CLI), the pure parts are in band-core.test.mjs.
import { expect, mock, test } from 'claude-code/testing'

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
const shop = (on: Parameters<Parameters<typeof test>[1]>[1], extra: { files?: Record<string, string>; written?: Record<string, string>; usage?: { value: object } } = {}) => {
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
  on('fs.read', ($, e) => (extra.files && e.path in extra.files ? { value: extra.files[e.path] } : ({ deny: 'missing' } as never)))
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
