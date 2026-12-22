// CI uses Node 22. Older supported hosts run the same helpers in claude plugin test.
import assert from 'node:assert/strict'
import * as mod from 'node:module'
import { readFileSync } from 'node:fs'
if (!mod.stripTypeScriptTypes) {
  // Skipping is for an older host only: in CI it would be a green check that ran nothing.
  if (process.env.CI) throw new Error('Band helper tests need Node 22.13+; refusing to pass without running')
  console.log('Band helper tests need Node 22.13+')
  process.exit(0)
}
const source = name => mod.stripTypeScriptTypes(readFileSync(new URL('../hooks/band/' + name + '.ts', import.meta.url), 'utf8'))
const url = text => 'data:text/javascript;base64,' + Buffer.from(text).toString('base64')
const board = url(source('board'))
const { tasksFrom } = await import(board)
const m = await import(url(source('metrics').replace("'./board'", "'" + board + "'")))
assert.equal(m.isTestCommand('echo "npm test"'), false)
// Real runs: behind the F8 queue, a timer or an environment, in a chain, a subshell or bash -c, through a project runner.
for (const run of ['npm test', 'f8-heavy npm test', 'CI=1 npm test', 'NODE_ENV=test npx vitest run', 'timeout 600 pytest -q',
  'timeout -k 5 600 pytest', 'cd a; npm test', '(cd a && npm test)', 'bash -c "npm test"', "sh -c 'cd a && go test ./...'",
  'env FOO=1 cargo test', 'npm ci && npm test', 'npm run build && npm test', 'git stash && npm test', 'uv run pytest',
  'poetry run pytest', 'cd api && python -m pytest -q', 'nice -n 10 make test', 'npm test 2>&1 | tail -30'])
  assert.equal(m.isTestCommand(run), true, run)
// Not runs: the words only quoted, searched for or installed.
for (const text of ['echo "npm test"', "echo 'f8-heavy npm test'", 'git commit -m "fix npm test"', 'grep -n "pytest" README.md',
  'npm install', 'npm ci', 'cat test.log', 'echo "a; npm test"', 'printf %s "bash -c npm test"'])
  assert.equal(m.isTestCommand(text), false, text)
