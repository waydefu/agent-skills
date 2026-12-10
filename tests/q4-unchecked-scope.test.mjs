import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { route } from '../router/route.mjs';
const dir = new URL('./fixtures/q4-unchecked-scope/', import.meta.url);
const cases = JSON.parse(readFileSync(new URL('cases.json', dir), 'utf8'));
const before = JSON.parse(readFileSync(new URL('before.json', dir), 'utf8'));
const ID = 'report-unchecked-scope';
const added = new Set(['review', 'audit', 'feedback', 'repository-scout']);
assert.ok(cases.length >= 40 && before.length === cases.length);
let gained = 0;
cases.forEach((c, i) => {
  assert.equal(before[i].name, c.name);
  const now = route(c.facts);
  const old = before[i].output;
  const expect = structuredClone(old);
  if (added.has(c.facts.kind) && c.facts.exhaustiveAudit !== true) { expect.checks.push(ID); gained++; }
  assert.deepStrictEqual(now, expect, c.name);
  assert.equal(now.checks.includes(ID), expect.checks.includes(ID), c.name);
});
assert.ok(gained >= 15);
console.log(`q4-unchecked-scope ok: ${cases.length} cases, ${gained} gained ${ID}`);
