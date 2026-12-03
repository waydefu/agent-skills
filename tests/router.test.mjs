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
