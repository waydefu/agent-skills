// Pure helpers for the exhaustive-audit coverage ledger. No file, network, shell or host side effects.
// The ledger is data the auditor maintains; these functions only validate it and derive coverage,
// report ordering, verdict and resume plans from it. They never read or judge the audited code.

export const DIMENSIONS=Object.freeze(["correctness","security","privacy","data-consistency","concurrency","architecture","performance","testing","dependencies","deployment","ui-ux","docs-governance"]);
export const UNIT_STATES=Object.freeze(["unread","read","reviewed","verified","blocked","not-applicable"]);
export const SEVERITIES=Object.freeze(["must-fix","should-fix","nice-to-have"]);
export const FINDING_STATUSES=Object.freeze(["confirmed","not-run","not-reproduced"]);
export const EXCLUSIONS=Object.freeze(["generated","vendor","binary","out-of-scope","removed"]);
const BUDGET_KINDS=["steps","minutes","tokens","quota"];
// Token and quota use cannot be counted by the auditor; only a host-reported figure is accepted.
const HOST_ONLY=new Set(["tokens","quota"]);
const DONE=new Set(["reviewed","verified","not-applicable"]);
const REVISION=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

const fail=(msg)=>{throw new TypeError("invalid ledger: "+msg);};
const text=(v)=>typeof v==="string"&&v.trim().length>0;
const obj=(v)=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const validPath=(p)=>text(p)&&!p.startsWith("/")&&!p.includes("\\")&&!p.split("/").some(s=>s===""||s==="."||s==="..");
const only=(o,keys,where)=>{for(const k of Object.keys(o))if(!keys.includes(k))fail(where+" has unknown field "+k);};

export function validateLedger(l){
  if(!obj(l))fail("expected object");
  only(l,["schemaVersion","revision","resumedFrom","scope","dimensions","units","findings","budget","blockers"],"ledger");
  if(l.schemaVersion!==1)fail("schemaVersion must be 1");
  if(typeof l.revision!=="string"||!REVISION.test(l.revision))fail("revision must be a full commit id");
  if(l.resumedFrom!==undefined&&(typeof l.resumedFrom!=="string"||!REVISION.test(l.resumedFrom)))fail("resumedFrom must be a full commit id");
  if(!text(l.scope))fail("scope required");
  if(!obj(l.dimensions))fail("dimensions required");
  for(const d of Object.keys(l.dimensions))if(!DIMENSIONS.includes(d))fail("unknown dimension "+d);
  for(const d of DIMENSIONS){
    const v=l.dimensions[d];
    if(!obj(v)||typeof v.applicable!=="boolean")fail("dimension "+d+" must state applicable");
    only(v,["applicable","reason"],"dimension "+d);
    if(!v.applicable&&!text(v.reason))fail("dimension "+d+" marked N/A without reason");
  }
  if(!Array.isArray(l.units)||l.units.length===0)fail("units required");
  const ids=new Set();
  for(const u of l.units){
    if(!obj(u))fail("unit must be object");
    only(u,["id","state","reason","exclusion","dependsOn","evidence"],"unit");
    if(!validPath(u.id))fail("unit id must be a relative path");
    if(ids.has(u.id))fail("duplicate unit "+u.id);
    ids.add(u.id);
    if(!UNIT_STATES.includes(u.state))fail("unit "+u.id+" has unknown state");
    if(u.evidence!==undefined&&(!Array.isArray(u.evidence)||!u.evidence.every(text)))fail("unit "+u.id+" evidence must be non-empty strings");
    if(u.state==="blocked"&&!text(u.reason))fail("blocked unit "+u.id+" needs reason");
    if(u.state==="not-applicable"&&(!EXCLUSIONS.includes(u.exclusion)||!text(u.reason)))fail("excluded unit "+u.id+" needs exclusion category and reason");
    if(u.state!=="not-applicable"&&u.exclusion!==undefined)fail("unit "+u.id+" has exclusion but is in scope");
    if(u.state==="verified"&&!(u.evidence?.length))fail("verified unit "+u.id+" needs evidence");
  }
  for(const u of l.units){
    if(u.dependsOn===undefined)continue;
    if(!Array.isArray(u.dependsOn)||u.dependsOn.some(d=>!ids.has(d)||d===u.id))fail("unit "+u.id+" has unknown or self dependency");
  }
  if(!Array.isArray(l.findings))fail("findings must be an array");
  const fids=new Set();
  for(const f of l.findings){
    if(!obj(f))fail("finding must be object");
    only(f,["id","severity","status","dimension","rootCause","locations","case","evidence","impact","fix","verification","stale"],"finding");
    if(!text(f.id)||fids.has(f.id))fail("finding id missing or duplicate");
    fids.add(f.id);
    if(!SEVERITIES.includes(f.severity))fail("finding "+f.id+" severity");
    if(!FINDING_STATUSES.includes(f.status))fail("finding "+f.id+" status");
    if(!DIMENSIONS.includes(f.dimension)||!l.dimensions[f.dimension].applicable)fail("finding "+f.id+" needs an applicable dimension");
    if(f.rootCause!==undefined&&!text(f.rootCause))fail("finding "+f.id+" rootCause");
    if(f.stale!==undefined&&typeof f.stale!=="boolean")fail("finding "+f.id+" stale");
    if(!Array.isArray(f.locations)||f.locations.length===0)fail("finding "+f.id+" needs locations");
    for(const loc of f.locations){
      if(!obj(loc))fail("finding "+f.id+" location");
      only(loc,["path","line"],"location");
      if(!ids.has(loc.path))fail("finding "+f.id+" location "+loc.path+" is not a ledger unit");
      if(loc.line!==undefined&&(!Number.isSafeInteger(loc.line)||loc.line<1))fail("finding "+f.id+" line");
    }
    for(const k of ["case","impact","fix","verification"])if(!text(f[k]))fail("finding "+f.id+" missing "+k);
    if(!Array.isArray(f.evidence)||f.evidence.length===0||!f.evidence.every(text))fail("finding "+f.id+" missing evidence");
  }
  if(l.budget!==undefined){
    if(!obj(l.budget))fail("budget");
    only(l.budget,["limits","exhausted"],"budget");
    if(typeof l.budget.exhausted!=="boolean"||!Array.isArray(l.budget.limits))fail("budget needs limits and exhausted");
    for(const b of l.budget.limits){
      if(!obj(b))fail("budget limit");
      only(b,["kind","limit","used","usedSource"],"budget limit");
      if(!BUDGET_KINDS.includes(b.kind))fail("budget kind");
      if(!Number.isFinite(b.limit)||!(b.limit>0))fail("budget limit must be a positive finite number");
      if(b.used!==undefined&&(!Number.isFinite(b.used)||b.used<0))fail("budget used");
      if(b.used!==undefined&&b.used>=b.limit&&!l.budget.exhausted)fail("budget "+b.kind+" reached its limit but exhausted is not true");
      if(b.used!==undefined&&!["counted","host"].includes(b.usedSource))fail("budget used needs usedSource");
      if(HOST_ONLY.has(b.kind)&&b.used!==undefined&&b.usedSource!=="host")fail(b.kind+" use must be host-reported, not estimated");
    }
  }
  if(l.blockers!==undefined){
    if(!Array.isArray(l.blockers))fail("blockers");
    for(const b of l.blockers){if(!obj(b)||!text(b.reason))fail("blocker needs reason");only(b,["reason","detail"],"blocker");}
  }
  return l;
}

