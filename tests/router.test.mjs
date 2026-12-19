import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { route } from '../router/route.mjs';
const registry=JSON.parse(readFileSync(new URL('../router/registry.json',import.meta.url),'utf8'));
function runCases(route,registry) {
  const base={kind:"lookup",risk:"low",size:"single",budget:"normal"};
  const cases=[
    ["narrow lookup",{},x=>x.mode==="off"&&x.skills.length===0],
    ["small edit",{kind:"edit"},x=>x.mode==="lite"&&x.workflow==="direct"&&!x.skills.includes("design-and-plan")],
    ["ordinary bug",{kind:"bug"},x=>x.skills.includes("evidence-first-debugging")&&x.skills.includes("verification-integrity")&&x.checks.includes("regression-or-behavior-test")],
    ["off does not remove governance",{kind:"bug",mode:"off"},x=>!x.skills.includes("ponytail")&&x.skills.includes("safe-git-ci-discipline")&&x.skills.includes("verification-integrity")],
    ["budget inline",{kind:"feature",size:"large",budget:"tight",independentTasks:true,agentsAvailable:true,reviewAvailable:true},x=>x.workflow==="inline"&&x.skills.includes("execute-plan")],
    ["high assurance with agents",{kind:"feature",risk:"high",size:"large",budget:"tight",independentTasks:true,agentsAvailable:true,reviewAvailable:true},x=>x.workflow==="subagent"&&x.independentReview==="required"],
    ["no agent fallback",{kind:"feature",risk:"high",size:"large",independentTasks:true,reviewAvailable:false},x=>x.workflow==="inline"&&x.blockers.includes("independent-review-unavailable")],
    ["ambiguity",{kind:"feature",ambiguous:true},x=>x.mode==="off"&&x.skills.includes("design-and-plan")],
    ["ultra still verifies",{kind:"refactor",simplify:true,risk:"high"},x=>x.mode==="ultra"&&x.skills.includes("verification-integrity")&&x.independentReview==="required"],
    ["one review method",{kind:"review"},x=>x.skills.includes("ponytail-review")&&!x.skills.includes("ponytail-audit")],
    ["one audit method",{kind:"audit"},x=>x.skills.includes("ponytail-audit")&&!x.skills.includes("ponytail-review")],
    ["exhaustive audit replaces quick audit",{kind:"audit",exhaustiveAudit:true},x=>x.skills.join()==="review-work,exhaustive-audit"&&x.mode==="off"&&x.checks.includes("coverage-ledger-bound-to-revision")&&x.checks.includes("resume-invalidates-changed-units")],
    ["exhaustive audit keeps required review",{kind:"audit",exhaustiveAudit:true,risk:"high"},x=>x.independentReview==="required"&&x.blockers.includes("independent-review-unavailable")],
    ["CI failure",{kind:"ci"},x=>x.skills.includes("evidence-first-debugging")&&x.skills.includes("safe-git-ci-discipline")],
    ["gate negative controls",{kind:"gate"},x=>x.checks.includes("negative-and-legal-boundary-tests")],
    ["external evidence on lookup",{externalEvidence:true},x=>x.skills.join()==="no-guess-search"],
    ["skill eval",{kind:"skill"},x=>x.skills.includes("evaluate-skill")],
    ["session privacy",{kind:"session"},x=>x.blockers.includes("session-read-authorization-required")],
    ["session authorized",{kind:"session",readAuthorized:true},x=>x.blockers.length===0&&x.skills.includes("diagnose-session")],
    ["debt",{kind:"debt"},x=>x.skills.join()==="ponytail-debt"],
    ["review feedback",{kind:"feedback"},x=>x.skills.join()==="review-work"],
    ["release approval",{kind:"release",approvalPending:true},x=>x.blockers.includes("approval-pending")&&x.checks.includes("verify-required-authorization")],
    ["review unavailable on subagent route",{kind:"feature",size:"large",budget:"ample",independentTasks:true,agentsAvailable:true},x=>x.workflow==="inline"&&x.blockers.includes("subagent-review-unavailable")]
  ];
  let count=0;
  for(const [name,facts,check] of cases){const out=route({...base,...facts});if(!check(out)||!out.advisoryOnly||out.skills.length!==new Set(out.skills).size||out.skills.some(id=>!Object.hasOwn(registry,id)))throw Error(name+" failed");count++;}
  for(const input of [null,{}, {...base,risk:"unknown"}, {...base,writes:"true"}, {...base,mode:"fast"}, {...base,unknown:true}, {...base,kind:"help"}, {...base,kind:"gain"}, {...base,kind:"metrics"}, {...base,bandAvailable:true}]){let rejected=false;try{route(input)}catch(e){rejected=e instanceof TypeError}if(!rejected)throw Error("invalid input accepted");count++;}
  return count;
}
console.log('PASS: '+runCases(route,registry)+' routing cases');


