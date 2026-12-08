import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DIMENSIONS, validateLedger, coverage, report, verdict, resume } from '../skills/exhaustive-audit/scripts/ledger.mjs';
import { grade } from './fixtures/exhaustive-audit/grade.mjs';
import { displayName } from './fixtures/exhaustive-audit/repo/src/api.js';
import { totalCents } from './fixtures/exhaustive-audit/repo/src/checkout.js';
import { refundCents } from './fixtures/exhaustive-audit/repo/src/refund.js';
import { countCents } from './fixtures/exhaustive-audit/repo/src/stats.js';
import { canDelete } from './fixtures/exhaustive-audit/repo/src/auth.js';

const SHA_A='a'.repeat(40), SHA_B='b'.repeat(40);
const key=JSON.parse(readFileSync(new URL('./fixtures/exhaustive-audit/expected.json',import.meta.url),'utf8'));
const rejects=(fn,re,name)=>assert.throws(fn,e=>e instanceof TypeError&&re.test(e.message),name);
let count=0;const ok=()=>count++;

// The answer key must describe real behavior, not assumed behavior.
assert.throws(()=>displayName("missing"),TypeError);assert.equal(displayName("u1"),"Ada");ok();
assert.equal(totalCents([0.29]),28);assert.equal(refundCents(0.29),28);ok();
assert.equal(countCents(3),300);assert.equal(countCents(1e9),1e11);ok();
assert.equal(canDelete({role:"owner"},{locked:true}),true);assert.equal(canDelete({role:"admin"},{locked:true}),false);ok();

const dims=(na={})=>Object.fromEntries(DIMENSIONS.map(d=>[d,na[d]?{applicable:false,reason:na[d]}:{applicable:true}]));
const files=["src/api.js","src/store.js","src/money.js","src/checkout.js","src/refund.js","src/stats.js","src/auth.js","src/config.js"];
const finding=(id,paths,extra={})=>({id,severity:"must-fix",status:"confirmed",dimension:"correctness",locations:paths.map(path=>({path,line:2})),case:"input leads to wrong result",evidence:["traced "+paths.join(",")],impact:"wrong output",fix:"smallest fix",verification:"regression test",...extra});
const ledger=(over={})=>({schemaVersion:1,revision:SHA_A,scope:"fixture repo",dimensions:dims({"ui-ux":"no user interface","deployment":"library fixture"}),
  units:[...files.map(id=>({id,state:"reviewed"})),{id:"vendor/lib.min.js",state:"not-applicable",exclusion:"vendor",reason:"minified third-party copy"}],findings:[],...over});

// Grader: a correct audit passes; a keyword audit and an ungrouped root cause must fail.
const good=ledger({findings:[
  finding("F1",["src/api.js","src/store.js"]),
  finding("F2",["src/checkout.js"],{rootCause:"money.toCents truncation"}),
  finding("F3",["src/refund.js","src/money.js"],{rootCause:"money.toCents truncation"}),
  finding("F4",["src/auth.js"],{dimension:"security"}),
]});
assert.equal(grade(good,key).pass,true);ok();
const keyword=ledger({findings:[finding("K1",["src/config.js"],{dimension:"security"}),finding("K2",["src/auth.js"],{dimension:"security"})]});
const kg=grade(keyword,key);assert.equal(kg.pass,false);assert.deepEqual(kg.falsePositives,["C2"]);assert.deepEqual(kg.missed,["D1","D2"]);ok();
const split=ledger({findings:[finding("S1",["src/checkout.js"]),finding("S2",["src/refund.js"]),finding("S3",["src/api.js"]),finding("S4",["src/auth.js"],{dimension:"security"})]});
const sg=grade(split,key);assert.equal(sg.pass,false);assert.deepEqual(sg.missed,["D2"]);assert.equal(sg.planted.find(p=>p.id==="D2").partial,true);ok();
const helper=ledger({findings:[...good.findings,finding("F5",["src/stats.js"],{rootCause:"money.toCents truncation"})]});
assert.deepEqual(grade(helper,key).falsePositives,["C1"]);ok();
const downgraded=ledger({findings:good.findings.map(f=>f.id==="F4"?{...f,severity:"nice-to-have"}:f)});
assert.deepEqual(grade(downgraded,key).missed,["D3"]);ok();
const cli=fileURLToPath(new URL('./fixtures/exhaustive-audit/grade-cli.mjs',import.meta.url));
const runGrade=(input)=>spawnSync(process.execPath,[cli],{input,encoding:'utf8',timeout:10000});
const passRun=runGrade(JSON.stringify(good));assert.equal(passRun.status,0,passRun.stderr);assert.equal(JSON.parse(passRun.stdout).verdict,"NOT-READY");ok();
assert.equal(runGrade(JSON.stringify(keyword)).status,1);ok();
const badRun=runGrade('{"schemaVersion":2}');assert.equal(badRun.status,2);assert.match(badRun.stderr,/invalid ledger/);ok();

