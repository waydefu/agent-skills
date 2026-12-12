// CI uses Node 22. Older supported hosts run the same helpers in claude plugin test.
import assert from 'node:assert/strict'
import * as mod from 'node:module'
import { readFileSync } from 'node:fs'
if (!mod.stripTypeScriptTypes) {
  console.log('Band helper tests need Node 22.13+')
  process.exit(0)
}
const source = name => mod.stripTypeScriptTypes(readFileSync(new URL('../hooks/band/' + name + '.ts', import.meta.url), 'utf8'))
const url = text => 'data:text/javascript;base64,' + Buffer.from(text).toString('base64')
const board = url(source('board'))
const { tasksFrom } = await import(board)
const m = await import(url(source('metrics').replace("'./board'", "'" + board + "'")))
assert.equal(m.isTestCommand('echo "npm test"'), false)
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
console.log('Band metrics OK')

const { replaceLedger } = await import(url(source('ledger')))
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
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
  for (const op of ['read','write']) {
    const broken = {...host,fs:{...host.fs,[op]:async()=>{throw Error('I/O error')}}}
    await assert.rejects(replaceLedger(broken,file,()=>''),/I\/O error/)
    assert.equal(await host.fs.read(file),both)
  }
} finally { await rm(dir,{recursive:true,force:true}) }