const cliPath=fileURLToPath(new URL('../router/cli.mjs',import.meta.url));
const bug={kind:"bug",risk:"low",size:"single",budget:"tight"};
const runCli=(facts)=>spawnSync(process.execPath,[cliPath,JSON.stringify({...bug,...facts})],{encoding:"utf8",timeout:10000});
function fromCli(facts){
  const result=runCli(facts);
  assert.equal(result.status,0,result.stderr);
  return JSON.parse(result.stdout);
}

const diagnosis=fromCli({writes:false});
assert.deepEqual(diagnosis.skills,["evidence-first-debugging"]);
assert.deepEqual(diagnosis.phases.map(p=>p.phase),["diagnose"]);
assert.equal(diagnosis.mode,"off");
assert.equal(diagnosis.workflow,"direct");
assert.ok(diagnosis.checks.includes("reproduce-and-classify"));
assert.ok(diagnosis.checks.includes("diagnosis-only-stop-before-write"));
assert.ok(!diagnosis.checks.includes("regression-or-behavior-test"));
assert.ok(!fromCli({writes:false,mode:"ultra",behaviorChange:true}).phases.some(p=>p.phase==="implement"));
const repair=fromCli({writes:true});
assert.deepEqual(fromCli({}),repair);
assert.ok(repair.phases.some(p=>p.phase==="implement"));
assert.ok(repair.checks.includes("regression-or-behavior-test"));

const references={operation:"references",nativeLsp:"verified",projectVerified:true,languageVerified:true,worktreeIsolated:true};
assert.equal(fromCli({writes:false,tooling:references}).tooling.navigation,"native-lsp");
for(const kind of ["bug","review","repository-scout"]){
  for(const operation of ["local-edit","rename"]){
    const result=runCli({kind,writes:false,tooling:{operation}});
    assert.equal(result.status,2,kind+" "+operation);
    assert.match(result.stderr,/read-only/);
    assert.equal(result.stdout,"");
  }
}
assert.equal(fromCli({writes:true,tooling:{operation:"local-edit"}}).tooling.navigation,"native-file-tools");
assert.equal(fromCli({tooling:{operation:"local-edit"}}).tooling.navigation,"native-file-tools");

for(const facts of [{risk:"high",size:"large",independentTasks:true,agentsAvailable:true},{reviewRequired:true}]){
  const review=fromCli({writes:false,...facts});
  assert.equal(review.independentReview,"required");
  assert.equal(review.workflow,"direct");
  assert.ok(review.blockers.includes("independent-review-unavailable"));
  assert.ok(!review.phases.some(p=>p.phase==="implement"));
  assert.ok(!fromCli({writes:false,...facts,reviewAvailable:true}).blockers.includes("independent-review-unavailable"));
}
const gated=fromCli({writes:false,verificationClaim:true,approvalPending:true});
assert.ok(gated.checks.includes("claim-bound-evidence"));
assert.ok(gated.checks.includes("verify-required-authorization"));
assert.ok(gated.blockers.includes("approval-pending"));
assert.ok(!gated.checks.includes("regression-or-behavior-test"));
console.log("PASS: explicit read-only public CLI contract");

