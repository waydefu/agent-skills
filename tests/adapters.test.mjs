import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {hookPayload,inject} from '../hooks/core.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const bootstrap=read('../hooks/bootstrap.txt').trim(),worker=read('../hooks/worker.txt').trim();
function adapterCases(hookPayload,inject,bootstrap,worker){let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch");n++;};for(const h of ["claude","codex","muse"]){const x=hookPayload(h,"SessionStart",bootstrap);eq(h==="muse"?x.additionalContext:x.hookSpecificOutput.additionalContext,bootstrap);}eq(hookPayload("claude","SubagentStart",worker).hookSpecificOutput.additionalContext,worker);for(const v of [1,2]){const m=v===1?[{info:{role:"user",id:"msg_base",sessionID:"ses_base"},parts:[{type:"text",text:"hi"}]}]:[{role:"user",content:[{type:"text",text:"hi"}]}];eq(inject(m,bootstrap,v),true);eq(inject(m,bootstrap,v),false);eq((v===1?m[0].parts:m[0].content).length,2);eq(inject([],bootstrap,v),false);}for(const args of [["bad","SessionStart",bootstrap],["claude","bad",bootstrap],["claude","SessionStart","x".repeat(1201)]]){let bad=false;try{hookPayload(...args)}catch(e){bad=e instanceof TypeError}eq(bad,true);}return n;}
console.log('PASS: '+adapterCases(hookPayload,inject,bootstrap,worker)+' adapter core assertions');
const registry=JSON.parse(read('../router/registry.json'));
for(const [id,v] of Object.entries(registry)){if(!read('../'+v.path).includes('name: '+id))throw Error('missing skill '+id);}
for(const p of ['.claude-plugin/plugin.json','.codex-plugin/plugin.json','.antigravity-plugin/plugin.json','.muse-plugin/plugin.json']){const m=JSON.parse(read('../'+p));if(m.name!=='agent-skills'||m.version!=='0.2.0')throw Error(p);}
console.log('PASS: local paths and manifest identities');

 // Exercise the actual command entry, not only its pure helper.
 const hook=fileURLToPath(new URL('../hooks/session-start.mjs',import.meta.url));
 const run=(host,event)=>spawnSync(process.execPath,[hook,host,event],{encoding:'utf8',timeout:5000,cwd:fileURLToPath(new URL('../tests/',import.meta.url)),input:'{}'});
 assert.match(bootstrap,/explicitly load agent-router/);
 assert.match(bootstrap,/use it directly/);
 assert.match(bootstrap,/Do not restart the router solely for that review/);
 const explicitReview=read('../'+registry['review-work'].path);
 assert.match(explicitReview,/Direct technical review/);
 assert.match(explicitReview,/Do not edit files, post reviews, push or merge/);
 assert.match(explicitReview,/required router or reviewer remains binding/);
 assert.match(bootstrap,/PR\/diff review.*bug diagnosis.*fiction\/mixed review/);
 assert.match(bootstrap,/simple lookup, skip the router/);
 assert.match(bootstrap,/read-only review or diagnosis, do not edit/);
 assert.match(bootstrap,/skills\/agent-router\/SKILL\.md/);
 assert.match(bootstrap,/docs\/dynamic-routing\.md/);
 assert.ok(bootstrap.length<=1200);
 for(const host of ['claude','codex','muse']){
   for(const event of ['SessionStart','SubagentStart']){
     const result=run(host,event),context=event==='SessionStart'?bootstrap:worker;
     assert.equal(result.status,0,result.stderr);
     assert.equal(result.stderr,'');
     assert.deepEqual(JSON.parse(result.stdout),hookPayload(host,event,context));
   }
 }
 for(const [host,event] of [['unknown','SessionStart'],['claude','unknown']]){
   const result=run(host,event);
   assert.equal(result.status,1);
   assert.equal(result.stdout,'');
   assert.match(result.stderr,/agent-skills hook:/);
 }
 assert.notEqual(worker,bootstrap);
 console.log('PASS: actual Node hook entry, controller/worker payload and negative cases; live host NOT_RUN');