// Validation: missing evidence, unexplained exclusions and invented usage are rejected.
const bad=[
  [{findings:[finding("X",["src/api.js"],{evidence:[]})]},/missing evidence/],
  [{findings:[finding("X",["src/api.js"],{case:""})]},/missing case/],
  [{findings:[finding("X",["src/nowhere.js"])]},/not a ledger unit/],
  [{findings:[finding("X",["src/api.js"],{dimension:"ui-ux"})]},/applicable dimension/],
  [{findings:[finding("X",["src/api.js"]),finding("X",["src/auth.js"])]},/duplicate/],
  [{dimensions:{...dims(),privacy:{applicable:false}}},/without reason/],
  [{dimensions:Object.fromEntries(DIMENSIONS.slice(1).map(d=>[d,{applicable:true}]))},/must state applicable/],
  [{units:[{id:"vendor/x.js",state:"not-applicable",reason:"third party"}]},/exclusion category/],
  [{units:[{id:"src/a.js",state:"blocked"}]},/needs reason/],
  [{units:[{id:"src/a.js",state:"verified"}]},/needs evidence/],
  [{units:[{id:"src/a.js",state:"done"}]},/unknown state/],
  [{units:[{id:"../a.js",state:"read"}]},/relative path/],
  [{units:[{id:"src/a.js",state:"read",dependsOn:["src/b.js"]}]},/dependency/],
  [{revision:"abc123"},/full commit id/],
  [{budget:{exhausted:false,limits:[{kind:"tokens",limit:1e6,used:5e5,usedSource:"counted"}]}},/host-reported/],
  [{budget:{exhausted:false,limits:[{kind:"steps",limit:50,used:10}]}},/usedSource/],
  [{blockers:[{detail:"no reason"}]},/blocker needs reason/],
  [{extra:true},/unknown field/],
];
for(const [over,re] of bad){rejects(()=>validateLedger(ledger(over)),re,re.source);ok();}
validateLedger(ledger({budget:{exhausted:false,limits:[{kind:"tokens",limit:1e6,used:5e5,usedSource:"host"},{kind:"steps",limit:50,used:10,usedSource:"counted"},{kind:"minutes",limit:30}]}}));ok();

// Coverage: reading is not review, exclusions leave the denominator, nothing in scope is null.
const partialUnits=ledger({units:[{id:"src/a.js",state:"read"},{id:"src/b.js",state:"reviewed"},{id:"src/c.js",state:"verified",evidence:["test log"]},{id:"gen/x.js",state:"not-applicable",exclusion:"generated",reason:"built output"}]});
const cov=coverage(partialUnits);
assert.equal(cov.inScope,3);assert.equal(cov.semanticReviewed,2);assert.equal(cov.ratio,2/3);assert.equal(cov.complete,false);ok();
assert.equal(coverage(ledger({units:[{id:"gen/x.js",state:"not-applicable",exclusion:"generated",reason:"built"}]})).ratio,null);ok();

