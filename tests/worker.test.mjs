import { expectedRoute } from './q4-expected.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { route } from '../router/route.mjs';
import { workerSlice, skillChecks } from '../router/worker.mjs';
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

// the whole classification is frozen: a changed audience is a decision, not a side effect
assert.deepStrictEqual(Object.fromEntries(Object.entries(registry).map(([id, e]) => [id, e.audience])), rd('./fixtures/worker-slice/audience.json'));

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

// phases are route()'s own, including the review grouping of fiction
const P = ['discover', 'design', 'diagnose', 'implement', 'review', 'verify'];
const ro = { risk: 'low', size: 'single', budget: 'normal' };
const tasks = [t, planTask, { ...ro, kind: 'review', reviewScope: 'fiction' }, { ...ro, kind: 'review', reviewScope: 'mixed' }, { ...ro, kind: 'audit' },
  { ...ro, kind: 'audit', exhaustiveAudit: true }, { ...ro, kind: 'fiction', writes: true }, { ...ro, kind: 'repository-scout' }, { ...ro, kind: 'web-design', writes: true },
  { ...ro, kind: 'gate', propertyTesting: true }, { ...ro, kind: 'bug', writes: false }, { ...ro, kind: 'bug', variantRisk: true }, { ...ro, kind: 'bug', variantRisk: true, rootCauseConfirmed: true }];
const emitted = new Set();
for (const task of tasks) {
  const d = route(task);
  for (const phase of P) {
    const want = d.phases.filter(p => p.phase === phase).flatMap(p => [p.primary, ...p.support]).filter(id => !controllers.includes(id));
    const o = workerSlice({ phase, writes: false, risk: 'low', size: 'single', task }, registry);
    assert.deepStrictEqual(o.skills, want, task.kind + ' ' + phase);
    for (const id of o.skills) for (const c of skillChecks[id] ?? []) if (d.checks.includes(c)) emitted.add(id + ' ' + c);
  }
}
assert.deepStrictEqual(workerSlice({ phase: 'review', writes: false, ...{ risk: 'low', size: 'single' }, task: tasks[2] }, registry).skills, ['fiction-prose-craft']);
// every check in the table is really emitted by route() itself (not added by the slice) with its skill, so a renamed check cannot vanish silently
for (const [id, list] of Object.entries(skillChecks)) for (const c of list) assert.ok(emitted.has(id + ' ' + c), 'stale check: ' + id + ' ' + c);
// a read-only diagnosis worker is told to stop before writing
assert.ok(workerSlice({ phase: 'diagnose', writes: false, risk: 'low', size: 'single' }, registry).checks.includes('diagnosis-only-stop-before-write'));
assert.ok(workerSlice({ phase: 'diagnose', writes: false, risk: 'low', size: 'single', task: t }, registry).checks.includes('diagnosis-only-stop-before-write'));
assert.ok(!workerSlice({ phase: 'diagnose', writes: true, risk: 'low', size: 'single', task: t }, registry).checks.includes('diagnosis-only-stop-before-write'));
assert.equal(Object.values(skillChecks).flat().length, 16, 'a check was added to or dropped from the table: update this count on purpose');
// ponytail travels with its mode
assert.equal(workerSlice({ phase: 'implement', writes: true, risk: 'low', size: 'single', task: { ...t, mode: 'ultra' } }, registry).mode, 'ultra');
assert.equal(workerSlice({ phase: 'implement', writes: true, risk: 'medium', size: 'large', task: { ...t, size: 'single' } }, registry).mode, 'lite');
const modeOf = (risk, size) => workerSlice({ phase: 'implement', writes: true, risk, size }, registry).mode;
assert.deepStrictEqual([modeOf('medium', 'single'), modeOf('high', 'single'), modeOf('medium', 'large')], ['lite', 'full', 'full']);
assert.equal(workerSlice({ phase: 'review', writes: false, risk: 'low', size: 'single' }, registry).mode, null);

