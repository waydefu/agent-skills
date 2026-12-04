import {modelPlan} from '../router/model-plan.mjs';
import {route} from '../router/route.mjs';
function modelCases(modelPlan,route){
  const profile=(units,effort="inherit",speed="inherit")=>({effort,speed,units});
  const model=(id,units,roles=["controller","research","implementation","review"])=>({id,available:true,authorized:true,roles,profiles:[profile(units),profile(units*2,"high","fast")]});
  const host={delegation:true,perAgentModel:true,effortControl:true,speedControl:true,nativeState:"off"};
  const cfg={host,currentModel:"main",models:[model("main",10),model("worker",3,["research","implementation"]),model("reviewer",7,["review"])],lanes:[{id:"impl",role:"implementation"}],maxWorkers:3,maxConcurrent:2};
  const task={kind:"feature",risk:"high",size:"large",budget:"ample",independentTasks:true,agentsAvailable:true,reviewAvailable:true};
  const run=(t={},c={})=>{const f={...task,...t};return modelPlan(f,route(f),{...cfg,...c});};
  let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
  const v=run();check(v.plannedMode==="heterogeneous"&&v.assignments.length===3&&v.estimatedUnits===20,"adaptive");check(v.assignments.find(x=>x.role==="review").id==="independent-review","review identity");
  check(run({},{mode:"homogeneous"}).plannedMode==="homogeneous","same model");check(run({},{mode:"single"}).blockers.includes("single-agent-conflicts-with-required-review"),"mandatory review");
  check(run({risk:"low",size:"single"},{lanes:[],mode:"single"}).plannedMode==="single","simple single");
  check(run({},{host:{...host,perAgentModel:false}}).plannedMode==="homogeneous","capability fallback");
  check(run({},{host:{...host,perAgentModel:false},mode:"heterogeneous"}).blockers.includes("per-agent-model-control-unavailable"),"strict heterogeneous");
  check(run({},{host:{...host,perAgentModel:false},mode:"heterogeneous",fallbackAuthorized:true}).plannedMode==="homogeneous","authorized fallback");
  check(run({},{host:{...host,nativeState:"on"}}).orchestrator==="native"&&run({},{host:{...host,nativeState:"on"}}).assignments.length===0,"one orchestrator");
  check(run({},{host:{...host,nativeState:"on"},budgetLimit:100}).blockers.includes("native-budget-not-enforceable"),"native budget");
  check(run({},{host:{...host,nativeState:"unknown"}}).blockers.includes("native-orchestration-state-unverified"),"unknown state");
  check(run({},{orchestrator:"native"}).blockers.includes("native-workflow-not-active"),"native inactive");
  check(run({},{speed:"fast",effort:"high"}).blockers.includes("premium-speed-not-authorized"),"premium consent");
  check(run({},{speed:"fast",effort:"high",premiumAuthorized:true}).estimatedUnits===40,"premium estimate");
  check(run({},{speed:"fast",effort:"high",premiumAuthorized:true,host:{...host,speedControl:false}}).blockers.includes("speed-control-unavailable"),"speed capability");
  check(run({},{effort:"max"}).blockers.includes("no-qualified-profile:controller"),"unsupported effort");
  check(run({},{budgetLimit:39,retryReserve:1}).blockers.includes("estimated-budget-exceeded"),"retry reservation");
  check(run({},{budgetLimit:40,retryReserve:1}).estimatedUnits===40,"budget equality");
  check(run({},{budgetLimit:20,usedUnits:1}).blockers.includes("estimated-budget-exceeded"),"prior use");
  check(run({},{maxWorkers:1}).blockers.includes("worker-budget-exceeded"),"worker limit");
  check(run({},{maxConcurrent:0}).blockers.includes("worker-budget-exceeded"),"zero concurrency");
  check(run({},{lanes:[]}).blockers.includes("independent-lanes-not-specified"),"missing lanes");
  check(run({},{models:[{...model("main",10),authorized:false}]}).blockers.includes("current-model-unavailable-or-unauthorized"),"authorization");
  check(run({},{models:[{...model("main",10),profiles:[profile(null)]}],budgetLimit:100}).blockers.includes("budget-estimate-unknown"),"unknown estimate");
  check(run({},{models:[model("main",10,["controller"]),model("worker",3,["implementation"])]}).blockers.includes("no-qualified-profile:review"),"competence gate");
  check(run().dispatchAuthorized===false,"no dispatch permission");
  check(run({approvalPending:true}).blockers.includes("approval-pending"),"existing gate");
  let bad=false;try{run({},{lanes:[{id:"impl",role:"implementation"},{id:"impl",role:"research"}]});}catch(e){bad=e instanceof TypeError;}check(bad,"duplicate lane");
  for(const budgetLimit of [-1,1.2,Infinity]){let ok=false;try{run({},{budgetLimit});}catch(e){ok=e instanceof TypeError;}check(ok,"invalid budget");}
  const mixed=run({},{premiumAuthorized:true,rolePreferences:{review:{effort:"high",speed:"fast"}}});
  check(mixed.assignments.find(a=>a.role==="review").effort==="high"&&mixed.assignments.find(a=>a.role==="implementation").effort==="inherit"&&mixed.estimatedUnits===27,"role-specific profile");
  check(run({},{rolePreferences:{review:{speed:"fast"}}}).blockers.includes("premium-speed-not-authorized"),"role premium consent");
  check(run({},{host:{...host,observedSpeed:"fast"}}).blockers.includes("premium-speed-not-authorized"),"inherited premium");
  check(run({},{host:{...host,nativeState:"on"},speed:"fast"}).blockers.includes("premium-speed-not-authorized"),"native premium consent");
  check(run({},{rolePreferences:{review:{effort:"max"}}}).blockers.includes("no-qualified-profile:review"),"role effort not available");
  // Validate capabilities only for roles in a known framework plan.
const singleTask={risk:"low",size:"single"};
const inactiveResearch={mode:"single",lanes:[{id:"investigate",role:"research"}],rolePreferences:{research:{speed:"ultrafast",effort:"max"}}};
const inactivePlan=run(singleTask,{...inactiveResearch,host:{...host,speedControl:false,effortControl:false}});
check(inactivePlan.assignments.length===1&&inactivePlan.estimatedUnits===10&&inactivePlan.blockers.length===0,"inactive research cannot block a single controller");
check(run({},{rolePreferences:{research:{speed:"fast",effort:"max"}},host:{...host,speedControl:false,effortControl:false}}).blockers.length===0,"inactive research ignored when other workers are active");
const activeResearch={lanes:inactiveResearch.lanes,rolePreferences:inactiveResearch.rolePreferences};
check(run({},activeResearch).blockers.includes("premium-speed-not-authorized"),"active research still requires premium consent");
check(run({},{...activeResearch,premiumAuthorized:true,host:{...host,speedControl:false}}).blockers.includes("speed-control-unavailable"),"active research requires speed control");
check(run({},{...activeResearch,premiumAuthorized:true,host:{...host,effortControl:false}}).blockers.includes("effort-control-unavailable"),"active research requires effort control");
for(const nativeState of ["on","unknown"]){
  check(run(singleTask,{...inactiveResearch,host:{...host,nativeState}}).blockers.includes("premium-speed-not-authorized"),"do not discount premium when native roles cannot be verified");
}
check(run(singleTask,{...inactiveResearch,premiumAuthorized:true,host:{...host,nativeState:"unknown"}}).blockers.includes("native-orchestration-state-unverified"),"premium authorization does not verify native state");
check(run(singleTask,{mode:"single",speed:"fast",effort:"max",rolePreferences:{controller:{speed:"inherit",effort:"inherit"}},host:{...host,speedControl:false,effortControl:false}}).assignments.length===1,"effective controller overrides shadow inactive defaults");

const pendingUnknown=run(singleTask,{...inactiveResearch,host:{...host,nativeState:"unknown"}});
check(pendingUnknown.blockers.includes("premium-speed-not-authorized")&&pendingUnknown.blockers.includes("native-orchestration-state-unverified")&&pendingUnknown.dispatchAuthorized===false&&pendingUnknown.assignments.length===0,"independent native state and premium gates survive together");
const pendingNative=run({approvalPending:true},{host:{...host,nativeState:"on"},speed:"fast",orchestrator:"framework",mode:"single",budgetLimit:100});
check(pendingNative.orchestrator==="native"&&pendingNative.assignments.length===0&&pendingNative.dispatchAuthorized===false&&["approval-pending","premium-speed-not-authorized","disable-native-before-framework-dispatch","native-topology-not-verified","native-budget-not-enforceable","native-independent-review-not-verified"].every(x=>pendingNative.blockers.includes(x)),"native owner and all independent blockers retained");

const integrated=route({...task,execution:{...cfg,maxWorkers:1}});check(integrated.blockers.includes("worker-budget-exceeded")&&integrated.execution.dispatchAuthorized===false,"route propagates blockers");
  return n;
}
console.log('PASS: '+modelCases(modelPlan,route)+' model planner assertions');

