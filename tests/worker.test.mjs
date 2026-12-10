import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { route } from '../router/route.mjs';
import { workerSlice } from '../router/worker.mjs';
const rd = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const registry = rd('../router/registry.json');
const cases = rd('./fixtures/worker-slice/cases.json');
const expected = rd('./fixtures/worker-slice/expected.json');
const controllers = Object.keys(registry).filter(id => registry[id].audience === 'controller');
const cli = (arg) => spawnSync(process.execPath, [new URL('../router/worker-cli.mjs', import.meta.url).pathname, arg], { encoding: 'utf8' });

// (1) all 108 default combinations equal the frozen expectation
assert.equal(cases.length, 108);
cases.forEach((c, i) => assert.deepStrictEqual(workerSlice(c, registry), expected[i], JSON.stringify(c)));

// (2) no controller entry in any output, with or without task; the four coordinators are controller
for (const id of ['review-work', 'design-and-plan', 'execute-plan']) assert.equal(registry[id].audience, 'controller', id);
assert.ok(!('agent-router' in registry) || registry['agent-router'].audience === 'controller');
const planTask = { kind: 'feature', risk: 'high', size: 'large', budget: 'ample', writes: true, ambiguous: true, reviewRequired: true, reviewAvailable: true };
const outputs = [...cases.map(c => workerSlice(c, registry))];
for (const phase of ['discover', 'design', 'diagnose', 'implement', 'review', 'verify']) outputs.push(workerSlice({ phase, writes: true, risk: 'high', size: 'large', task: planTask }, registry));
for (const o of outputs) for (const id of o.skills) assert.ok(!controllers.includes(id), 'controller leaked: ' + id);
assert.ok(route(planTask).skills.includes('design-and-plan'), 'task really selects a controller skill');

// (3) with task: subset of route(task).skills, restricted to the phase (plus verify for a writer)
const t = { kind: 'bug', risk: 'medium', size: 'multi', budget: 'normal', writes: true };
const all = route(t).skills;
for (const phase of ['diagnose', 'implement', 'verify', 'review']) {
  const o = workerSlice({ phase, writes: true, risk: 'medium', size: 'multi', task: t }, registry);
  assert.equal(o.source, 'task');
  for (const id of o.skills) assert.ok(all.includes(id), id);
}
assert.deepStrictEqual(workerSlice({ phase: 'diagnose', writes: false, risk: 'medium', size: 'multi', task: t }, registry).skills, ['evidence-first-debugging']);
assert.deepStrictEqual(workerSlice({ phase: 'diagnose', writes: true, risk: 'medium', size: 'multi', task: t }, registry).skills, ['evidence-first-debugging', 'verification-integrity']);

// (4) a registry entry without audience fails
for (const id of Object.keys(registry)) assert.ok(['controller', 'worker', 'both'].includes(registry[id].audience), 'audience missing: ' + id);
const broken = structuredClone(registry); delete broken['ponytail-gain'].audience;
assert.throws(() => workerSlice(cases[0], broken), /without valid audience: ponytail-gain/);

// (5) route() is unchanged on the Q4 fixture cases (same-case comparison; the slice adds a function and a field only)
const q = new URL('./fixtures/q4-unchecked-scope/', import.meta.url);
const qc = JSON.parse(readFileSync(new URL('cases.json', q), 'utf8')), qb = JSON.parse(readFileSync(new URL('before.json', q), 'utf8'));
const added = new Set(['review', 'audit', 'feedback', 'repository-scout']);
qc.forEach((c, i) => {
  const expect = structuredClone(qb[i].output);
  if (added.has(c.facts.kind) && c.facts.exhaustiveAudit !== true) expect.checks.push('report-unchecked-scope');
  assert.equal(JSON.stringify(route(c.facts)), JSON.stringify(expect), c.name);
});

// (6) invalid phase, unknown key, wrong type: stderr message and exit 2
for (const bad of ['{"phase":"plan","writes":true,"risk":"low","size":"single"}', '{"phase":"review","writes":true,"risk":"low","size":"single","x":1}', '{"phase":"review","writes":"yes","risk":"low","size":"single"}', 'not json']) {
  const r = cli(bad);
  assert.equal(r.status, 2, bad); assert.ok(r.stderr.length > 0 && r.stdout === '', bad);
}

// (7) CLI output carries contract 2 and advisoryOnly
const ok = cli('{"phase":"implement","writes":true,"risk":"high","size":"single"}');
assert.equal(ok.status, 0);
const out = JSON.parse(ok.stdout);
assert.equal(out.contract, 2); assert.equal(out.advisoryOnly, true); assert.equal(out.source, 'phase-default');
assert.deepStrictEqual(out, workerSlice({ phase: 'implement', writes: true, risk: 'high', size: 'single' }, registry));
console.log(`worker ok: ${cases.length} default cases, ${qc.length} route cases unchanged, 7 checks`);