assert.equal(m.testResult('1 failed, 8 passed', false).state, 'fail')
assert.equal(m.testResult('ok', false).state, 'unknown')
assert.equal(m.testResult('0 passed', false).state, 'unknown')
assert.equal(m.testResult('8 passed', false).state, 'pass')
assert.equal(m.testResult('8 passed', true).state, 'fail')
const row = {key:'a',name:'a, "b"\nline',cost:null,tokens:m.NO_TOKENS,turns:1,agentMs:10}
const csv = m.upsertCsv('',row)
assert.equal(tasksFrom(csv)[0].cost, null)
assert.equal(tasksFrom(csv)[0].name,row.name)
assert.equal(tasksFrom(m.upsertCsv(csv,{...row,name:'new'})).length,1)
assert.throws(()=>m.upsertCsv('malformed',row))
// A BOM or a lone newline is not a broken ledger.
assert.equal(tasksFrom(m.upsertCsv('\uFEFF' + csv,{...row,key:'b'})).length,2)
assert.equal(tasksFrom(m.upsertCsv('\n',row)).length,1)
// An unknown cost is not a free one: the summary, the ledger and the board say the same.
{
  const band = { model: '', cost: 0, spent: null, turns: 2, turnCosts: [], tokens: m.NO_TOKENS, busyMs: 60000, name: 'n', project: 'p', session: 'abcdefgh1', transcript: '', reused: [], created: [], removed: [], openCallers: [], tests: { state: 'none' }, panel: '', hidden: false }
  for (const [spent, field, say, cost] of [[null, '', '花費 | 未知', null], [0, '0.00', '$0.00', 0]]) {
    const snap = m.snapshot({ ...band, spent }, 0)
    assert.equal(m.csvRow(snap).split(',')[4], field)
    assert.ok(m.markdown(snap).includes(say), say)
    assert.equal(tasksFrom(m.upsertCsv('', snap))[0].cost, cost)
  }
}
// A failed run with a passing count is a failure; a run with nothing countable is unknown, never a pass.
assert.equal(m.testResult('1 failed, 8 passed', false).state, 'fail')
assert.equal(m.testResult('Ran 3 tests\nOK', false).state, 'unknown')
assert.equal(m.testResult('', false).state, 'unknown')
// A ledger written with the columns it had then keeps its rows, multi-line names included.
{
  const legacy = 'key,started,project,name,cost_usd,turns\nold,2026-01-01 00:00,p,"a\nb, ""c""",1.50,3\n'
  const merged = tasksFrom(m.upsertCsv(legacy, { ...row, key: 'new' }))
  assert.equal(merged.length, 2)
  assert.equal(merged[0].name, 'a\nb, "c"')
  assert.equal(merged[0].cost, 1.5)
}
// Every card hint fits the card's two lines at seven Chinese characters a line, on the desktop (a wide character
// counts 1.7 columns) and in a terminal (2), so no card is cut and every panel is the same height.
{
  const { CATALOG } = await import(url(source('catalog')))
  const reg = readFileSync(new URL('../hooks/band/register.tsx', import.meta.url), 'utf8')
  const table = name => Object.values(Function('return ' + reg.slice(reg.indexOf('{', reg.indexOf('export const ' + name)), reg.indexOf('\n}', reg.indexOf('export const ' + name)) + 2))())
  const hints = [...CATALOG.map(s => s.hint), ...table('MODE_HINTS'), ...table('TOOL_HINTS')]
  assert.equal(hints.length, CATALOG.length + 5 + 4)
  for (const hint of hints) for (const wide of [1.7, 2])
    assert.ok(m.wrapText(hint, Math.ceil(7 * wide), wide).length <= 2, 'hint too long for two lines: ' + hint)
  // A title, with the dot a suggested skill gets, stays on one line of the narrowest card (its hint columns and two more).
  for (const s of CATALOG) for (const wide of [1.7, 2])
    assert.equal(m.wrapText('● ' + s.zh, Math.ceil(7 * wide) + 2, wide).length, 1, 'title too long for a card: ' + s.zh)
}
console.log('Band metrics OK')