const scopedReview=(reviewScope,extra={})=>fromCli({kind:"review",reviewScope,...extra});
const prose=scopedReview("fiction");
assert.equal(prose.reviewScope,"fiction");
assert.deepEqual(prose.skills,["fiction-prose-craft"]);
assert.deepEqual(prose.phases,[{phase:"review",primary:"fiction-prose-craft",support:[]}]);
assert.ok(prose.checks.includes("review-prose-coherence-and-voice"));
assert.ok(!prose.checks.includes("review-spec-quality-and-risk"));
const technical=scopedReview("technical");
assert.deepEqual(technical.skills,["review-work","ponytail-review"]);
assert.deepEqual(technical.phases,fromCli({kind:"review"}).phases);
assert.deepEqual(scopedReview("technical",{kind:"audit"}).skills,["review-work","ponytail-audit"]);
assert.deepEqual(scopedReview("technical",{kind:"feedback"}).skills,["review-work"]);
const mixedReview=scopedReview("mixed");
assert.deepEqual(mixedReview.phases,[{phase:"review",primary:"review-work",support:["ponytail-review","fiction-prose-craft"]}]);
assert.ok(mixedReview.checks.includes("bind-prose-and-code-review-targets"));
const legacyReview=fromCli({kind:"review",fictionProse:true});
assert.equal(legacyReview.reviewScope,undefined);
assert.deepEqual(legacyReview.skills,["fiction-prose-craft","review-work","ponytail-review"]);
assert.deepEqual(legacyReview.phases.map(x=>x.phase),["design","review"]);
assert.ok(legacyReview.checks.includes("declare-review-scope"));
for(const r of [prose,technical,mixedReview,fromCli({kind:"review"}),fromCli({kind:"fiction",fictionProse:true}),fromCli({kind:"review",fictionProse:true,writes:true})])assert.ok(!r.checks.includes("declare-review-scope"));
const deepProse=scopedReview("fiction",{deepReview:true});
assert.ok(deepProse.checks.includes("deep-plot-pov-and-continuity-review"));
assert.ok(!deepProse.checks.includes("deep-structural-and-security-review"));
assert.ok(scopedReview("mixed",{deepReview:true}).checks.includes("deep-structural-and-security-review"));
for(const facts of [
  {reviewScope:"all"},{reviewScope:null},{kind:"bug",reviewScope:"fiction"},
  {reviewScope:"technical",fictionProse:true},{reviewScope:"fiction",fictionProse:false},
  {reviewScope:"fiction",webDesign:true},{kind:"audit",reviewScope:"fiction",webDesign:true},{kind:"feedback",reviewScope:"fiction",webDesign:true},
  {reviewScope:"mixed",writes:true},{reviewScope:"fiction",tooling:{operation:"local-edit"}},
  {reviewScope:"mixed",tooling:{operation:"rename"}},
]){
  const result=runCli({kind:"review",...facts});
  assert.equal(result.status,2,JSON.stringify(facts));
  assert.equal(result.stdout,"");
}
const quickAudit=fromCli({kind:"audit"});
assert.deepEqual(fromCli({kind:"audit",exhaustiveAudit:false}),quickAudit);
assert.ok(!quickAudit.skills.includes("exhaustive-audit")&&!quickAudit.checks.includes("coverage-ledger-bound-to-revision"));
for(const extra of [{deepReview:true},{reviewScope:"technical"},{writes:false}])assert.ok(fromCli({kind:"audit",exhaustiveAudit:true,...extra}).skills.includes("exhaustive-audit"));
assert.deepEqual(fromCli({kind:"audit",exhaustiveAudit:true}).phases,[{phase:"review",primary:"review-work",support:["exhaustive-audit"]}]);
assert.equal(fromCli({kind:"audit",exhaustiveAudit:true,tooling:{operation:"references",textSearch:"verified"}}).tooling.navigation,"text-search");
for(const facts of [
  {kind:"review",exhaustiveAudit:true},{kind:"bug",exhaustiveAudit:true},{kind:"audit",exhaustiveAudit:"yes"},
  {kind:"audit",exhaustiveAudit:true,writes:true},{kind:"audit",exhaustiveAudit:true,reviewScope:"mixed"},{kind:"audit",exhaustiveAudit:true,reviewScope:"fiction"},
  {kind:"audit",exhaustiveAudit:true,fictionProse:true},{kind:"audit",exhaustiveAudit:true,propertyTesting:true},
  {kind:"audit",exhaustiveAudit:true,tooling:{operation:"local-edit"}},{kind:"audit",exhaustiveAudit:true,tooling:{operation:"rename"}},
]){
  const result=runCli(facts);
  assert.equal(result.status,2,JSON.stringify(facts));
  assert.equal(result.stdout,"");
}
console.log("PASS: explicit exhaustive audit entry");
for(const facts of [{risk:"high"},{reviewRequired:true}]){
  const unavailable=scopedReview("fiction",facts);
  assert.equal(unavailable.independentReview,"required");
  assert.ok(unavailable.blockers.includes("independent-review-unavailable"));
  assert.deepEqual(unavailable.phases,prose.phases);
}
const execution={
  host:{delegation:true,perAgentModel:true,effortControl:true,speedControl:true,nativeState:"off"},
  currentModel:"main",maxWorkers:1,maxConcurrent:1,models:[
    {id:"main",available:true,authorized:true,roles:["controller"],profiles:[{speed:"inherit",effort:"inherit",units:1}]},
    {id:"reviewer",available:true,authorized:true,roles:["review"],profiles:[{speed:"inherit",effort:"inherit",units:1}]},
  ],
};
const requiredProse=scopedReview("fiction",{reviewRequired:true,reviewAvailable:true,execution});
assert.equal(requiredProse.workflow,"direct");
assert.ok(requiredProse.execution.assignments.some(x=>x.id==="independent-review"));
assert.ok(!requiredProse.blockers.includes("independent-review-unavailable"));
assert.equal(requiredProse.execution.dispatchAuthorized,false);
const nativeProse=scopedReview("fiction",{reviewRequired:true,reviewAvailable:true,execution:{...execution,host:{...execution.host,nativeState:"on"}}});
assert.equal(nativeProse.execution.orchestrator,"native");
assert.deepEqual(nativeProse.execution.assignments,[]);
assert.ok(nativeProse.blockers.includes("native-independent-review-not-verified"));
assert.deepEqual(scopedReview("fiction",{webDesign:false}).skills,prose.skills);
assert.ok(scopedReview("mixed",{webDesign:true}).skills.includes("web-design-engineering"));
assert.ok(scopedReview("technical",{webDesign:true}).skills.includes("web-design-engineering"));
console.log("PASS: scoped prose, technical and mixed review CLI contract");

