// Keep the historical snapshots immutable. Only these explicit contract changes
// are allowed in either the router or worker comparison.
const added = new Set(['review', 'audit', 'feedback', 'repository-scout']);
export function expectedRoute(c, baseline) {
  const expected = structuredClone(baseline);
  if (added.has(c.facts.kind) && c.facts.exhaustiveAudit !== true)
    expected.checks.push('report-unchecked-scope');
  if (c.name === 'ci default') {
    expected.phases = [
      {phase:'diagnose', primary:'evidence-first-debugging', support:['safe-git-ci-discipline']},
      {phase:'verify', primary:'verification-integrity', support:[]}
    ];
    expected.checks.splice(2, 0, 'diagnosis-only-stop-before-write');
  }
  return expected;
}
