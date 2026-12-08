// The task band's skill menu comes from skills/*/SKILL.md metadata through a generated catalog.
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { OUT, catalogOf, metadataOf, render } from '../scripts/build-catalog.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const skills = path.join(root, 'skills')
const catalog = catalogOf(skills)

// Every skill directory is in the menu, once, and the committed catalog is what the metadata builds.
const dirs = readdirSync(skills, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort()
assert.deepEqual(catalog.map(s => s.id), dirs)
assert.equal(readFileSync(OUT, 'utf8'), render(catalog), 'hooks/band/catalog.ts is out of date: run node scripts/build-catalog.mjs')

// Names fit the band and do not collide; the review and audit buttons keep the labels the band had.
for (const s of catalog) assert.ok([...s.zh].length <= 8, `${s.id}: zh longer than 8 characters`)
assert.equal(new Set(catalog.map(s => s.zh)).size, catalog.length, 'two skills share a Chinese name')
assert.equal(catalog.find(s => s.id === 'ponytail-review')?.zh, '審查')
assert.equal(catalog.find(s => s.id === 'ponytail-audit')?.zh, '稽核')
assert.equal(new Set(catalog.map(s => s.category)).size, 8)

// Existing metadata keys survive next to the new ones.
assert.equal(metadataOf(readFileSync(path.join(skills, 'verification-integrity/SKILL.md'), 'utf8')).version, '0.1.1')

// Must go red: a skill without its Chinese name, and an unknown invoke value.
const tmp = mkdtempSync(path.join(tmpdir(), 'catalog-'))
try {
  cpSync(path.join(skills, 'review-work'), path.join(tmp, 'review-work'), { recursive: true })
  const p = path.join(tmp, 'review-work/SKILL.md')
  const text = readFileSync(p, 'utf8')
  writeFileSync(p, text.replace(/^  zh: .*\n/m, ''))
  assert.throws(() => catalogOf(tmp), /metadata\.zh missing/)
  writeFileSync(p, text.replace(/^(  category: .*)$/m, '$1\n  invoke: "maybe"'))
  assert.throws(() => catalogOf(tmp), /invoke must be/)
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
console.log(`skill catalog OK (${catalog.length} skills)`)