// #90: omitted CI writes must agree with the tool and worker checks.
for (const risk of ['low', 'high']) {
  const facts = {kind:'ci', risk, behaviorChange:true};
  const implied = fromCli(facts);
  assert.deepStrictEqual(implied, fromCli({...facts, writes:false}));
  assert.ok(implied.checks.includes('diagnosis-only-stop-before-write'));
  assert.ok(!implied.phases.some(p => p.phase === 'implement'));
  assert.ok(implied.phases.find(p => p.phase === 'diagnose').support.includes('safe-git-ci-discipline'));
  assert.ok(implied.checks.includes('claim-bound-evidence'));
  if (risk === 'high') assert.ok(implied.blockers.includes('independent-review-unavailable'));
  const write = fromCli({...facts, writes:true});
  assert.ok(write.phases.some(p => p.phase === 'implement'));
  assert.ok(!write.checks.includes('diagnosis-only-stop-before-write'));
  assert.ok(write.checks.includes('regression-or-behavior-test'));
}
for (const kind of ['ci', 'bug']) {
  const facts = {kind, crossModelCollaboration:true};
  const read = fromCli({...facts, writes:false});
  if (kind === 'ci') assert.deepStrictEqual(fromCli(facts), read);
  assert.ok(!read.phases.some(p => p.phase === 'implement'));
  assert.ok(read.phases.find(p => p.phase === 'diagnose').support.includes('repository-agent-collaboration'));
  assert.ok(read.checks.includes('bind-task-owner-worktree-and-evidence'));
  assert.ok(fromCli({...facts, writes:true}).phases.some(p => p.phase === 'implement'));
}
console.log("PASS: CI defaults and collaborative diagnosis");
