// Pure advisory model/host selection. No calls, settings writes or entitlement discovery.
export function modelPlan(task,route,config){
  const isObj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
  const fail=msg=>{throw new TypeError(msg);};
  const strict=(o,keys,label)=>{if(!isObj(o)||Object.keys(o).some(k=>!keys.includes(k)))fail("invalid "+label);};
  strict(config,["host","models","currentModel","mode","orchestrator","speed","effort","premiumAuthorized","fallbackAuthorized","budgetLimit","usedUnits","maxWorkers","maxConcurrent","retryReserve","lanes","rolePreferences","resources"],"execution config");
  const h=config.host;
  strict(h,["delegation","perAgentModel","effortControl","speedControl","nativeState","observedSpeed"],"host");
  for(const k of ["delegation","perAgentModel","effortControl","speedControl"])if(typeof h[k]!=="boolean")fail("missing verified host "+k);
  if(!["off","on","unknown","unsupported"].includes(h.nativeState))fail("invalid native state");
  if("observedSpeed" in h&&!["standard","fast","ultrafast","unknown"].includes(h.observedSpeed))fail("invalid observed speed");
  const modes=["adaptive","single","homogeneous","heterogeneous"],speeds=["inherit","standard","fast","ultrafast"],efforts=["inherit","low","medium","high","xhigh","max"],roles=["controller","research","implementation","review"];
  const mode=config.mode??"adaptive",orchestrator=config.orchestrator??"auto",speed=config.speed??"inherit",effort=config.effort??"inherit";
  const overrides=config.rolePreferences??{};
  strict(overrides,roles,"role preferences");
  for(const [role,pref] of Object.entries(overrides)){strict(pref,["effort","speed"],"role preference "+role);if("effort" in pref&&!efforts.includes(pref.effort))fail("invalid role effort");if("speed" in pref&&!speeds.includes(pref.speed))fail("invalid role speed");}
  if(!modes.includes(mode)||!["auto","framework","native"].includes(orchestrator)||!speeds.includes(speed)||!efforts.includes(effort))fail("invalid model preference");
  for(const k of ["premiumAuthorized","fallbackAuthorized"])if(k in config&&typeof config[k]!=="boolean")fail("invalid "+k);
  const limit=config.budgetLimit??null,used=config.usedUnits??0,maxWorkers=config.maxWorkers??2,maxConcurrent=config.maxConcurrent??2,retryReserve=config.retryReserve??0;
  const uint=x=>Number.isSafeInteger(x)&&x>=0;
  if((limit!==null&&!uint(limit))||![used,maxWorkers,maxConcurrent,retryReserve].every(uint)||maxWorkers>100||maxConcurrent>100||retryReserve>10)fail("invalid budget or worker bounds");
  const resources="resources" in config?resourceCaps(config.resources,fail,strict,uint):null;
  if(!Array.isArray(config.models)||config.models.length>100||typeof config.currentModel!=="string"||!config.currentModel)fail("invalid model registry");
  const ids=new Set();
  for(const m of config.models){
    strict(m,["id","available","authorized","roles","profiles"],"model");
    if(typeof m.id!=="string"||!m.id||ids.has(m.id)||typeof m.available!=="boolean"||typeof m.authorized!=="boolean"||!Array.isArray(m.roles)||m.roles.some(x=>!roles.includes(x))||new Set(m.roles).size!==m.roles.length||!Array.isArray(m.profiles)||m.profiles.length>50)fail("invalid model record");
    ids.add(m.id);const seen=new Set();
    for(const p of m.profiles){strict(p,["effort","speed","units"],"profile");const key=p.effort+"/"+p.speed;if(!efforts.includes(p.effort)||!speeds.includes(p.speed)||seen.has(key)||!(p.units===null||uint(p.units)))fail("invalid profile");seen.add(key);}
  }
  const lanes=config.lanes??[];
  if(!Array.isArray(lanes)||lanes.length>100)fail("invalid lanes");
  const laneIds=new Set(["controller","independent-review"]);
  for(const l of lanes){strict(l,["id","role"],"lane");if(typeof l.id!=="string"||!l.id||laneIds.has(l.id)||!["research","implementation"].includes(l.role))fail("invalid or duplicate lane");laneIds.add(l.id);}
  const blockers=new Set(route.blockers),notes=[],assignments=[];
  const mandatory=route.independentReview==="required";
  const result=()=>({...(resources&&{resources}),requestedMode:mode,plannedMode:assignments.length===0?"unresolved":new Set(assignments.map(x=>x.model)).size>1?"heterogeneous":assignments.length>1?"homogeneous":"single",orchestrator:owner,assignments,estimatedUnits:estimate,budgetLimit:limit,usedUnits:used,maxConcurrent:concurrency,blockers:[...blockers],notes,advisoryOnly:true,dispatchAuthorized:false});
  let owner="framework",estimate=null,concurrency=0;
  const profileFor=role=>({effort:overrides[role]?.effort??effort,speed:overrides[role]?.speed??speed});
  const requestsPremium=profiles=>profiles.some(p=>["fast","ultrafast"].includes(p.speed)||(p.speed==="inherit"&&["fast","ultrafast"].includes(h.observedSpeed)));
  // Native orchestration may use roles the framework cannot enumerate.
  if(["on","unknown"].includes(h.nativeState)&&!config.premiumAuthorized&&requestsPremium([{effort,speed},...Object.keys(overrides).map(profileFor)])){
    blockers.add("premium-speed-not-authorized");
  }
  if(h.nativeState==="unknown"){blockers.add("native-orchestration-state-unverified");return result();}
  if(h.nativeState==="on"){
    owner="native";
    if(orchestrator==="framework")blockers.add("disable-native-before-framework-dispatch");
    if(mode==="single"||mode==="homogeneous"||mode==="heterogeneous")blockers.add("native-topology-not-verified");
    if(limit!==null)blockers.add("native-budget-not-enforceable");
    if(mandatory)blockers.add("native-independent-review-not-verified");
    notes.push("Native workflow owns delegation; no framework worker dispatch. Counts and costs are unknown. Native size guidance is not a hard cap.");
    if(resources)notes.push("Resource caps are not enforced on native workflows.");
    return result();
  }
  if(orchestrator==="native"){owner="none";blockers.add("native-workflow-not-active");return result();}
  const eligible=config.models.filter(m=>m.available&&m.authorized);
  const current=eligible.find(m=>m.id===config.currentModel);
  if(!current){blockers.add("current-model-unavailable-or-unauthorized");return result();}
  const tasks=[{id:"controller",role:"controller"}];
  const shouldDelegate=route.workflow==="subagent"&&mode!=="single";
  if(shouldDelegate){
    if(!h.delegation||!task.independentTasks){blockers.add("delegation-capability-or-independence-unverified");}
    else if(lanes.length===0){blockers.add("independent-lanes-not-specified");}
    else tasks.push(...lanes);
  }else if(lanes.length)notes.push("Unused lanes: current workflow does not require worker delegation.");
  if(mandatory){
    if(!task.reviewAvailable||!h.delegation){blockers.add("independent-review-unavailable");}
    else if(mode==="single"){blockers.add("single-agent-conflicts-with-required-review");}
    else tasks.push({id:"independent-review",role:"review"});
  }
  const requestedProfiles=tasks.map(t=>profileFor(t.role));
  if(requestsPremium(requestedProfiles)&&!config.premiumAuthorized){blockers.add("premium-speed-not-authorized");return result();}
  if(requestedProfiles.some(p=>p.speed!=="inherit")&&!h.speedControl){blockers.add("speed-control-unavailable");return result();}
  if(requestedProfiles.some(p=>p.effort!=="inherit")&&!h.effortControl){blockers.add("effort-control-unavailable");return result();}
  if(tasks.length-1>maxWorkers||((tasks.length>1)&&maxConcurrent===0)){blockers.add("worker-budget-exceeded");return result();}
  if(resources&&tasks.length>1){
    if(resources.status!=="fresh"){blockers.add("resource-facts-"+resources.status);return result();}
    if(tasks.length-1>resources.maxWorkers||resources.maxConcurrent===0){blockers.add("resource-tier-limits-workers");return result();}
  }
  const concurrentCap=Math.min(maxConcurrent,resources?.maxConcurrent??maxConcurrent);
  const topology=mode==="single"||mode==="homogeneous"||!h.perAgentModel?"same":"flexible";
  if(mode==="heterogeneous"&&!h.perAgentModel){if(!config.fallbackAuthorized){blockers.add("per-agent-model-control-unavailable");return result();}notes.push("Explicit fallback to one model; heterogeneous control unavailable.");}
  const alternatives=new Map();
  for(const t of tasks){
    const {speed:requestedSpeed,effort:requestedEffort}=profileFor(t.role);
    const pool=t.role==="controller"||topology==="same"?[current]:eligible;
    const options=[];
    for(const m of pool){
      if(!m.roles.includes(t.role))continue;
      for(const p of m.profiles){
        if(p.effort!==requestedEffort||p.speed!==requestedSpeed)continue;
        if((p.speed==="fast"||p.speed==="ultrafast")&&!config.premiumAuthorized)continue;
        options.push({id:t.id,role:t.role,model:m.id,effort:p.effort,speed:p.speed,units:p.units});
      }
    }
    options.sort((a,b)=>(a.units===null)-(b.units===null)||(a.units??0)-(b.units??0)||(a.model===current.id?-1:b.model===current.id?1:a.model.localeCompare(b.model)));
    if(!options.length){blockers.add("no-qualified-profile:"+t.role);continue;}
    assignments.push(options[0]);
    if(t.role!=="controller"){
      const other=options.find(x=>x.model!==current.id);
      if(other)alternatives.set(t.id,other);
    }
  }
  // Independent additive role costs: first take every cheapest qualified
  // option. If that already satisfies diversity, it is globally minimal.
  // Otherwise a single distinct worker suffices; choose the least extra
  // cost across ALL roles, never forcing the first eligible role to switch.
  if(mode==="heterogeneous"&&topology==="flexible"&&assignments.length===tasks.length&&assignments.every(a=>a.model===current.id)){
    let best=null;
    for(let i=0;i<assignments.length;i++){
      const a=assignments[i],other=alternatives.get(a.id);
      if(!other)continue;
      // Prefer a fully known estimate whenever possible. Unknown is not zero
      // cost. BigInt keeps delta comparisons exact at safe-integer boundaries.
      const unknownDelta=Number(other.units===null)-Number(a.units===null);
      const knownDelta=BigInt(other.units??0)-BigInt(a.units??0);
      if(!best||unknownDelta<best.unknownDelta||(unknownDelta===best.unknownDelta&&knownDelta<best.knownDelta))best={i,other,unknownDelta,knownDelta};
    }
    if(best)assignments[best.i]=best.other;
  }
  if(mode==="homogeneous"&&assignments.length<2)blockers.add("homogeneous-multi-agent-not-realized");
  if(mode==="heterogeneous"&&new Set(assignments.map(x=>x.model)).size<2&&!config.fallbackAuthorized)blockers.add("heterogeneous-models-not-realized");
  if(mode==="heterogeneous"&&new Set(assignments.map(x=>x.model)).size<2&&config.fallbackAuthorized)notes.push("Heterogeneous mode not realized; authorized same-model fallback only.");
  if(assignments.length===tasks.length&&assignments.every(x=>x.units!==null)){
    // Conservative reservation: every planned role may need retryReserve additional estimated runs.
    const n=assignments.reduce((sum,x)=>sum+x.units,0)*(retryReserve+1);
    if(Number.isSafeInteger(n)&&Number.isSafeInteger(used+n))estimate=n;
    else blockers.add("estimate-overflow");
  }
  if(limit!==null&&(estimate===null||used+estimate>limit))blockers.add(estimate===null?"budget-estimate-unknown":"estimated-budget-exceeded");
  if(estimate===null)notes.push("No complete comparable cost estimate; do not claim savings.");
  if(assignments.some(a=>a.speed==="inherit"))notes.push("Inherited speed is observed by host, not switched by planner; verify premium authorization before executing.");
  if(assignments.some(a=>a.effort==="inherit"))notes.push("Inherited effort is not a known numeric reasoning budget.");
  concurrency=Math.min(concurrentCap,Math.max(0,assignments.length-1));
  return result();
}

