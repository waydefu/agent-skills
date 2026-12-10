// Writes tests/fixtures/q4-unchecked-scope/before.json. Valid only with the router at base 601d5e7,
// before report-unchecked-scope existed; it refuses to overwrite the frozen baseline from a later router.
import { readFileSync, writeFileSync } from 'node:fs';
import { route } from '../router/route.mjs';
const dir = new URL('../tests/fixtures/q4-unchecked-scope/', import.meta.url);
const cases = JSON.parse(readFileSync(new URL('cases.json', dir), 'utf8'));
const out = cases.map(c => ({ name: c.name, output: route(c.facts) }));
if (out.some(o => o.output.checks.includes('report-unchecked-scope'))) {
  console.error('q4-before: this router already adds report-unchecked-scope; run it on a 601d5e7 checkout');
  process.exit(2);
}
writeFileSync(new URL('before.json', dir), JSON.stringify(out, null, 2) + '\n');
console.log('wrote', out.length, 'cases');
