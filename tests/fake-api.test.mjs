// The request recorder's stand-in API: answers like the Messages API and logs bodies without credentials.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { startServer, isolatedEnv, report } from '../tools/fake-api.mjs'

const dir = mkdtempSync(join(tmpdir(), 'fake-api-'))
const log = join(dir, 'requests.jsonl')
const { server, url } = await startServer({ log, rules: [{ when: 'spawn', tool: { name: 'Agent', input: { prompt: 'x' } } }] })
const post = (body, path = '/v1/messages') =>
  fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': 'secret' }, body: JSON.stringify(body) })
try {
  const plain = await (await post({ model: 'm', system: 'SYS-PROBE', messages: [{ role: 'user', content: 'hi' }] })).json()
  assert.equal(plain.content[0].text, 'ok')
  assert.equal(plain.stop_reason, 'end_turn')

  const stream = await (await post({ model: 'm', stream: true, messages: [{ role: 'user', content: [{ type: 'text', text: 'please spawn' }] }] })).text()
  assert.match(stream, /event: message_start/)
  assert.match(stream, /"type":"tool_use"[^}]*"name":"Agent"/)
  assert.match(stream, /"stop_reason":"tool_use"/)
  assert.match(stream, /event: message_stop/)

  const after = await (await post({ model: 'm', messages: [{ role: 'user', content: [{ type: 'tool_result', tool_use_id: 't', content: 'spawn' }] }] })).json()
  assert.equal(after.content[0].type, 'text', 'a tool result ends the scripted call')

  assert.equal((await (await post({}, '/v1/messages/count_tokens')).json()).input_tokens, 10)
  assert.equal((await fetch(url + '/other')).status, 404)

  const raw = readFileSync(log, 'utf8')
  assert.ok(!raw.includes('secret'), 'credentials are redacted')
  const rows = report(log, ['SYS-PROBE', 'spawn'])
  assert.equal(rows.length, 3, 'count_tokens and other paths are not model requests')
  assert.deepEqual(rows[0].probes['SYS-PROBE'], { system: true, messages: false })
  assert.deepEqual(rows[1].probes.spawn, { system: false, messages: true })

  const env = isolatedEnv('/s', url)
  assert.equal(env.HOME, '/s/home')
  assert.equal(env.ANTHROPIC_BASE_URL, url)
  assert.ok(!Object.keys(env).some(k => k.startsWith('CLAUDE_CODE_') && k !== 'CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC'))
  console.log('PASS: fake API recorder: replies, streaming tool call, redaction, report, isolated env')
} finally {
  server.close()
  rmSync(dir, { recursive: true, force: true })
}
