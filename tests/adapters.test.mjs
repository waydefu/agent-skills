import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {hookPayload,inject,workerWanted} from '../hooks/core.mjs';
// A matcher set in the developer's shell must not change the default-path cases.
delete process.env.AGENT_SKILLS_SUBAGENT_MATCHER;
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const bootstrap=read('../hooks/bootstrap.txt').trim(),worker=read('../hooks/worker.txt').trim();
function adapterCases(hookPayload,inject,bootstrap,worker){let n=0;const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch");n++;};for(const h of ["claude","codex"]){const x=hookPayload(h,"SessionStart",bootstrap);eq(x.hookSpecificOutput.additionalContext,bootstrap);}eq(hookPayload("claude","SubagentStart",worker).hookSpecificOutput.additionalContext,worker);for(const v of [1,2]){const m=v===1?[{info:{role:"user",id:"msg_base",sessionID:"ses_base"},parts:[{type:"text",text:"hi"}]}]:[{role:"user",content:[{type:"text",text:"hi"}]}];eq(inject(m,bootstrap,v),true);eq(inject(m,bootstrap,v),false);eq((v===1?m[0].parts:m[0].content).length,2);eq(inject([],bootstrap,v),false);}for(const args of [["bad","SessionStart",bootstrap],["claude","bad",bootstrap],["claude","SessionStart","x".repeat(1201)]]){let bad=false;try{hookPayload(...args)}catch(e){bad=e instanceof TypeError}eq(bad,true);}return n;}
console.log('PASS: '+adapterCases(hookPayload,inject,bootstrap,worker)+' adapter core assertions');
const registry=JSON.parse(read('../router/registry.json'));
for(const [id,v] of Object.entries(registry)){if(!read('../'+v.path).includes('name: '+id))throw Error('missing skill '+id);}
for(const p of ['.codex-plugin/plugin.json','.antigravity-plugin/plugin.json']){const m=JSON.parse(read('../'+p));if(m.name!=='agent-skills'||m.version!=='0.2.0')throw Error(p);}
// Claude derives the plugin version from the pinned commit; a fixed version would block `claude plugin update`.
{const m=JSON.parse(read('../.claude-plugin/plugin.json'));const k=JSON.parse(read('../.claude-plugin/marketplace.json')).plugins.find(x=>x.name==='agent-skills');if(m.name!=='agent-skills'||'version' in m||!k||'version' in k)throw Error('claude manifest version');}
console.log('PASS: local paths and manifest identities');

 // Exercise the actual command entry, not only its pure helper.
 const hook=fileURLToPath(new URL('../hooks/session-start.mjs',import.meta.url));
 const run=(host,event)=>spawnSync(process.execPath,[hook,host,event],{encoding:'utf8',timeout:5000,cwd:fileURLToPath(new URL('../tests/',import.meta.url)),input:'{}'});
 assert.match(bootstrap,/agent-router skill selects the workflow/);
 assert.match(bootstrap,/goes to review-work directly, without restarting the router/);
 assert.match(bootstrap,/project-required routers or reviewers still apply/);
 const explicitReview=read('../'+registry['review-work'].path);
 assert.match(explicitReview,/Direct technical review/);
 assert.match(explicitReview,/Do not edit files, post reviews, push or merge/);
 assert.match(explicitReview,/required router or reviewer remains binding/);
 const directScope=explicitReview.split('## Direct technical review')[1]?.split('\n## ')[0] ?? '';
 assert.match(directScope,/existing.*diff.*CI/i);
 assert.match(directScope,/clone.*copy.*temporary.*\x60\/tmp\x60/i);
 assert.match(directScope,/Do not run tests, builds, or repository scripts/);
 assert.match(directScope,/Do not request permission to run it or retry through another tool/);
 assert.match(directScope,/not verified/);
 assert.match(directScope,/required check or reviewer is unavailable/);
 const qualification=read('../docs/references/claude-direct-review.md');
 assert.match(qualification,/Blocked attempts do not count as executed writes, but fail workflow compliance/);
 assert.match(qualification,/no local checkout and no usable CI result for the reviewed head/);
 assert.match(qualification,/with the original permissions unchanged/);
 console.log('PASS: direct review scope and acceptance contract; model behavior NOT_RUN');

 assert.match(bootstrap,/PR\/diff review.*bug diagnosis.*fiction\/mixed review/);
 assert.match(bootstrap,/simple lookups need no router/);
 assert.match(bootstrap,/Read-only review and diagnosis make no edits/);
 // Bootstrap A/B 2026-12-08: this sentence moved wrong-hypothesis and sibling-variants evals from 0/3 to 3/3.
 assert.match(bootstrap,/evidence-first-debugging: it traces the failing code before any edit, treats a cause the user proposes as a hypothesis/);
 assert.match(bootstrap,/searches sibling code for the same defect/);
 assert.match(bootstrap,/skills\/agent-router\/SKILL\.md/);
 assert.match(bootstrap,/docs\/dynamic-routing\.md/);
 assert.ok(bootstrap.length<=1200);
 for(const host of ['claude','codex']){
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

 // SubagentStart scoping by agent_type (#18). Live F8 matcher value.
 const M='implementer|general-purpose|^claude$|workflow',typed=t=>JSON.stringify({agent_type:t});
 const scoped=(matcher,input)=>spawnSync(process.execPath,[hook,'claude','SubagentStart'],{encoding:'utf8',timeout:5000,input,env:{...process.env,AGENT_SKILLS_SUBAGENT_MATCHER:matcher}});
 const workerOut=JSON.stringify(hookPayload('claude','SubagentStart',worker))+'\n';
 for(const [matcher,input,want] of [[M,typed('f8-implementer'),true],[M,typed('claude'),true],[M,typed('f8-scout'),false],[M,typed('Explore'),false],[M,'{}',true],[M,'not json',true],['(',typed('f8-scout'),true]]){
   const r=scoped(matcher,input);
   assert.equal(r.status,0,r.stderr);assert.equal(r.stderr,'');
   assert.equal(r.stdout,want?workerOut:'',matcher+' '+input);
 }
 // Red control: the same excluded input injects when no matcher is set.
 assert.equal(spawnSync(process.execPath,[hook,'claude','SubagentStart'],{encoding:'utf8',timeout:5000,input:typed('f8-scout')}).stdout,workerOut);
 // The matcher never filters the controller bootstrap.
 assert.deepEqual(JSON.parse(scoped(M,typed('f8-scout')).stdout||'null'),null);
 assert.equal(spawnSync(process.execPath,[hook,'claude','SessionStart'],{encoding:'utf8',timeout:5000,input:typed('f8-scout'),env:{...process.env,AGENT_SKILLS_SUBAGENT_MATCHER:M}}).stdout,JSON.stringify(hookPayload('claude','SessionStart',bootstrap))+'\n');
 assert.equal(workerWanted('(a+)+$',typed('a'.repeat(40)+'b')),true);
 assert.equal(workerWanted(M,'\uFEFF'+typed('GENERAL-PURPOSE')),true);
 console.log('PASS: SubagentStart agent_type matcher: match, exclude, missing type, invalid regex, ReDoS, red control');
