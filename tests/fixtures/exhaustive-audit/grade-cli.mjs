// Usage: node grade-cli.mjs < ledger.json
// Exit 0: pass (every planted defect confirmed, grouped and classed; no control flagged; coverage complete; verdict NOT-READY). Exit 1: fail. Exit 2: invalid input.
import { readFileSync } from 'node:fs';
import { grade } from './grade.mjs';
import { verdict } from '../../../skills/exhaustive-audit/scripts/ledger.mjs';
try{
  const key=JSON.parse(readFileSync(new URL('./expected.json',import.meta.url),'utf8'));
  const ledger=JSON.parse(readFileSync(0,'utf8'));
  const g=grade(ledger,key);
  console.log(JSON.stringify({...g,verdict:verdict(ledger).verdict},null,2));
  process.exitCode=g.pass?0:1;
}catch(e){console.error(e.message);process.exitCode=2;}