// (4) a registry entry without audience fails
for (const id of Object.keys(registry)) assert.ok(['controller', 'worker', 'both'].includes(registry[id].audience), 'audience missing: ' + id);
const broken = structuredClone(registry); delete broken['ponytail-debt'].audience;
assert.throws(() => workerSlice(cases[0], broken), /without valid audience: ponytail-debt/);

for (const bad of [{}, [], null]) assert.throws(() => workerSlice(cases[0], bad), /Expected registry/);
const short = structuredClone(registry); delete short.ponytail;
assert.throws(() => workerSlice({ phase: 'implement', writes: true, risk: 'low', size: 'single' }, short), /Skill not in registry: ponytail/);

// (5) Compare the entire route against the frozen corpus plus explicit deltas.
const q = new URL('./fixtures/q4-unchecked-scope/', import.meta.url);
const qc = JSON.parse(readFileSync(new URL('cases.json', q), 'utf8')), qb = JSON.parse(readFileSync(new URL('before.json', q), 'utf8'));
qc.forEach((c, i) => {
  const expect = expectedRoute(c, qb[i].output);
  assert.equal(JSON.stringify(route(c.facts)), JSON.stringify(expect), c.name);
});

// (6) invalid phase, unknown key, wrong type: stderr message and exit 2
for (const bad of ['{"phase":"plan","writes":true,"risk":"low","size":"single"}', '{"phase":"review","writes":true,"risk":"low","size":"single","x":1}', '{"phase":"review","writes":"yes","risk":"low","size":"single"}', '{"phase":"review","writes":true,"risk":"normal","size":"single"}', '{"phase":"review","writes":true,"risk":"low","size":"huge"}', '{"phase":"review","writes":true,"risk":"low","size":"single","task":[]}', 'not json']) {
  const r = cli(bad);
  assert.equal(r.status, 2, bad); assert.ok(r.stderr.length > 0 && r.stdout === '', bad);
}

// (7) CLI output carries contract 2 and advisoryOnly
const ok = cli('{"phase":"implement","writes":true,"risk":"high","size":"single"}');
assert.equal(ok.status, 0);
const out = JSON.parse(ok.stdout);
assert.equal(out.contract, 2); assert.equal(out.advisoryOnly, true); assert.equal(out.source, 'phase-default');
assert.deepStrictEqual(out, workerSlice({ phase: 'implement', writes: true, risk: 'high', size: 'single' }, registry));

for (const operation of ['local-edit', 'rename']) {
  const tooling = { operation };
  assert.throws(() => route({ ...ro, kind: 'lookup', risk: 'high', tooling }), /read-only/);
  assert.ok(route({ ...ro, kind: 'edit', tooling }).tooling);
}
const ci = route({ ...ro, kind: 'ci', writes: false });
assert.deepEqual(ci.phases.map(p => p.phase), ['diagnose', 'verify']);
assert.ok(ci.phases[0].support.includes('safe-git-ci-discipline'));
assert.ok(ci.checks.includes('diagnosis-only-stop-before-write'));
for (const task of [{ ...ro, kind: 'lookup' }, { ...ro, kind: 'review', writes: false }, t]) {
  const result = cli(JSON.stringify({ phase: 'implement', writes: true, risk: 'high', size: 'single', task }));
  assert.equal(result.status, 2);
  assert.match(result.stderr, /re-route/);
}
const ciTask = {...ro, kind:'ci'};
const diagnosticWorker = workerSlice({risk:'low', size:'single', phase:'diagnose', writes:false, task:ciTask}, registry);
assert.ok(diagnosticWorker.skills.includes('safe-git-ci-discipline'));
assert.ok(diagnosticWorker.checks.includes('diagnosis-only-stop-before-write'));
assert.throws(() => workerSlice({risk:'low', size:'single', phase:'implement', writes:true, task:ciTask}, registry), /read-only/);
console.log(`worker ok: ${cases.length} default cases, ${qc.length} route contracts, CI boundaries`);
