#!/usr/bin/env node
// Records what Claude Code actually sends the model, without a real API or account.
// A local stand-in for the Anthropic Messages API answers every request and logs its body; a driver runs
// `claude -p` in stream-json mode against it, one message at a time, in a scratch HOME so nothing touches
// the person's config, ledgers or session markers. See docs/plugins.md "Recording requests".
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync, appendFileSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const REDACT = /^(authorization|x-api-key|cookie)$/i

// A reply rule: { when: 'substring of the last user text', text } or { when, tool: { name, input } }.
// The first rule that matches answers; anything else gets `text: 'ok'`.
function pick(rules, body) {
  const last = [...(body.messages ?? [])].reverse().find(m => m.role === 'user')
  const text = typeof last?.content === 'string' ? last.content
    : (last?.content ?? []).filter(b => b.type === 'text').map(b => b.text).join('\n')
  // A tool result ends the scripted call: answer in plain text so the turn finishes.
  if ((last?.content ?? []).some?.(b => b.type === 'tool_result')) return { text: 'ok' }
  return rules.find(r => r.when && text.includes(r.when)) ?? { text: 'ok' }
}

function message(reply, model) {
  const id = `msg_fake_${Math.random().toString(36).slice(2, 10)}`
  const block = reply.tool
    ? { type: 'tool_use', id: `toolu_fake_${id.slice(9)}`, name: reply.tool.name, input: reply.tool.input ?? {} }
    : { type: 'text', text: reply.text ?? 'ok' }
  return {
    id, type: 'message', role: 'assistant', model, content: [block],
    stop_reason: reply.tool ? 'tool_use' : 'end_turn', stop_sequence: null,
    usage: { input_tokens: 10, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
  }
}

function sse(res, msg) {
  const send = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`)
  const [block] = msg.content
  send('message_start', { message: { ...msg, content: [], stop_reason: null } })
  if (block.type === 'tool_use') {
    send('content_block_start', { index: 0, content_block: { ...block, input: {} } })
    send('content_block_delta', { index: 0, delta: { type: 'input_json_delta', partial_json: JSON.stringify(block.input) } })
  } else {
    send('content_block_start', { index: 0, content_block: { type: 'text', text: '' } })
    send('content_block_delta', { index: 0, delta: { type: 'text_delta', text: block.text } })
  }
  send('content_block_stop', { index: 0 })
  send('message_delta', { delta: { stop_reason: msg.stop_reason, stop_sequence: null }, usage: { output_tokens: 1 } })
  send('message_stop', {})
  res.end()
}

// Starts the stand-in on a free port; every request goes to `log` (JSONL) with credentials redacted.
export function startServer({ rules = [], log }) {
  const server = createServer((req, res) => {
    let raw = ''
    req.on('data', c => (raw += c))
    req.on('end', () => {
      let body = null
      try { body = raw ? JSON.parse(raw) : null } catch { body = raw }
      const headers = Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k, REDACT.test(k) ? '<redacted>' : v]))
      if (log) appendFileSync(log, JSON.stringify({ at: Date.now(), method: req.method, path: req.url, headers, body }) + '\n')
      if (req.method === 'POST' && req.url.startsWith('/v1/messages/count_tokens')) {
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ input_tokens: 10 }))
      } else if (req.method === 'POST' && req.url.startsWith('/v1/messages')) {
        const msg = message(pick(rules, body ?? {}), body?.model ?? 'claude-fake')
        if (body?.stream) {
          res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' })
          sse(res, msg)
        } else res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(msg))
      } else res.writeHead(404, { 'content-type': 'application/json' }).end('{"type":"error","error":{"type":"not_found_error","message":"fake api"}}')
    })
  })
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok({ server, url: `http://127.0.0.1:${server.address().port}` })))
}

// The child sees only the scratch HOME and the stand-in: no session ids, notes dirs or keys of the calling session.
export function isolatedEnv(scratch, url) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) =>
    !/^(CLAUDE_CODE_|CLAUDECODE$|ANTHROPIC_|CLAUDE_CONFIG_DIR$|XDG_CONFIG_HOME$)/.test(k)))
  return {
    ...env,
    HOME: join(scratch, 'home'),
    XDG_CONFIG_HOME: join(scratch, 'xdg'),
    CLAUDE_CONFIG_DIR: join(scratch, 'claude'),
    ANTHROPIC_BASE_URL: url,
    ANTHROPIC_API_KEY: 'sk-ant-fake-recorder',
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
  }
}