// Coverage is computed from unit states only. Reading a file is not semantic review.
// With nothing in scope the ratio is null, never 0 or 1.
export function coverage(l){
  validateLedger(l);
  const byState=Object.fromEntries(UNIT_STATES.map(s=>[s,0]));
  for(const u of l.units)byState[u.state]++;
  const inScope=l.units.length-byState["not-applicable"];
  const semantic=byState.reviewed+byState.verified;
  return {total:l.units.length,inScope,semanticReviewed:semantic,ratio:inScope?semantic/inScope:null,byState,complete:l.units.every(u=>DONE.has(u.state))};
}

const rank=(f)=>SEVERITIES.indexOf(f.severity)*10+FINDING_STATUSES.indexOf(f.status);

// One entry per root cause; every location and every original finding (members) is kept.
// Group-level fields come from the highest-ranked member. Findings without rootCause stand alone.
export function report(l,{summaryLimit=10}={}){
  validateLedger(l);
  if(!Number.isSafeInteger(summaryLimit)||summaryLimit<0)throw new TypeError("summaryLimit must be a non-negative integer");
  const groups=new Map();
  for(const f of l.findings){
    const key=f.rootCause!==undefined?"rc:"+f.rootCause.trim():"id:"+f.id;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(f);
  }
  const entries=[...groups.values()].map(members=>{
    const best=members.reduce((a,b)=>rank(b)<rank(a)?b:a);
    const locations=[];
    for(const f of members)for(const loc of f.locations)if(!locations.some(x=>x.path===loc.path&&x.line===loc.line))locations.push(loc);
    const g={...best,ids:members.map(f=>f.id),locations,members:members.map(f=>structuredClone(f))};
    if(members.some(f=>f.stale))g.stale=true;
    return g;
  });
  const full=entries.sort((a,b)=>rank(a)-rank(b)||a.ids[0].localeCompare(b.ids[0]));
  const mustFix=full.filter(e=>e.severity==="must-fix");
  const rest=full.filter(e=>e.severity!=="must-fix").slice(0,Math.max(0,summaryLimit-mustFix.length));
  const summary=[...mustFix,...rest];
  return {full,summary,omittedFromSummary:full.length-summary.length};
}

