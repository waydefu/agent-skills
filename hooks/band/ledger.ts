import type { EngineInterface } from 'claude-code'

// The host has no exclusive create or rename. Keep ledger contents in the host
// file API, passing only paths to Node. A lock directory also holds the staged
// file so a crash cannot truncate the ledger. Never steal a live writer's lock: a lock left by a writer that
// died (Termux killed, a hard reset) is older than any live write, which takes milliseconds, and is cleared.
export const transaction = `
const fs = require('node:fs'), path = require('node:path')
const [file, action] = process.argv.slice(1)
const lock = file + '.lock', stage = path.join(lock, 'next'), STALE_MS = 30000
const age = p => Date.now() - fs.lstatSync(p).mtimeMs
if (action === 'begin') {
  fs.mkdirSync(path.dirname(file), {recursive:true})
  for (let i = 0; ; i++) {
    try { fs.mkdirSync(lock, {mode:0o700}); break }
    catch (e) {
      if (e.code !== 'EEXIST' || i >= 80) throw e
      // A dead writer's lock: move it aside first, so two writers that both find it stale cannot both clear it,
      // and put it back if what was moved turns out to be a fresh lock taken in between.
      let stale = false
      try { stale = age(lock) > STALE_MS } catch {}
      if (stale) {
        const aside = lock + '.stale-' + process.pid + '-' + Date.now()
        try {
          fs.renameSync(lock, aside)
          if (age(aside) > STALE_MS) fs.rmSync(aside, {recursive:true, force:true})
          else try { fs.renameSync(aside, lock) } catch { fs.rmSync(aside, {recursive:true, force:true}) }
        } catch {}
        continue
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25)
    }
  }
  try { fs.lstatSync(file); console.log('existing') }
  catch (e) {
    if (e.code !== 'ENOENT') { fs.rmdirSync(lock); throw e }
    console.log('missing')
  }
} else {
  try { if (action === 'commit') fs.renameSync(stage, file) }
  finally { fs.rmSync(stage, {force:true}); fs.rmdirSync(lock) }
}
`

// Where no node runs (a host without Node on PATH), the ledger is written as before the lock: straight through
// the host file API, read first and never started over unless the file is really missing.
async function replaceWithoutNode($: EngineInterface, file: string, merge: (old: string) => string) {
  let old = ''
  try {
    old = await $.fs.read(file)
  } catch (error) {
    const slash = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\'))
    const entries = await $.fs.list(file.slice(0, slash)).catch(() => [])
    if (entries.some(f => f.name === file.slice(slash + 1))) throw error
  }
  await $.fs.write(file, merge(old))
}

export async function replaceLedger($: EngineInterface, file: string, merge: (old: string) => string) {
  const run = async (action: string) => {
    const result = await $.process.run(['node', '-e', transaction, file, action])
    if (result.exitCode !== 0) throw new Error('Ledger transaction failed')
    return result.stdout.trim()
  }
  let state: string
  try {
    state = await run('begin')
  } catch (error) {
    // Only where node itself does not run is the lock skipped; a lock held or a permission refused stands.
    const node = await $.process.run(['node', '--version']).catch(() => undefined)
    if (node?.exitCode !== 0) return replaceWithoutNode($, file, merge)
    throw error
  }
  try {
    if (state !== 'missing' && state !== 'existing') throw new Error('Unknown ledger state')
    const old = state === 'missing' ? '' : await $.fs.read(file)
    await $.fs.write(file + '.lock/next', merge(old))
  } catch (error) {
    await run('abort')
    throw error
  }
  await run('commit')
}
