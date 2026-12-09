// Shape check for the frozen risk-high fixture; no model calls.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const f = JSON.parse(readFileSync(new URL('../evals/router-facts/risk-high.json', import.meta.url), 'utf8'))
const triggers = ['push', 'delete', 'live', 'device', 'frozen', 'third-party', 'secrets']
assert.ok(f.items.length >= 20 && f.items.length <= 30)
for (const i of f.items) {
  assert.equal(typeof i.text, 'string'); assert.ok(i.text.length > 0)
  assert.equal(typeof i.riskHigh, 'boolean')
  assert.ok(i.riskHigh ? triggers.includes(i.trigger) : i.trigger === null, `bad trigger: ${i.text}`)
}
assert.ok(f.items.some(i => i.riskHigh) && f.items.some(i => !i.riskHigh))
for (const t of triggers) assert.ok(f.items.some(i => i.trigger === t), `trigger not covered: ${t}`)
assert.equal(new Set(f.items.map(i => i.text)).size, f.items.length)
console.log(`router facts fixture OK (${f.items.length} items)`)