const { replaceLedger } = await import(url(source('ledger')))
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, mkdir, readFile, writeFile, rm, stat, utimes } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const dir = await mkdtemp(join(tmpdir(), 'band-'))
const file = join(dir, 'two writers.csv')
const host = {
  process: { run: async ([cmd,...args]) => ({ ...await promisify(execFile)(cmd,args), exitCode: 0 }) },
  fs: {read: path => readFile(path,'utf8'), write: writeFile}
}
try {
  await Promise.all(['one','two'].map(key=>replaceLedger(host,file,old=>m.upsertCsv(old,{...row,key}))))
  const both = await host.fs.read(file)
  assert.equal(tasksFrom(both).length,2)
  // Many sessions at once: every row survives.
  await Promise.all([...Array(8).keys()].map(i => replaceLedger(host,file,old=>m.upsertCsv(old,{...row,key:'k'+i,name:'line\nbreak '+i}))))
  assert.equal(tasksFrom(await host.fs.read(file)).length,10)
  await writeFile(file,both)
  for (const op of ['read','write']) {
    const broken = {...host,fs:{...host.fs,[op]:async()=>{throw Error('I/O error')}}}
    await assert.rejects(replaceLedger(broken,file,()=>''),/I\/O error/)
    assert.equal(await host.fs.read(file),both)
  }
  // A writer killed between begin and commit leaves its lock and staged file: once stale, the next writer clears it.
  await mkdir(file + '.lock'); await writeFile(file + '.lock/next', 'half')
  const old = new Date(Date.now() - 60000); await utimes(file + '.lock', old, old)
  await replaceLedger(host,file,old=>m.upsertCsv(old,{...row,key:'three'}))
  assert.equal(tasksFrom(await host.fs.read(file)).length,3)
  await assert.rejects(stat(file + '.lock'))
  // A live writer's lock is never taken: the write waits and gives up, the ledger untouched.
  await mkdir(file + '.lock')
  await assert.rejects(replaceLedger(host,file,()=>''))
  assert.equal(tasksFrom(await host.fs.read(file)).length,3)
  await rm(file + '.lock',{recursive:true})
  // No Node on PATH: written straight through the host file API, as before the lock.
  const noNode = {...host,process:{run:async()=>{throw Error('spawn node ENOENT')}},fs:{...host.fs,list:async()=>[]}}
  await replaceLedger(noNode,file,old=>m.upsertCsv(old,{...row,key:'four'}))
  assert.equal(tasksFrom(await host.fs.read(file)).length,4)
  const fresh = join(dir,'new.csv')
  await replaceLedger(noNode,fresh,old=>m.upsertCsv(old,{...row,key:'one'}))
  assert.equal(tasksFrom(await host.fs.read(fresh)).length,1)
  // ...but a ledger that exists and cannot be read is never started over.
  const unreadable = {...noNode,fs:{...noNode.fs,read:async()=>{throw Error('EACCES')},list:async()=>[{name:'two writers.csv',kind:'file'}]}}
  await assert.rejects(replaceLedger(unreadable,file,()=>''),/EACCES/)
  assert.equal(tasksFrom(await host.fs.read(file)).length,4)
} finally { await rm(dir,{recursive:true,force:true}) }

// The update the band starts is pinned: the installer given the commit a check showed installs that commit, though
// main has moved on, with a stand-in `claude` and a local repository (no network, nothing installed for real).
{
  const { execFileSync } = await import('node:child_process')
  const { copyFileSync, writeFileSync: put, mkdirSync, readFileSync: get, chmodSync } = await import('node:fs')
  const hasBash = (() => { try { execFileSync('bash', ['--version'], { stdio: 'ignore' }); return true } catch { return false } })()
  if (!hasBash) {
    if (process.env.CI) throw new Error('bash is needed for the installer pin test')
    console.log('Installer pin test skipped: no bash')
  } else {
    const root = await mkdtemp(join(tmpdir(), 'band-install-'))
    try {
      const git = (...args) => execFileSync('git', ['-C', join(root, 'src'), '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8' }).trim()
      mkdirSync(join(root, 'src/scripts'), { recursive: true })
      copyFileSync(new URL('../scripts/install-claude.sh', import.meta.url), join(root, 'src/scripts/install-claude.sh'))
      put(join(root, 'src/package.json'), '{"scripts":{"test":"node -e 0"}}')
      put(join(root, 'src/scripts/check-governance.mjs'), '')
      put(join(root, 'src/version.txt'), 'A')
      execFileSync('git', ['init', '-q', '-b', 'main', join(root, 'src')])
      git('add', '.'); git('commit', '-qm', 'A')
      const A = git('rev-parse', 'HEAD')
      put(join(root, 'src/version.txt'), 'B')
      git('commit', '-qam', 'B')
      const B = git('rev-parse', 'HEAD')
      assert.notEqual(A, B)
      mkdirSync(join(root, 'bin'))
      const stub = (name, body) => { put(join(root, 'bin', name), '#!/bin/sh\n' + body + '\n'); chmodSync(join(root, 'bin', name), 0o755) }
      // `plugin list` reports what `plugin install` was given: the installer reads the version back.
      stub('claude', `echo "$@" >>"$STUB_LOG"
case "$1 $2" in
"plugin install") for a; do case $a in *#*) printf '[{"id":"agent-skills@waydefu-agent-skills","version":"%.12s","enabled":true}]' "\${a#*#}" >"$STUB_LOG.list" ;; esac; done ;;
"plugin list") cat "$STUB_LOG.list" 2>/dev/null || echo "[]" ;;
esac
exit 0`)
      stub('f8-heavy', 'exec "$@"')
      const env = { ...process.env, HOME: root, XDG_STATE_HOME: join(root, 'state'), XDG_CACHE_HOME: join(root, 'cache'), CLAUDE_CONFIG_DIR: join(root, 'claude'),
        AGENT_SKILLS_URL: join(root, 'src'), STUB_LOG: join(root, 'claude.log'), PATH: join(root, 'bin') + ':' + process.env.PATH }
      put(env.STUB_LOG, '')
      const script = new URL('../scripts/install-claude.sh', import.meta.url).pathname
      const run = (...args) => execFileSync('bash', [script, ...args], { env, encoding: 'utf8' })
      // The check names main, which is B; installing what it named installs B...
      assert.match(run('--check'), new RegExp('available: ' + B))
      // ...but the band applies the commit its preview showed (A), so A is what is staged, checked and installed.
      run('--ref', A)
      assert.equal(get(join(root, 'state/agent-skills/installed-commit'), 'utf8').trim(), A)
      assert.equal(get(join(root, 'cache/agent-skills-install', A, 'version.txt'), 'utf8'), 'A')
      assert.match(get(env.STUB_LOG, 'utf8'), new RegExp('plugin install .*#' + A))
      assert.doesNotMatch(get(env.STUB_LOG, 'utf8'), new RegExp(B))
    } finally { await rm(root, { recursive: true, force: true }) }
  }
}
console.log('Band installer pin OK')