// Precedence: a confirmed must-fix decides NOT-READY even on partial coverage; otherwise
// blockers, then incomplete or stale coverage, then unexecuted must-fix, then READY.
export function verdict(l){
  const cov=coverage(l);
  const open=l.findings.filter(f=>f.severity==="must-fix"&&f.status!=="not-reproduced");
  const confirmed=open.filter(f=>f.status==="confirmed"&&!f.stale);
  const stale=l.findings.filter(f=>f.stale).map(f=>f.id);
  const reasons=[];
  if(confirmed.length)reasons.push("confirmed-must-fix");
  if(l.blockers?.length)reasons.push("blockers");
  if(cov.byState.blocked)reasons.push("blocked-units");
  if(!cov.inScope)reasons.push("nothing-in-scope");
  if(!cov.complete)reasons.push("incomplete-coverage");
  if(l.budget?.exhausted)reasons.push("budget-exhausted");
  if(stale.length)reasons.push("stale-findings");
  if(open.some(f=>f.status==="not-run"))reasons.push("unexecuted-must-fix");
  let result="READY";
  if(confirmed.length)result="NOT-READY";
  else if(l.blockers?.length||cov.byState.blocked)result="BLOCKED";
  else if(!cov.complete||stale.length)result="PARTIAL";
  else if(open.length)result="NOT-READY";
  else if(!cov.inScope)result="PARTIAL";
  const residualRisk=["no-findings-is-not-zero-defects","static-review-is-not-runtime-verification"];
  for(const d of DIMENSIONS)if(!l.dimensions[d].applicable)residualRisk.push("dimension-not-applicable:"+d);
  for(const u of l.units)if(u.state==="not-applicable")residualRisk.push("excluded:"+u.id);
  for(const f of l.findings)if(f.status!=="confirmed")residualRisk.push(f.status+":"+f.id);
  return {verdict:result,reasons,coverage:cov,mustFix:open.map(f=>f.id),staleFindings:stale,residualRisk};
}

// Same revision: keep finished units and list the rest. New revision: units whose path changed,
// and every unit depending on them, return to unread; findings touching them become stale.
// Without a known change list every in-scope unit is reset: earlier PASS never carries over.
export function resume(prev,{revision,changedPaths}={}){
  validateLedger(prev);
  if(typeof revision!=="string"||!REVISION.test(revision))throw new TypeError("resume needs the current full commit id");
  const next=structuredClone(prev);
  if(revision===prev.revision){
    if(changedPaths?.length)throw new TypeError("changedPaths given for the same revision; resume at a new revision");
    return {ledger:next,todo:next.units.filter(u=>!DONE.has(u.state)).map(u=>u.id),skipped:next.units.filter(u=>DONE.has(u.state)).map(u=>u.id),invalidated:[],staleFindings:[],added:[]};
  }
  if(changedPaths!==undefined&&(!Array.isArray(changedPaths)||!changedPaths.every(validPath)))throw new TypeError("changedPaths must be relative paths");
  next.revision=revision;
  next.resumedFrom=prev.revision;
  // Budget and blockers belong to the earlier run; the new run recomputes them.
  if(next.budget){next.budget.exhausted=false;for(const b of next.budget.limits){delete b.used;delete b.usedSource;}}
  delete next.blockers;
  const known=Array.isArray(changedPaths);
  const hit=(id)=>!known||changedPaths.some(p=>p===id||p.startsWith(id+"/"));
  const invalid=new Set(next.units.filter(u=>u.state!=="not-applicable"&&hit(u.id)).map(u=>u.id));
  // Exclusions are rechecked only when their own path changed.
  for(const u of next.units)if(u.state==="not-applicable"&&known&&hit(u.id))invalid.add(u.id);
  let grew=true;
  while(grew){grew=false;for(const u of next.units)if(!invalid.has(u.id)&&u.state!=="not-applicable"&&u.dependsOn?.some(d=>invalid.has(d))){invalid.add(u.id);grew=true;}}
  for(const u of next.units)if(invalid.has(u.id)){u.state="unread";delete u.evidence;delete u.reason;delete u.exclusion;}
  const added=[];
  if(known)for(const p of changedPaths)if(!next.units.some(u=>u.id===p||p.startsWith(u.id+"/"))){next.units.push({id:p,state:"unread"});added.push(p);}
  const staleFindings=[];
  for(const f of next.findings)if(f.locations.some(loc=>invalid.has(loc.path))){f.stale=true;staleFindings.push(f.id);}
  validateLedger(next);
  return {ledger:next,todo:next.units.filter(u=>!DONE.has(u.state)).map(u=>u.id),skipped:next.units.filter(u=>DONE.has(u.state)).map(u=>u.id),invalidated:[...invalid],staleFindings,added};
}
