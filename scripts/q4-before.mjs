// Regenerates tests/fixtures/q4-unchecked-scope/before.json from the router at the current checkout.
// Committed output was generated at base 601d5e7 (before report-unchecked-scope existed).
import { readFileSync, writeFileSync } from 'node:fs';
import { route } from '../router/route.mjs';
const dir = new URL('../tests/fixtures/q4-unchecked-scope/', import.meta.url);
const cases = JSON.parse(readFileSync(new URL('cases.json', dir), 'utf8'));
const out = cases.map(c => ({ name: c.name, output: route(c.facts) }));
writeFileSync(new URL('before.json', dir), JSON.stringify(out, null, 2) + '\n');
console.log('wrote', out.length, 'cases');