// The background install: the very launch command of register.tsx, run for real. It returns at once (the host waits
// for its pipes to close) while a slow installer goes on, and the log ends with the installer's exit code.
{
  const { execFile: ex } = await import('node:child_process')
  const { writeFileSync: put, readFileSync: get, existsSync, mkdirSync, rmSync } = await import('node:fs')
  const reg = readFileSync(new URL('../hooks/band/register.tsx', import.meta.url), 'utf8')
  const constant = name => { const at = reg.indexOf('export const ' + name + ' = '); return Function('return ' + reg.slice(reg.indexOf('=', at) + 1, reg.indexOf('\n', at)))() }
  const root = await mkdtemp(join(tmpdir(), 'band-launch-'))
  try {
    const script = join(root, 'install.sh'), log = join(root, 'last-update.log')
    put(script, '#!/bin/bash\nsleep 3\necho "installing $2"\n')
    const waitFor = async (ms) => { for (let t = 0; t < ms && !/install-exit: \d+\n$/.test(existsSync(log) ? get(log, 'utf8') : ''); t += 100) await new Promise(r => setTimeout(r, 100)) }
    // With setsid where there is one, and through the nohup branch where there is none.
    const noSetsid = join(root, 'nobin'); mkdirSync(noSetsid)
    for (const sh of ['sh', 'sh-nosetsid'])
      for (const name of ['setsid']) {
        const launch = sh === 'sh' ? constant('INSTALL_LAUNCH') : constant('INSTALL_LAUNCH').replace('command -v setsid', 'command -v setsid-absent')
        const t0 = Date.now()
        await new Promise((ok, no) => ex('sh', ['-c', launch, script, log, 'c'.repeat(40), constant('INSTALL_RUN')], (e) => e ? no(e) : ok()))
        const took = Date.now() - t0
        assert.ok(took < 1000, name + ' ' + sh + ' launch returned after ' + took + ' ms, holding the host pipes')
        await waitFor(8000)
        assert.match(get(log, 'utf8'), /installing c{40}\ninstall-exit: 0\n$/)
        rmSync(log)
      }
  } finally { await rm(root, { recursive: true, force: true }) }
}
console.log('Band install launch OK')
