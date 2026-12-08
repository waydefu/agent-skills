import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {route} from '../router/route.mjs';
// Caller-supplied resource facts (#41) through the public CLI.
const cli=facts=>JSON.parse(execFileSync(process.execPath,['router/cli.mjs',JSON.stringify(facts)],{encoding:'utf8'}));
const model=(id,roles)=>({id,available:true,authorized:true,roles,profiles:[{effort:"inherit",speed:"inherit",units:1}]});
const execution={host:{delegation:true,perAgentModel:true,effortControl:true,speedControl:true,nativeState:"off"},currentModel:"main",
  models:[model("main",["controller","research","implementation","review"])],lanes:[{id:"a",role:"implementation"},{id:"b",role:"implementation"}],maxWorkers:5,maxConcurrent:5};
const task={kind:"feature",risk:"high",size:"large",budget:"ample",independentTasks:true,agentsAvailable:true,reviewAvailable:true};
// Fixture only: the F8 writer column; the device owner supplies the real table.
const tiers=[{minMemAvailableMB:1500,maxWorkers:1,maxConcurrent:1},{minMemAvailableMB:3000,maxWorkers:3,maxConcurrent:3},{minMemAvailableMB:4500,maxWorkers:5,maxConcurrent:5}];
const now="2026-12-08T10:00:00Z";
const fact=(value,observedAt="2026-12-08T09:59:30Z")=>({value,source:"/proc/meminfo MemAvailable",observedAt});
const plan=resources=>cli({...task,execution:{...execution,...(resources&&{resources})}}).execution;

const none=plan();
assert.equal(none.resources,undefined);
assert.equal(none.maxConcurrent,3);
assert.deepEqual(none,route({...task,execution}).execution,"no resources: output unchanged");

const fresh=plan({now,tiers,memAvailableMB:fact(3500)});
assert.deepEqual(fresh.resources,{status:"fresh",memAvailableMB:3500,tier:3000,maxWorkers:3,maxConcurrent:3});
assert.equal(fresh.assignments.length,4);
assert.equal(fresh.maxConcurrent,3);
assert.deepEqual(fresh.blockers,[]);

assert.equal(plan({now,tiers:[{minMemAvailableMB:0,maxWorkers:3,maxConcurrent:1}],memAvailableMB:fact(100)}).maxConcurrent,1,"tier caps concurrency below config");
const tight=plan({now,tiers,memAvailableMB:fact(2000)});
assert.equal(tight.resources.maxWorkers,1);
assert.ok(tight.blockers.includes("worker-budget-exceeded"),"three workers needed, tier allows one");

for(const [resources,status] of [
  [{now,tiers},"missing"],
  [{now,tiers,memAvailableMB:fact(9000,"2026-12-08T09:50:00Z")},"stale"],
  [{now,tiers,memAvailableMB:fact(9000,"2026-12-08T10:05:00Z")},"contradictory"],
]){
  const p=plan(resources);
  assert.equal(p.resources.status,status);
  assert.equal(p.resources.maxWorkers,0);
  assert.ok(p.blockers.includes("resource-facts-"+status),status);
  assert.equal(p.maxConcurrent,0);
}
const low=plan({now,tiers,memAvailableMB:fact(1000)});
assert.equal(low.resources.status,"fresh");
assert.ok(low.blockers.includes("resource-tier-allows-no-workers"));
assert.equal(plan({now,tiers,maxAgeSeconds:900,memAvailableMB:fact(5000,"2026-12-08T09:50:00Z")}).resources.status,"fresh");

const single=cli({kind:"lookup",risk:"low",size:"single",budget:"tight",execution:{...execution,lanes:[],resources:{now,tiers}}}).execution;
assert.ok(!single.blockers.some(b=>b.startsWith("resource-")),"controller-only plan needs no resource facts");

for(const bad of [
  {tiers},{now:"yesterday",tiers},{now,tiers:[]},{now,tiers:[{minMemAvailableMB:1500,maxWorkers:1}]},
  {now,tiers:[tiers[0],tiers[0]]},{now,tiers,memAvailableMB:{value:-1,source:"x",observedAt:now}},
  {now,tiers,memAvailableMB:{value:1,observedAt:now}},{now,tiers,thermal:"ok"},
]){
  assert.throws(()=>execFileSync(process.execPath,['router/cli.mjs',JSON.stringify({...task,execution:{...execution,resources:bad}})],{stdio:'pipe'}),JSON.stringify(bad));
}
console.log("PASS: resource facts contract: none, fresh, tight, missing, stale, contradictory, invalid");