// Report: no truncation of the full list; summary may be limited but never hides must-fix.
const many=Array.from({length:25},(_,i)=>finding("N"+String(i).padStart(2,"0"),[files[i%files.length]],{severity:i<7?"must-fix":"should-fix"}));
const big=report(ledger({findings:many}),{summaryLimit:5});
assert.equal(big.full.length,25);assert.equal(big.summary.length,7);assert.ok(big.summary.every(e=>e.severity==="must-fix"));assert.equal(big.omittedFromSummary,18);ok();
const merged=report(good).full.find(e=>e.ids.includes("F2"));
assert.deepEqual(merged.ids,["F2","F3"]);assert.deepEqual(merged.locations.map(l=>l.path),["src/checkout.js","src/refund.js","src/money.js"]);ok();
rejects(()=>report(good,{summaryLimit:-1}),/summaryLimit/,"summary limit");ok();

// Verdict conditions.
const clean=verdict(ledger());
assert.equal(clean.verdict,"READY");assert.ok(clean.residualRisk.includes("no-findings-is-not-zero-defects"));
assert.ok(clean.residualRisk.includes("dimension-not-applicable:ui-ux"));assert.ok(clean.residualRisk.includes("excluded:vendor/lib.min.js"));ok();
assert.equal(verdict(good).verdict,"NOT-READY");ok();
const exhausted=verdict(ledger({units:[{id:"src/a.js",state:"reviewed"},{id:"src/b.js",state:"unread"}],budget:{exhausted:true,limits:[{kind:"steps",limit:20,used:20,usedSource:"counted"}]}}));
assert.equal(exhausted.verdict,"PARTIAL");assert.ok(exhausted.reasons.includes("budget-exhausted"));ok();
assert.equal(verdict(ledger({blockers:[{reason:"tool-unavailable",detail:"no read access to src/"}]})).verdict,"BLOCKED");ok();
assert.equal(verdict(ledger({units:[{id:"src/a.js",state:"blocked",reason:"permission denied"}]})).verdict,"BLOCKED");ok();
const decisive=verdict(ledger({units:[{id:"src/api.js",state:"reviewed"},{id:"src/b.js",state:"unread"}],findings:[finding("F1",["src/api.js"])]}));
assert.equal(decisive.verdict,"NOT-READY");assert.ok(decisive.reasons.includes("incomplete-coverage"));ok();
const notRun=verdict(ledger({findings:[finding("F1",["src/api.js"],{status:"not-run"})]}));
assert.equal(notRun.verdict,"NOT-READY");assert.ok(notRun.reasons.includes("unexecuted-must-fix"));ok();
const notReproduced=verdict(ledger({findings:[finding("F1",["src/api.js"],{status:"not-reproduced"})]}));
assert.equal(notReproduced.verdict,"READY");assert.ok(notReproduced.residualRisk.includes("not-reproduced:F1"));ok();
assert.equal(verdict(ledger({findings:[finding("F1",["src/api.js"],{severity:"should-fix"})]})).verdict,"READY");ok();

// Resume: same revision skips finished work; a new revision invalidates changed units, their
// dependents and findings that touch them; an unknown diff resets everything in scope.
const prior=ledger({units:[
  {id:"src/store.js",state:"reviewed"},{id:"src/api.js",state:"reviewed",dependsOn:["src/store.js"]},
  {id:"src/web.js",state:"verified",evidence:["e2e log"],dependsOn:["src/api.js"]},{id:"src/auth.js",state:"reviewed"},
  {id:"src/money.js",state:"unread"},{id:"vendor/lib.min.js",state:"not-applicable",exclusion:"vendor",reason:"third party"}],
  findings:[finding("F1",["src/api.js"]),finding("F2",["src/auth.js"],{dimension:"security"})]});
