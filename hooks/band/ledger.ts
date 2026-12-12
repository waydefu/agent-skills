import type { EngineInterface } from 'claude-code'

// The host has no exclusive create or rename. Keep ledger contents in the host
// file API, passing only paths to Node. A lock directory also holds the staged
// file so a crash cannot truncate the ledger. Never steal a live writer's lock.
export const transaction = `
const fs = require('node:fs'), path = require('node:path')
const [file, action] = process.argv.slice(1)
const lock = file + '.lock', stage = path.join(lock, 'next')
if (action === 'begin') {
  fs.mkdirSync(path.dirname(file), {recursive:true})
  for (let i = 0; ; i++) {
    try { fs.mkdirSync(lock, {mode:0o700}); break }
    catch (e) {
      if (e.code !== 'EEXIST' || i >= 80) throw e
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

export async function replaceLedger($: EngineInterface, file: string, merge: (old: string) => string) {
  const run = async (action: string) => {
    const result = await $.process.run(['node', '-e', transaction, file, action])
    if (result.exitCode !== 0) throw new Error('Ledger transaction failed')
    return result.stdout.trim()
  }
  const state = await run('begin')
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
