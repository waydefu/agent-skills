import { readFileSync } from 'node:fs';
import { workerSlice } from './worker.mjs';
try {
  if (process.argv.length !== 3) throw new Error("Usage: node router/worker-cli.mjs '<JSON worker facts>'");
  const registry = JSON.parse(readFileSync(new URL('./registry.json', import.meta.url), 'utf8'));
  console.log(JSON.stringify(workerSlice(JSON.parse(process.argv[2]), registry), null, 2));
} catch (err) {
  console.error(err.message);
  process.exitCode = 2;
}
