import {phasePlan} from '../router/phases.mjs';
import {taskGraph} from '../router/task-graph.mjs';
import {evidenceView} from '../tools/evidence-view.mjs';
import {route} from '../router/route.mjs';
function cases(phasePlan,taskGraph,evidenceView){
  let n=0;const check=(ok,label)=>{if(!ok)throw Error(label);n++;};const fail=(fn,label)=>{let yes=false;try{fn()}catch(e){yes=e instanceof TypeError}check(yes,label);};
  check(phasePlan([]).length===0,"empty");const s=["verification-integrity","ponytail","design-and-plan","ponytail","review-work","ponytail-audit","variant-analysis","safe-migration"];const p=phasePlan(s);check(p.flatMap(x=>[x.primary,...x.support]).length===new Set(s).size,"dedup");check(p[0].phase==="design"&&p.at(-1).phase==="verify","order");check(p.find(x=>x.phase==="review").support.includes("ponytail-audit"),"complement");fail(()=>phasePlan(["bad"]),"unknown");
  check(JSON.stringify(taskGraph([{id:"a",blockedBy:[]},{id:"b",blockedBy:[]},{id:"c",blockedBy:["a","b"]}]))===JSON.stringify([["a","b"],["c"]]),"layers");check(taskGraph([]).length===0,"empty DAG");fail(()=>taskGraph([{id:"a",blockedBy:["b"]}]),"unknown edge");fail(()=>taskGraph([{id:"a",blockedBy:["b"]},{id:"b",blockedBy:["a"]}]),"cycle");fail(()=>taskGraph([{id:"a",blockedBy:[]},{id:"a",blockedBy:[]}]),"duplicate");fail(()=>taskGraph([{id:"a",blockedBy:["a"]}]),"self edge");
  const b={raw:"start\nOK x\nend",exitCode:0,required:["OK x"],contract:"literal-presence",candidate:"OK x"};
  check(evidenceView(b).selected==="projection","valid projection");check(evidenceView({...b,exitCode:2}).exitCode===2&&evidenceView({...b,exitCode:2}).selected==="raw","failure");check(evidenceView({...b,contract:"complete"}).complete,"complete contract");check(evidenceView({...b,candidate:"OK x fabricated"}).selected==="raw","fabricated line");check(evidenceView({...b,candidate:"start"}).selected==="raw","missing evidence");check(evidenceView({...b,required:[]}).selected==="raw","empty contract");check(evidenceView({...b,candidate:"OK x\nOK x"}).selected==="raw","duplicate line");check(evidenceView({...b,candidate:"end\nOK x"}).selected==="raw","reordered");check(evidenceView({...b,required:["not there"]}).selected==="raw","missing raw");fail(()=>evidenceView({...b,exitCode:"0"}),"bad exit");
  for(let k=1;k<=32;k++){const raw=Array.from({length:k+2},(_,i)=>"line "+i).join("\n");const candidate="line "+k;const out=evidenceView({raw,exitCode:0,required:[candidate],contract:"literal-presence",candidate});check(out.view===candidate&&out.complete===false,"projection invariant "+k);}
  return n;
}
console.log('PASS: '+cases(phasePlan,taskGraph,evidenceView)+' peer core assertions');
const base={kind:'bug',risk:'low',size:'single',budget:'tight'};
const assert=(x,label)=>{if(!x)throw Error(label);};
assert(!route({...base,variantRisk:true}).skills.includes('variant-analysis'),'root cause gate');
assert(route({...base,variantRisk:true,rootCauseConfirmed:true}).skills.includes('variant-analysis'),'variant selected');
const m=route({...base,kind:'migration',mode:'off'});assert(m.skills.includes('safe-migration')&&m.independentReview==='required'&&m.blockers.includes('independent-review-unavailable'),'migration gate');
assert(route({...base,propertyTesting:true}).checks.includes('independent-property-and-replay'),'property gate');
assert(route({...base,kind:'review',deepReview:true}).checks.includes('deep-structural-and-security-review'),'deep review');
assert(route({...base,kind:'lookup'}).phases.length===0,'empty phase');
console.log('PASS: 6 route integration assertions');