// Sends each message as its own stream-json user turn and waits for its result before the next.
export function drive({ cwd, env, args, messages, transcript, timeoutMs = 120000 }) {
  return new Promise((ok, fail) => {
    const child = spawn('claude', ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', ...args],
      { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] })
    let buf = '', sent = 0, session = null, stderr = ''
    const timer = setTimeout(() => { child.kill('SIGTERM'); fail(new Error(`timed out after ${timeoutMs} ms; stderr: ${stderr.slice(-500)}`)) }, timeoutMs)
    const next = () => {
      if (sent === messages.length) return child.stdin.end()
      child.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: messages[sent++] } }) + '\n')
    }
    child.stdout.on('data', c => {
      buf += c
      let i
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1)
        if (!line.trim()) continue
        if (transcript) appendFileSync(transcript, line + '\n')
        let ev; try { ev = JSON.parse(line) } catch { continue }
        session = ev.session_id ?? session
        if (ev.type === 'result') next()
      }
    })
    child.stderr.on('data', c => (stderr += c))
    child.on('error', e => { clearTimeout(timer); fail(e) })
    child.on('close', code => { clearTimeout(timer); ok({ code, session, stderr }) })
    next()
  })
}

// One line per model request: whether each probe string is in its system prompt and in its messages.
export function report(log, probes) {
  return readFileSync(log, 'utf8').split('\n').filter(Boolean).map(JSON.parse)
    .filter(r => r.method === 'POST' && r.path.startsWith('/v1/messages') && !r.path.includes('count_tokens'))
    .map((r, i) => {
      const system = JSON.stringify(r.body?.system ?? '')
      const msgs = JSON.stringify(r.body?.messages ?? [])
      return { request: i + 1, messages: r.body?.messages?.length ?? 0,
        probes: Object.fromEntries(probes.map(p => [p, { system: system.includes(p), messages: msgs.includes(p) }])) }
    })
}

const USAGE = `Usage: node tools/fake-api.mjs --out <dir> [--cwd <dir>] [--rules <file.json>] [--find <text>]... -m <message>... [-- <claude args>]
  Each -m is one user turn ("/task-mode lite" runs a command). Writes <out>/requests.jsonl and <out>/transcript.jsonl.
  --rules: JSON array of { "when": "text", "text": "reply" } or { "when": "text", "tool": { "name": "Agent", "input": {...} } }.
  --find: report per request whether the text is in the system prompt and in the messages.
  Everything after "--" goes to claude, for example: -- --plugin-dir . --model sonnet, or -- --resume <session>.`

async function main(argv) {
  const opts = { find: [], claude: [], messages: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--out') opts.out = argv[++i]
    else if (a === '--cwd') opts.cwd = argv[++i]
    else if (a === '--rules') opts.rules = JSON.parse(readFileSync(argv[++i], 'utf8'))
    else if (a === '--find') opts.find.push(argv[++i])
    else if (a === '-m') opts.messages.push(argv[++i])
    else if (a === '--') { opts.claude = argv.slice(i + 1); break }
    else if (a === '-h' || a === '--help') return console.log(USAGE)
    else { console.error(`Unknown argument: ${a}\n${USAGE}`); process.exitCode = 2; return }
  }
  if (!opts.out || opts.messages.length === 0) { console.error(USAGE); process.exitCode = 2; return }
  const out = resolve(opts.out)
  for (const d of ['home', 'xdg', 'claude']) mkdirSync(join(out, d), { recursive: true })
  const log = join(out, 'requests.jsonl'), transcript = join(out, 'transcript.jsonl')
  writeFileSync(log, ''); writeFileSync(transcript, '')
  const { server, url } = await startServer({ rules: opts.rules ?? [], log })
  try {
    const run = await drive({ cwd: resolve(opts.cwd ?? '.'), env: isolatedEnv(out, url), args: opts.claude, messages: opts.messages, transcript })
    console.log(JSON.stringify({ exit: run.code, session: run.session, requests: log, transcript }))
    if (opts.find.length) for (const row of report(log, opts.find)) console.log(JSON.stringify(row))
    if (run.code !== 0) { console.error(run.stderr.slice(-2000)); process.exitCode = 1 }
  } finally { server.close() }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exitCode = 1 })
