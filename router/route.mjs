import { phasePlan } from './phases.mjs';
import { modelPlan } from './model-plan.mjs';
import { toolPlan } from './tool-plan.mjs';
// Pure advisory routing. No file, network, shell or host side effects.
export const legacyWriteKind = kind => ["edit","feature","bug","refactor","release","skill","migration"].includes(kind);
export function route(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Expected task facts object");
  const kinds=["lookup","edit","feature","bug","refactor","review","audit","ci","release","gate","skill","session","help","metrics","debt","gain","feedback","migration","governance","markdown","collaboration","web-design","fiction","repository-scout"];
  const required={kind:kinds,risk:["low","medium","high"],size:["single","multi","large"],budget:["tight","normal","ample"]};
  const flags=["writes","behaviorChange","ambiguous","independentTasks","agentsAvailable","reviewAvailable","reviewRequired","externalEvidence","verificationClaim","approvalPending","simplify","bandAvailable","readAuthorized","variantRisk","rootCauseConfirmed","propertyTesting","deepReview","crossModelCollaboration","webDesign","fictionProse","exhaustiveAudit"];
  const allowed=[...Object.keys(required),...flags,"mode","execution","tooling","reviewScope"];
  for(const k of Object.keys(input)) if(!allowed.includes(k)) throw new TypeError("Unknown task fact: "+k);
  for(const [k,values] of Object.entries(required)) if(!values.includes(input[k])) throw new TypeError("Invalid or missing "+k);
  for(const k of flags) if(Object.hasOwn(input,k)&&typeof input[k]!=="boolean") throw new TypeError("Invalid "+k);
  if(Object.hasOwn(input,"mode")&&!["off","lite","full","ultra"].includes(input.mode)) throw new TypeError("Invalid mode");
  const f=input,k=f.kind;
  const scoped=Object.hasOwn(f,"reviewScope"),scope=scoped?f.reviewScope:undefined;
  if(scoped){
    if(!["review","audit","feedback"].includes(k)||!["fiction","technical","mixed"].includes(scope))throw new TypeError("invalid reviewScope for task kind");
    if(f.writes===true)throw new TypeError("scoped review is read-only; re-route separately for an authorized change");
    if(scope==="fiction"&&f.webDesign===true)throw new TypeError("fiction-only review conflicts with webDesign; use mixed review for both targets");
    if((scope==="technical"&&f.fictionProse===true)||(scope!=="technical"&&f.fictionProse===false))throw new TypeError("reviewScope conflicts with fictionProse");
  }
  const exhaustive=f.exhaustiveAudit===true;
  if(exhaustive){
    if(k!=="audit")throw new TypeError("exhaustiveAudit requires kind audit");
    if(f.writes===true)throw new TypeError("exhaustive audit is read-only; re-route separately for an authorized change");
    if(scoped&&scope!=="technical")throw new TypeError("exhaustive audit covers technical scope only");
    if(f.fictionProse===true)throw new TypeError("exhaustive audit covers technical scope only; fictionProse conflicts");
    if(f.propertyTesting===true)throw new TypeError("exhaustive audit is read-only; propertyTesting conflicts");
  }
  const proseOnly=scope==="fiction", proseReview=proseOnly||scope==="mixed";
  if(k==="repository-scout"&&f.writes)throw new TypeError("repository scout is read-only");
  const legacyWrites=legacyWriteKind(k);
  const readOnly=f.writes===false;
  const writes=f.writes??legacyWrites;
  // Read-only engineering still has the same risk and independent-review requirements.
  const engineering=writes||legacyWrites||["ci","gate","review","audit","feedback","governance","markdown","collaboration"].includes(k);
  const high=f.risk==="high";
  const skills=new Set(), checks=new Set(), blockers=new Set();
  const add=(id)=>skills.add(id);
  let workflow="direct";
  let mode=f.mode??(!writes?"off":f.simplify&&k==="refactor"?"ultra":f.size==="single"&&!high?"lite":"full");
  if(f.ambiguous&&writes&&f.mode===undefined) mode="off";
  if(k==="fiction"||proseOnly)mode="off";
  if(writes&&mode!=="off") add("ponytail");
  if(writes||k==="ci"){add("safe-git-ci-discipline");checks.add("bind-head-and-authority");}
  if(k==="bug"||k==="ci"){
    add("evidence-first-debugging");checks.add("reproduce-and-classify");
    if(readOnly)checks.add("diagnosis-only-stop-before-write");
  }
  if(f.externalEvidence)add("no-guess-search");
  if(k==="gate"){add("evidence-first-gate-test-design");checks.add("negative-and-legal-boundary-tests");}
  if(writes||f.verificationClaim||["ci","release","gate"].includes(k)){add("verification-integrity");checks.add("claim-bound-evidence");}
  if(!readOnly&&(f.behaviorChange||["bug","feature","refactor"].includes(k)))checks.add("regression-or-behavior-test");
  if(k==="governance"){add("repository-governance-bootstrap");checks.add("inventory-governance-and-live-settings");if(writes)checks.add("verify-governance-changes");}
  if(k==="markdown"){add("markdown-governance");checks.add("check-document-authority-and-index");}
  if(k==="collaboration"||f.crossModelCollaboration){add("repository-agent-collaboration");checks.add("bind-task-owner-worktree-and-evidence");}
  if(k==="web-design"||f.webDesign){add("web-design-engineering");checks.add("verify-visual-and-interaction-evidence");}
  if(k==="fiction"||f.fictionProse||proseReview){add("fiction-prose-craft");checks.add("preserve-story-facts-and-voice");}
  if(proseReview)checks.add("review-prose-coherence-and-voice");
  if(scope==="mixed")checks.add("bind-prose-and-code-review-targets");
  // Unscoped prose hint on a review cannot tell manuscript-only from mixed; keep both reviews, ask for the scope. Scoped review is read-only, so writes skip it.
  if(!scoped&&f.fictionProse===true&&f.writes!==true&&["review","audit","feedback"].includes(k))checks.add("declare-review-scope");
  if(k==="repository-scout"){add("repository-scout");checks.add("pin-revision-and-trace-source");}
  if(k==="migration"){add("safe-migration");checks.add("coexistence-rollback-and-consumer-evidence");}
  if(f.variantRisk&&["bug","ci"].includes(k)){if(f.rootCauseConfirmed){add("variant-analysis");checks.add("classify-sibling-defects");}else checks.add("confirm-root-cause-before-variant-search");}
  if(f.propertyTesting){add("evidence-first-gate-test-design");checks.add("independent-property-and-replay");}
  const planned=writes&&(f.size!=="single"||f.ambiguous||high||k==="migration");
  if(planned){add("design-and-plan");add("execute-plan");workflow=f.size==="large"&&f.independentTasks&&f.agentsAvailable&&(high||f.budget==="ample")?"subagent":"inline";checks.add("plan-ledger");}
  if(f.ambiguous&&writes)checks.add("resolve-material-design-decisions");
  if(k==="skill"){add("evaluate-skill");checks.add("frozen-behavior-evaluation");}
  const mandatoryReview=Boolean(f.reviewRequired)||(engineering&&high)||k==="release"||k==="migration";
  if(mandatoryReview||planned||f.deepReview||k==="review"||k==="audit"||k==="feedback"){
    if(!proseOnly){
      add("review-work");
      checks.add("review-spec-quality-and-risk");
      if(k!=="feedback"&&k!=="fiction")add(k==="audit"?(exhaustive?"exhaustive-audit":"ponytail-audit"):"ponytail-review");
      if(exhaustive){checks.add("coverage-ledger-bound-to-revision");checks.add("resume-invalidates-changed-units");checks.add("report-partial-or-blocked-not-complete");}
    }
    if(mandatoryReview&&!f.reviewAvailable)blockers.add("independent-review-unavailable");
  }
  if(f.deepReview){
    if(!proseOnly)checks.add("deep-structural-and-security-review");
    if(proseReview)checks.add("deep-plot-pov-and-continuity-review");
  }
  if(["review","audit","feedback","repository-scout"].includes(k)&&!exhaustive)checks.add("report-unchecked-scope");
  if(workflow==="subagent"&&!f.reviewAvailable){workflow="inline";blockers.add("subagent-review-unavailable");}
  if(k==="session"){add("diagnose-session");if(!f.readAuthorized)blockers.add("session-read-authorization-required");}
  if(k==="help")add("ponytail-help");
  if(k==="gain")add("ponytail-gain");
  if(k==="debt")add("ponytail-debt");
  if(k==="metrics"){if(f.bandAvailable)add("ponytail-band");else blockers.add("compatible-band-unavailable");}
  if(f.approvalPending||k==="release")checks.add("verify-required-authorization");
  if(f.approvalPending)blockers.add("approval-pending");
  const decision={mode,workflow,skills:[...skills],phases:phasePlan([...skills],{fictionReview:proseReview,ciDiagnosis:k==="ci"&&readOnly}),checks:[...checks],blockers:[...blockers],independentReview:mandatoryReview?"required":planned?"recommended":"conditional",advisoryOnly:true};
  if(scoped)decision.reviewScope=scope;
  if(Object.hasOwn(input,"execution")){decision.execution=modelPlan(input,decision,input.execution);decision.blockers=decision.execution.blockers;}
  if(Object.hasOwn(input,"tooling")){decision.tooling=toolPlan({...input,writes},input.tooling);decision.checks=[...new Set([...decision.checks,...decision.tooling.checks])];}
  return decision;
}