function heterogeneousCases(modelPlan,route){
 const task={kind:"feature",risk:"high",size:"large",budget:"ample",independentTasks:true,agentsAvailable:true,reviewAvailable:true};
 const model=(id,units,roles)=>({id,available:true,authorized:true,roles,profiles:[{effort:"inherit",speed:"inherit",units}]});
 const host={delegation:true,perAgentModel:true,effortControl:true,speedControl:true,nativeState:"off"};
 const cfg={host,currentModel:"main",mode:"heterogeneous",budgetLimit:25,maxWorkers:2,maxConcurrent:2,lanes:[{id:"impl",role:"implementation"}],models:[model("main",10,["controller","implementation","review"]),model("worker",30,["implementation"]),model("reviewer",2,["review"])]};
 const run=(overrides={})=>route({...task,execution:{...cfg,...overrides}}).execution;
 let n=0;const check=(ok,label)=>{if(!ok)throw Error(label);n++};
 const first=run();
 check(first.estimatedUnits===22&&first.blockers.length===0&&first.plannedMode==="heterogeneous","reported 25-unit regression: "+first.estimatedUnits+" "+first.blockers.join(","));
 check(first.assignments.map(a=>a.model).join(",")==="main,main,reviewer","cheapest role choices");
 check(run({budgetLimit:22}).blockers.length===0,"exact budget");
 check(run({budgetLimit:21}).blockers.includes("estimated-budget-exceeded"),"genuinely over budget");
 check(run({retryReserve:1,budgetLimit:45,usedUnits:1}).estimatedUnits===44&&run({retryReserve:1,budgetLimit:45,usedUnits:1}).blockers.length===0,"retry and used boundary");
 check(run({retryReserve:1,budgetLimit:44,usedUnits:1}).blockers.includes("estimated-budget-exceeded"),"retry and prior usage retained");
 const main=cfg.models[0];
 const premium=[main,model("worker",30,["implementation"]),model("reviewer",12,["review"])];
 const second=run({models:premium,budgetLimit:32});
 check(second.estimatedUnits===32&&second.blockers.length===0&&second.assignments[2].model==="reviewer","minimum positive replacement delta");
 const unknown=[main,model("unknown-worker",null,["implementation"]),model("reviewer",12,["review"])];
 check(run({models:unknown,budgetLimit:32}).estimatedUnits===32,"known alternative preferred over unknown");
 const unknownOnly=[main,model("unknown-worker",null,["implementation"])];
 check(run({models:unknownOnly}).blockers.includes("budget-estimate-unknown")&&run({models:unknownOnly}).plannedMode==="heterogeneous","unknown strict alternative remains blocked");
 check(run({models:[main]}).blockers.includes("heterogeneous-models-not-realized"),"strict impossible topology");
 check(run({models:[main],fallbackAuthorized:true,budgetLimit:30}).plannedMode==="homogeneous"&&run({models:[main],fallbackAuthorized:true,budgetLimit:30}).blockers.length===0,"explicit fallback unchanged");
 check(run({models:[main,{...model("cheap",0,["implementation"]),authorized:false},model("reviewer",12,["review"])],budgetLimit:32}).estimatedUnits===32,"unauthorized cheaper model excluded");
 check(run({models:[main,model("worker",30,["implementation"]),{...model("reviewer",2,["review"]),available:false}],budgetLimit:25}).blockers.includes("estimated-budget-exceeded"),"unavailable cheaper model excluded");
 check(run({models:[model("main",Number.MAX_SAFE_INTEGER,["controller","implementation","review"]),model("reviewer",1,["review"])],budgetLimit:Number.MAX_SAFE_INTEGER}).blockers.includes("estimate-overflow"),"overflow blocked");
 // Independent exhaustive oracle: controller fixed; enumerate each eligible
 // implementation/review pair, reject homogeneous pairs, compare minimum.
 const values=[0,2,10,12,30,null];
 for(const w of values)for(const v of values){
  const models=[main,model("worker",w,["implementation"]),model("reviewer",v,["review"])];
  const pairs=[[10,v],[w,10],[w,v]].filter(pair=>pair.every(x=>x!==null));
  const expected=pairs.length?10+Math.min(...pairs.map(([x,y])=>x+y)):null;
  const actual=run({models,budgetLimit:100});
  check(actual.plannedMode==="heterogeneous"&&actual.estimatedUnits===expected&&(expected===null?actual.blockers.includes("budget-estimate-unknown"):actual.blockers.length===0),"oracle "+w+"/"+v);
 }
 return n;
}
console.log('PASS: '+heterogeneousCases(modelPlan,route)+' heterogeneous budget regression/oracle assertions');
