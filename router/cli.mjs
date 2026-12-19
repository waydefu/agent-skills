import { route } from './route.mjs';
try {
  if (process.argv.length !== 3) throw new Error("Usage: node router/cli.mjs '<JSON task facts>'");
  console.log(JSON.stringify(route(JSON.parse(process.argv[2])), null, 2));
} catch (err) {
  console.error(err.message);
  process.exitCode = 2;
}