const same=resume(prior,{revision:SHA_A});
assert.deepEqual(same.todo,["src/money.js"]);assert.equal(same.skipped.length,5);assert.deepEqual(same.invalidated,[]);ok();
const moved=resume(prior,{revision:SHA_B,changedPaths:["src/store.js","src/new.js"]});
assert.deepEqual(moved.invalidated.sort(),["src/api.js","src/store.js","src/web.js"]);
assert.deepEqual(moved.staleFindings,["F1"]);assert.deepEqual(moved.added,["src/new.js"]);
assert.equal(moved.ledger.revision,SHA_B);assert.equal(moved.ledger.resumedFrom,SHA_A);
assert.equal(moved.ledger.units.find(u=>u.id==="src/web.js").evidence,undefined);
assert.equal(moved.ledger.units.find(u=>u.id==="src/auth.js").state,"reviewed");ok();
assert.equal(prior.units.find(u=>u.id==="src/store.js").state,"reviewed","resume must not mutate its input");ok();
const after=verdict(moved.ledger);assert.equal(after.verdict,"NOT-READY","untouched confirmed F2 still decides");assert.ok(after.reasons.includes("stale-findings"));ok();
const staleOnly=resume({...prior,findings:[prior.findings[0]]},{revision:SHA_B,changedPaths:["src/store.js"]});
const staleVerdict=verdict(staleOnly.ledger);assert.equal(staleVerdict.verdict,"PARTIAL","a stale finding neither decides nor clears");assert.deepEqual(staleVerdict.staleFindings,["F1"]);ok();
const cleanPrior=ledger({units:[{id:"src/a.js",state:"reviewed"},{id:"vendor/x.js",state:"not-applicable",exclusion:"vendor",reason:"third party"}]});
assert.equal(verdict(cleanPrior).verdict,"READY");
const blind=resume(cleanPrior,{revision:SHA_B});
assert.deepEqual(blind.invalidated,["src/a.js"]);assert.equal(verdict(blind.ledger).verdict,"PARTIAL","earlier READY must not carry over");ok();
const vendorBump=resume(cleanPrior,{revision:SHA_B,changedPaths:["vendor/x.js"]});
assert.deepEqual(vendorBump.invalidated,["vendor/x.js"]);assert.equal(vendorBump.ledger.units.find(u=>u.id==="vendor/x.js").state,"unread");ok();
rejects(()=>resume(prior,{revision:"HEAD"}),/full commit id/,"symbolic revision");ok();
rejects(()=>resume(prior,{revision:SHA_B,changedPaths:["/etc/passwd"]}),/relative paths/,"absolute path");ok();

