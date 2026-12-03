import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { labelPlan } from '../skills/repository-governance-bootstrap/scripts/governance-core.mjs';
const args=process.argv.slice(2);
const usage='Usage: node scripts/labels.mjs --repo owner/name [--apply]';
if(!(args.length===2||args.length===3)||args[0]!=='--repo'||! /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(args[1])||args[1].split('/').some(s=>s==='.'||s==='..')||(args.length===3&&args[2]!=='--apply')){console.error(usage);process.exit(2);}
const repo=args[1],apply=args[2]==='--apply';
function gh(argv){
 const result=spawnSync('gh',argv,{encoding:'utf8',shell:false,timeout:30000,maxBuffer:8*1024*1024});
 if(result.error||result.status!==0)throw Error('gh operation failed; check authentication, repo permissions and current state. Prior successful changes may remain.');
 return result.stdout;
}
try{
 const dictionary=JSON.parse(readFileSync(new URL('../governance/labels.json',import.meta.url),'utf8'));
 const pages=JSON.parse(gh(['api','--hostname','github.com','--paginate','--slurp','repos/'+repo+'/labels?per_page=100']));
 if(!Array.isArray(pages)||pages.some(p=>!Array.isArray(p)))throw Error('unexpected pagination response');
 const plan=labelPlan(dictionary,pages.flat());
 console.log(JSON.stringify({repo,apply,plan},null,2));
 if(apply){
  for(const x of plan.create)gh(['label','create',x.name,'--repo','github.com/'+repo,'--color',x.color,'--description',x.description]);
  for(const x of plan.update)gh(['label','edit',x.name,'--repo','github.com/'+repo,'--color',x.color,'--description',x.description]);
  const remaining=labelPlan(dictionary,JSON.parse(gh(['api','--hostname','github.com','--paginate','--slurp','repos/'+repo+'/labels?per_page=100'])).flat());
  if(remaining.create.length||remaining.update.length)throw Error('label drift after apply');
  console.log('Label sync verified; unmanaged labels preserved.');
 }else console.log('Preview only; no changes.');
}catch(e){console.error(e.message);process.exitCode=1;}
