// scripts/install-claude.sh against a stand-in `claude` and a local repository: no network, nothing installed for real.
// INSTALL_CLAUDE_SH=<path> runs the same cases on another copy of the script (a red control on an older one).
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

try { execFileSync('bash', ['--version'], { stdio: 'ignore' }) } catch {
  if (process.env.CI) throw new Error('bash is needed for the installer test')
  console.log('Installer test skipped: no bash')
  process.exit(0)
}
const script = process.env.INSTALL_CLAUDE_SH ? resolve(process.env.INSTALL_CLAUDE_SH) : fileURLToPath(new URL('../scripts/install-claude.sh', import.meta.url))
const MARKET = 'waydefu-agent-skills'
const root = mkdtempSync(join(tmpdir(), 'install-claude-'))
const read = file => readFileSync(file, 'utf8')
const json = file => JSON.parse(read(file))

// Keeps what is "installed" in $FAKE_STATE, logs every call there, and misbehaves as $FAKE_MODE says.
const fakeClaude = `#!/usr/bin/env node
const fs = require('fs'), { FAKE_STATE: file, FAKE_MODE: mode, CLAUDE_CONFIG_DIR: home } = process.env
const args = process.argv.slice(2), what = args.slice(0, 2).join(' '), state = JSON.parse(fs.readFileSync(file, 'utf8'))
const save = () => fs.writeFileSync(file, JSON.stringify(state)), settings = home + '/settings.json'
const fail = text => { console.error(text); process.exit(1) }
state.calls.push(args.join(' ')); save()
if (what === 'plugin list' && (mode === 'list-fails' || mode === 'list-fails-after-update' && state.updated && !state.listFailed)) { state.listFailed = true; save(); process.exit(1) }
if (what === 'plugin list') console.log(JSON.stringify(state.version ? [{ id: 'agent-skills@${MARKET}', version: state.version, enabled: true }] : []))
if (what === 'plugin marketplace' && args[2] === 'add') {
  const adds = state.calls.filter(c => c.startsWith('plugin marketplace add')).length
  if (mode === 'add-fails' && adds === 1) fail('add failed')
  if (mode === 'readd-fails' && adds === 2) fail('add failed')
  state.checkout = args[3].split('#')[1] ?? 'default branch'; save()
}
if (what === 'plugin install' && mode !== 'noop') { state.version = args[args.indexOf('--marketplace') + 1].split('#')[1].slice(0, 12); save() }
if (what === 'plugin update') {
  if (mode === 'touches-settings') { const s = JSON.parse(fs.readFileSync(settings, 'utf8')); s.theme = 'light'; fs.writeFileSync(settings, JSON.stringify(s)) }
  if (mode === 'breaks-settings') fs.writeFileSync(settings, '{ half')
  if (['update-fails', 'readd-fails', 'touches-settings', 'breaks-settings', 'restore-killed'].includes(mode)) fail('update failed')
  if (mode === 'hangs') { state.hanging = process.pid; save(); setTimeout(() => {}, 20000) }
  else if (mode !== 'noop') { state.version = state.checkout.slice(0, 12); state.updated = true; save() }
}
`

// Mode restore-killed: the first process that writes the old pin back is killed, as by a second Ctrl-C.
const fakeNode = `#!/bin/sh
if [ "$FAKE_MODE" = restore-killed ] && [ ! -e "$FAKE_STATE.killed" ]; then
  case "$*" in *'m.source=JSON.parse('*"$FAKE_OLD"*) : >"$FAKE_STATE.killed"; kill -KILL $$ ;; esac
fi
exec '${process.execPath}' "$@"
`