// Caller-measured resource facts (#41). The planner never measures; the device owner supplies
// the facts and its own tier table. Stale, missing or contradictory facts allow no workers.
function resourceCaps(r,fail,strict,uint){
  strict(r,["now","maxAgeSeconds","memAvailableMB","tiers"],"resources");
  const now=instant(r.now),maxAge=r.maxAgeSeconds??300;
  if(now===null||!uint(maxAge))fail("invalid resources clock");
  if(!Array.isArray(r.tiers)||!r.tiers.length||r.tiers.length>20)fail("invalid resource tiers");
  for(const t of r.tiers){strict(t,["minMemAvailableMB","maxWorkers","maxConcurrent"],"resource tier");if(![t.minMemAvailableMB,t.maxWorkers,t.maxConcurrent].every(uint)||t.maxWorkers>100||t.maxConcurrent>100)fail("invalid resource tier");}
  if(new Set(r.tiers.map(t=>t.minMemAvailableMB)).size!==r.tiers.length)fail("duplicate resource tier");
  const none=status=>({status,memAvailableMB:null,tier:null,maxWorkers:0,maxConcurrent:0});
  const m=r.memAvailableMB;
  if(m===undefined)return none("missing");
  strict(m,["value","source","observedAt"],"memAvailableMB fact");
  const at=instant(m.observedAt);
  if(!uint(m.value)||typeof m.source!=="string"||!m.source.trim()||at===null)fail("invalid memAvailableMB fact");
  if(at>now)return none("contradictory");
  if(now-at>maxAge*1000)return none("stale");
  const tier=[...r.tiers].sort((a,b)=>b.minMemAvailableMB-a.minMemAvailableMB).find(t=>m.value>=t.minMemAvailableMB);
  return tier?{status:"fresh",memAvailableMB:m.value,tier:tier.minMemAvailableMB,maxWorkers:tier.maxWorkers,maxConcurrent:tier.maxConcurrent}:{...none("fresh"),memAvailableMB:m.value};
}
// RFC 3339 with an explicit offset only: Date.parse reads offset-less strings in the host's time zone.
function instant(s){
  const m=typeof s==="string"&&/^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(s);
  const t=m?Date.parse(s):NaN;
  // Rejects rolled-over dates such as 02-30 and out-of-range times.
  if(Number.isNaN(t)||new Date(Date.parse(m[1]+"T00:00:00Z")).toISOString().slice(0,10)!==m[1])return null;
  return t;
}