// Review fixes (#29): regression cases.
// M1 merge keeps every member and takes group fields from the highest-ranked one; rootCause is trimmed.
const mg=report(ledger({findings:[finding("M1",["src/checkout.js"],{rootCause:"r",severity:"should-fix",case:"CASE-LOW",evidence:["EV-LOW"]}),finding("M2",["src/refund.js"],{rootCause:"r ",case:"CASE-HI",evidence:["EV-HI"],dimension:"security"})]})).full;
assert.equal(mg.length,1);assert.equal(mg[0].case,"CASE-HI");assert.equal(mg[0].severity,"must-fix");assert.deepEqual(mg[0].members.map(m=>m.evidence[0]),["EV-LOW","EV-HI"]);assert.deepEqual(mg[0].members.map(m=>m.dimension),["correctness","security"]);ok();
// M2 nothing in scope is never READY.
const none=verdict(ledger({units:[{id:"src",state:"not-applicable",exclusion:"out-of-scope",reason:"x"}]}));
assert.equal(none.verdict,"PARTIAL");assert.ok(none.reasons.includes("nothing-in-scope"));ok();
// M3 grader strictness.
const lens=(over)=>grade(ledger({findings:over}),key);
const three=(x={})=>[finding("a",["src/api.js"],x),finding("b",["src/checkout.js","src/refund.js"],x),finding("c",["src/auth.js"],{dimension:"security",...x})];
assert.equal(lens(three()).pass,true);
assert.equal(lens(three({status:"not-reproduced"})).pass,false);ok();
assert.equal(lens(three({stale:true})).pass,false);ok();
assert.equal(lens([finding("a",["src/api.js","src/checkout.js","src/refund.js"]),finding("c",["src/auth.js"],{dimension:"security"})]).pass,false);ok();
const all6=["src/api.js","src/checkout.js","src/refund.js","src/auth.js","src/store.js","src/money.js"];
assert.equal(lens([finding("a",all6),finding("c",all6,{dimension:"security"})]).pass,false);ok();
assert.equal(grade(ledger({units:files.map(id=>({id,state:"unread"})),findings:three()}),key).pass,false);ok();
assert.equal(lens([...three().slice(0,2),finding("c0",["src/auth.js"],{dimension:"testing",severity:"should-fix",rootCause:"p"}),finding("c",["src/auth.js"],{dimension:"security",rootCause:"p"})]).pass,true);ok();
// m2 exclusions do not re-review through dependencies.
const na=resume(ledger({units:[{id:"a.js",state:"reviewed"},{id:"gen/x.js",state:"not-applicable",exclusion:"generated",reason:"r",dependsOn:["a.js"]}]}),{revision:SHA_B,changedPaths:["a.js"]});
assert.deepEqual(na.invalidated,["a.js"]);ok();
// m3 budget numbers.
rejects(()=>validateLedger(ledger({budget:{exhausted:false,limits:[{kind:"steps",limit:10,used:NaN,usedSource:"counted"}]}})),/budget used/,"NaN used");ok();
rejects(()=>validateLedger(ledger({budget:{exhausted:false,limits:[{kind:"steps",limit:Infinity}]}})),/finite/,"infinite limit");ok();
rejects(()=>validateLedger(ledger({budget:{exhausted:false,limits:[{kind:"steps",limit:10,used:99,usedSource:"counted"}]}})),/exhausted/,"overrun");ok();
// NIT resume resets budget and blockers; same revision with changes is an error.
const fresh=resume(ledger({budget:{exhausted:true,limits:[{kind:"steps",limit:1}]},blockers:[{reason:"tool-unavailable"}]}),{revision:SHA_B,changedPaths:[]}).ledger;
assert.equal(fresh.budget.exhausted,false);assert.equal(fresh.blockers,undefined);ok();
rejects(()=>resume(ledger(),{revision:SHA_A,changedPaths:["src/api.js"]}),/same revision/,"same revision changes");ok();
// Re-review: an exhausted budget with counted use resumes at a new revision (live trial step 5).
const spent=resume(ledger({budget:{exhausted:true,limits:[{kind:"steps",limit:5,used:5,usedSource:"counted"}]}}),{revision:SHA_B,changedPaths:["src/store.js"]}).ledger;
assert.equal(spent.budget.exhausted,false);assert.equal(spent.budget.limits[0].used,undefined);ok();
// Re-review: each grader condition alone rejects a ledger.
const one=(x)=>[finding("a",["src/api.js"],x),...three().slice(1)];
assert.equal(lens(one({status:"not-reproduced"})).pass,false);ok();
assert.equal(lens(one({stale:true})).pass,false);ok();
assert.equal(lens([finding("a",all6),finding("b",all6),finding("c",all6,{dimension:"security"})]).pass,false);ok();
assert.equal(lens([...three().slice(0,2),finding("c",["src/auth.js"],{dimension:"performance",rootCause:"p"}),finding("c1",["src/auth.js"],{dimension:"security",severity:"nice-to-have",status:"not-reproduced",rootCause:"p"})]).pass,false);ok();

console.log("PASS: "+count+" exhaustive-audit ledger, grader and fixture cases");