try {
  const src = join(root, 'src'), bin = join(root, 'bin')
  const git = (...args) => execFileSync('git', ['-C', src, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8' }).trim()
  mkdirSync(join(src, 'scripts'), { recursive: true })
  mkdirSync(bin)
  writeFileSync(join(src, 'package.json'), '{"scripts":{"test":"node -e 0"}}')
  writeFileSync(join(src, 'scripts/check-governance.mjs'), '')
  writeFileSync(join(src, 'scripts/install-claude.sh'), 'copy A')
  execFileSync('git', ['init', '-q', '-b', 'main', src])
  git('add', '.'); git('commit', '-qm', 'A')
  const A = git('rev-parse', 'HEAD')
  writeFileSync(join(src, 'scripts/install-claude.sh'), 'copy B')
  git('commit', '-qam', 'B')
  const B = git('rev-parse', 'HEAD')
  const a12 = A.slice(0, 12), b12 = B.slice(0, 12)
  for (const [name, body] of [['claude', fakeClaude], ['node', fakeNode], ['f8-heavy', '#!/bin/sh\nexec "$@"\n']]) {
    writeFileSync(join(bin, name), body); chmodSync(join(bin, name), 0o755)
  }

  // One run in its own HOME. By default A is installed, pinned and recorded, and the script is asked for B (main).
  let runs = 0
  // `again`: the result of an earlier run, whose HOME is used as that run left it.
  const run = async ({ mode = '', version = a12, source = { source: 'github', repo: 'waydefu/agent-skills', ref: A }, signal, again, linked, check, record = A, entry = true } = {}) => {
    const home = again?.home ?? join(root, 'home' + ++runs), config = join(home, 'claude'), state = join(home, 'state/agent-skills'), fake = join(home, 'fake.json')
    mkdirSync(config, { recursive: true })
    if (!again) writeFileSync(fake, JSON.stringify({ version, checkout: version ? A : null, calls: [] }))
    const before = version && entry
      ? { theme: 'dark', extraKnownMarketplaces: { other: { source: { source: 'github', repo: 'o/o', ref: 'x' } }, [MARKET]: { source, autoUpdate: false } } }
      : { theme: 'dark' }
    if (!again) writeFileSync(join(config, 'settings.json'), JSON.stringify(before))
    if (linked) {
      mkdirSync(join(home, 'dotfiles'))
      renameSync(join(config, 'settings.json'), join(home, 'dotfiles/settings.json'))
      chmodSync(join(home, 'dotfiles/settings.json'), 0o600)
      symlinkSync(join(home, 'dotfiles/settings.json'), join(config, 'settings.json'))
    }
    const inode = statSync(join(config, 'settings.json')).ino
    if (version && !again) {
      mkdirSync(state, { recursive: true })
      writeFileSync(join(state, 'installed-commit'), record + '\n')
      writeFileSync(join(state, 'install-claude.sh'), 'copy A')
    }
    const env = { ...process.env, HOME: home, XDG_STATE_HOME: join(home, 'state'), XDG_CACHE_HOME: join(root, 'cache'), CLAUDE_CONFIG_DIR: config,
      AGENT_SKILLS_URL: src, AGENT_SKILLS_REPO: 'waydefu/agent-skills', FAKE_STATE: fake, FAKE_MODE: mode, FAKE_OLD: A, PATH: bin + ':' + process.env.PATH }
    const child = spawn('bash', [script, ...(check ? ['--check'] : [])], { env, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = '', err = '', done = false
    child.stdout.on('data', d => { out += d }); child.stderr.on('data', d => { err += d })
    const ended = new Promise(end => child.on('exit', (code, sig) => { done = true; end({ code, sig }) }))
    const limit = setTimeout(() => child.kill('SIGKILL'), 30000)
    const hanging = () => { try { return json(fake).hanging } catch { return undefined } }   // half-written: not yet
    if (signal) {
      while (!done && !hanging()) await new Promise(r => setTimeout(r, 50))
      child.kill(signal)
    }
    const end = await ended
    clearTimeout(limit)
    let left = false
    if (hanging()) try { process.kill(hanging(), 'SIGKILL'); left = true } catch {}
    const get = name => existsSync(join(state, name)) ? read(join(state, name)).trim() : null
    return { ...end, out, err, left, before, home, inode, settings: () => json(join(config, 'settings.json')), file: join(config, 'settings.json'),
      recorded: get('installed-commit'), copy: get('install-claude.sh'), ...json(fake) }
  }
  const adds = r => r.calls.filter(c => c.startsWith('plugin marketplace add')).map(c => c.split('#')[1])
  // Pin, installed version, marketplace checkout and record all name B.
  const allAtB = r => {
    assert.equal(r.code, 0, r.err)
    assert.deepEqual([r.settings().extraKnownMarketplaces[MARKET].source.ref, r.version, r.checkout, r.recorded], [B, b12, B, B])
  }
  // What every failed update from A to B leaves behind.
  const rolledBack = r => {
    assert.ok(r.code !== 0, 'exit status')
    assert.deepEqual(r.settings(), r.before)
    assert.equal(r.recorded, A)
    assert.equal(r.copy, 'copy A')
    assert.match(r.err, new RegExp('version pin restored to ' + a12))
    assert.deepEqual(adds(r), [B, A])
  }

  const pinnedTo = ref => ({ source: 'github', repo: 'waydefu/agent-skills', ref })

  const cases = {
    '1 update succeeds': async () => {
      const r = await run()
      assert.equal(r.code, 0, r.err)
      r.before.extraKnownMarketplaces[MARKET].source.ref = B
      assert.deepEqual(r.settings(), r.before)
      assert.equal(r.version, b12)
      assert.equal(r.recorded, B)
      assert.equal(r.copy, 'copy B')
      assert.deepEqual(adds(r), [B])
      assert.doesNotMatch(r.err, /pin/)
    },
    '2 marketplace add fails': async () => rolledBack(await run({ mode: 'add-fails' })),
    '3 plugin update fails': async () => {
      const r = await run({ mode: 'update-fails' })
      rolledBack(r)
      assert.equal(r.checkout, A)
      allAtB(await run({ again: r }))
    },
    '3b the old ref cannot be added again': async () => {
      const r = await run({ mode: 'readd-fails' })
      rolledBack(r)
      assert.match(r.err, new RegExp('marketplace checkout may still be at ' + b12 + ' .* until this script is run again'))
      allAtB(await run({ again: r }))
    },
    '3c settings.json cannot be restored': async () => {
      const r = await run({ mode: 'breaks-settings' })
      assert.ok(r.code !== 0)
      const line = r.err.split('\n').find(l => l.includes('could not restore the version pin')) ?? ''
      assert.ok(line.includes(r.file) && line.includes(A), r.err)
      assert.equal(read(r.file), '{ half')
      assert.equal(r.recorded, A)
    },
    '4 plugin update changes nothing': async () => {
      const r = await run({ mode: 'noop' })
      rolledBack(r)
      assert.match(r.err, new RegExp(`expected ${b12} .*${a12}.*not recorded as installed`))
    },
    '5 another key changed meanwhile survives': async () => {
      const r = await run({ mode: 'touches-settings' })
      r.before.theme = 'light'
      rolledBack(r)
    },
    '7a fresh install succeeds': async () => {
      const r = await run({ version: null })
      assert.equal(r.code, 0, r.err)
      assert.equal(r.recorded, B)
      assert.equal(r.copy, 'copy B')
    },
    '7b fresh install without the version': async () => {
      const r = await run({ version: null, mode: 'noop' })
      assert.ok(r.code !== 0, 'exit status')
      assert.match(r.err, new RegExp(`expected ${b12} .*none.*not recorded as installed`))
      assert.equal(r.recorded, null)
      assert.equal(r.copy, null)
    },
    '8 old source without ref': async () => {
      const r = await run({ mode: 'update-fails', source: { source: 'github', repo: 'waydefu/agent-skills' } })
      assert.ok(r.code !== 0)
      assert.deepEqual(r.settings(), r.before)
      assert.match(r.err, /version pin restored$/m)
      assert.deepEqual(adds(r), [B, undefined])
      assert.equal(r.checkout, 'default branch')
      assert.equal(r.recorded, A)
      allAtB(await run({ again: r }))
    },
    '9 already installed': async () => {
      const r = await run({ version: b12, source: { source: 'github', repo: 'waydefu/agent-skills', ref: B } })
      assert.equal(r.code, 0, r.err)
      assert.match(r.out, new RegExp('already installed at ' + b12))
      assert.deepEqual(r.calls.filter(c => /^plugin (marketplace|update|install)/.test(c)), [])
      assert.equal(r.recorded, B)
    },
  }
  Object.assign(cases, {
    '1b settings.json is replaced as a whole': async () => {
      const r = await run({ linked: true })
      allAtB(r)
      assert.ok(lstatSync(r.file).isSymbolicLink(), 'the link was replaced')
      assert.equal(statSync(r.file).mode & 0o777, 0o600)
      assert.notEqual(statSync(r.file).ino, r.inode, 'written in place')
      assert.deepEqual(readdirSync(join(r.home, 'dotfiles')), ['settings.json'])
    },
    '9b already installed, but pinned to another commit': async () => {
      const r = await run({ version: b12 })
      allAtB(r)
      assert.deepEqual(adds(r), [B])
    },
    '9c the same, but the marketplace cannot be added at first': async () => {
      const r = await run({ version: b12, mode: 'add-fails' })
      rolledBack(r)
      assert.equal(r.checkout, A)
      allAtB(await run({ again: r }))
    },
    '10 stopped after the update, before the check': async () => {
      const r = await run({ mode: 'list-fails-after-update' })
      assert.ok(r.code !== 0, 'exit status')
      assert.equal(r.version, b12)
      assert.equal(r.settings().extraKnownMarketplaces[MARKET].source.ref, B)
      assert.match(r.err, new RegExp(b12 + ' is installed, but this run did not finish'))
      assert.doesNotMatch(r.err, /version pin restored/)
      assert.equal(r.recorded, A)
      allAtB(await run({ again: r }))
    },
    '11 the installed version cannot be read at the start': async () => {
      const r = await run({ mode: 'list-fails' })
      assert.ok(r.code !== 0, 'exit status')
      assert.match(r.err, /claude plugin list failed; nothing installed/)
      assert.deepEqual(r.settings(), r.before)
      assert.deepEqual(adds(r), [])
    },
    '13 the pin was wrong already: back to the installed commit': async () => {
      const r = await run({ mode: 'update-fails', source: pinnedTo(B) })
      assert.ok(r.code !== 0, 'exit status')
      r.before.extraKnownMarketplaces[MARKET].source.ref = A
      assert.deepEqual(r.settings(), r.before)
      assert.deepEqual([r.checkout, r.version, r.recorded], [A, a12, A])
      assert.match(r.err, new RegExp('version pin restored to ' + a12))
      allAtB(await run({ again: r }))
    },
    '13b the same without a matching record: no false claim': async () => {
      const r = await run({ mode: 'update-fails', source: pinnedTo(B), record: B })
      assert.ok(r.code !== 0, 'exit status')
      assert.deepEqual(r.settings(), r.before)
      assert.doesNotMatch(r.err, /version pin restored/)
      assert.match(r.err, new RegExp(`back at ${b12} .* but ${a12} is installed`))
      allAtB(await run({ again: r }))
    },
    '13c only the pin to repair, with the new commit recorded: the old pin comes back': async () => {
      const r = await run({ version: b12, mode: 'add-fails', record: B })
      assert.ok(r.code !== 0, 'exit status')
      assert.deepEqual(r.settings(), r.before)
      allAtB(await run({ again: r }))
    },
    '14 --check offers the repair of a wrong pin': async () => {
      const r = await run({ version: b12, check: true })
      assert.equal(r.code, 0, r.err)
      assert.doesNotMatch(r.out, /^up to date$/m)
      assert.match(r.out, new RegExp(`^available: ${B} `, 'm'))
      assert.match(r.out, new RegExp(`^pin to repair: ${A}$`, 'm'))
      assert.deepEqual(r.settings(), r.before)
    },
    '14b --check with the right pin or no entry': async () => {
      for (const o of [{ source: pinnedTo(B) }, { source: undefined, entry: false }]) {
        const r = await run({ version: b12, check: true, ...o })
        assert.match(r.out, /^up to date$/m)
      }
    },
    '12 the first try to put the pin back is killed': async () => {
      const r = await run({ mode: 'restore-killed' })
      rolledBack(r)
      assert.ok(existsSync(join(r.home, 'fake.json.killed')), 'the first try was not killed')
    },
  })
  for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP']) cases[`6 ${signal} during plugin update`] = async () => {
    const r = await run({ mode: 'hangs', signal })
    rolledBack(r)
    assert.equal(r.left, false, 'the update was left running')
  }

  // Every case runs even after a failure, so that a red control shows each of them.
  let failed = 0
  for (const [name, test] of Object.entries(cases)) {
    try { await test(); console.log('ok   ' + name) } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message.split('\n').slice(0, 3).join(' | ')}`) }
  }
  if (failed) { console.log(`Installer: ${failed} of ${Object.keys(cases).length} cases failed`); process.exitCode = 1 } else console.log('Installer OK')
} finally { rmSync(root, { recursive: true, force: true }) }
