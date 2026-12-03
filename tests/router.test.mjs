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
    ["CI failure",{kind:"ci"},x=>x.skills.includes("evidence-first-debugging")&&x.skills.includes("safe-git-ci-discipline")],
    ["gate negative controls",{kind:"gate"},x=>x.checks.includes("negative-and-legal-boundary-tests")],
    ["external evidence on lookup",{externalEvidence:true},x=>x.skills.join()==="no-guess-search"],
    ["skill eval",{kind:"skill"},x=>x.skills.includes("evaluate-skill")],
    ["session privacy",{kind:"session"},x=>x.blockers.includes("session-read-authorization-required")],
    ["session authorized",{kind:"session",readAuthorized:true},x=>x.blockers.length===0&&x.skills.includes("diagnose-session")],
    ["unsupported metrics",{kind:"metrics"},x=>x.blockers.includes("compatible-band-unavailable")&&!x.skills.includes("ponytail-band")],
    ["supported metrics",{kind:"metrics",bandAvailable:true},x=>x.skills.includes("ponytail-band")],
    ["help",{kind:"help"},x=>x.skills.join()==="ponytail-help"],
    ["debt",{kind:"debt"},x=>x.skills.join()==="ponytail-debt"],
    ["gain",{kind:"gain"},x=>x.skills.join()==="ponytail-gain"],
    ["review feedback",{kind:"feedback"},x=>x.skills.join()==="review-work"],
    ["release approval",{kind:"release",approvalPending:true},x=>x.blockers.includes("approval-pending")&&x.checks.includes("verify-required-authorization")],
    ["review unavailable on subagent route",{kind:"feature",size:"large",budget:"ample",independentTasks:true,agentsAvailable:true},x=>x.workflow==="inline"&&x.blockers.includes("subagent-review-unavailable")]
  ];
  let count=0;
  for(const [name,facts,check] of cases){const out=route({...base,...facts});if(!check(out)||!out.advisoryOnly||out.skills.length!==new Set(out.skills).size||out.skills.some(id=>!Object.hasOwn(registry,id)))throw Error(name+" failed");count++;}
  for(const input of [null,{}, {...base,risk:"unknown"}, {...base,writes:"true"}, {...base,mode:"fast"}, {...base,unknown:true}]){let rejected=false;try{route(input)}catch(e){rejected=e instanceof TypeError}if(!rejected)throw Error("invalid input accepted");count++;}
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
