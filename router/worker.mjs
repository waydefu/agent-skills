import { route, legacyWriteKind } from './route.mjs';
// Pure advisory worker slice: which skills one dispatched worker gets for its phase. No file, network, shell or host side effects.
const phases = ["discover", "design", "diagnose", "implement", "review", "verify"];
// Default facts per phase when the caller has no task facts: the plainest task kind, one reason each.
const defaults = {
  discover: { kind: "lookup", why: "reading to find facts is a lookup; nothing more specific is known" },
  design: { kind: "feature", why: "design work is plainest as a feature; the planning skills are controller-only" },
  diagnose: { kind: "bug", why: "diagnosis is the bug path (evidence-first debugging)" },
  implement: { kind: "edit", why: "the plainest change is an edit; writes decides the write skills" },
  review: { kind: "review", why: "a review phase is the review kind" },
  verify: { kind: "edit", verificationClaim: true, why: "verification is a claim about a change; verificationClaim selects it" }
};
// Checks handed to a worker, each tied to a skill it was given; a check without such a skill stays with the controller. tests/worker.test.mjs proves route() emits each one.
export const skillChecks = {
  "safe-git-ci-discipline": ["bind-head-and-authority"],
  "evidence-first-debugging": ["reproduce-and-classify", "diagnosis-only-stop-before-write", "confirm-root-cause-before-variant-search"],
  "evidence-first-gate-test-design": ["negative-and-legal-boundary-tests", "independent-property-and-replay"],
  "verification-integrity": ["claim-bound-evidence"],
  "web-design-engineering": ["verify-visual-and-interaction-evidence"],
  "fiction-prose-craft": ["preserve-story-facts-and-voice", "review-prose-coherence-and-voice", "report-unchecked-scope"],
  "repository-scout": ["pin-revision-and-trace-source", "report-unchecked-scope"],
  "variant-analysis": ["classify-sibling-defects"],
  "ponytail-review": ["report-unchecked-scope"],
  "ponytail-audit": ["report-unchecked-scope"]
};
export function workerSlice(input, registry) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Expected worker facts object");
  if (!registry || typeof registry !== "object" || Array.isArray(registry) || !Object.keys(registry).length) throw new TypeError("Expected registry");
  for (const [id, e] of Object.entries(registry)) if (!e || !["controller", "worker", "both"].includes(e.audience)) throw new TypeError("Registry entry without valid audience: " + id);
  for (const k of Object.keys(input)) if (!["phase", "writes", "risk", "size", "task"].includes(k)) throw new TypeError("Unknown worker fact: " + k);
  const { phase, writes, risk, size, task } = input;
  if (!phases.includes(phase)) throw new TypeError("Invalid or missing phase");
  if (typeof writes !== "boolean") throw new TypeError("Invalid or missing writes");
  if (!["low", "medium", "high"].includes(risk)) throw new TypeError("Invalid or missing risk");
  if (!["single", "multi", "large"].includes(size)) throw new TypeError("Invalid or missing size");
  if (task !== undefined && (!task || typeof task !== "object" || Array.isArray(task))) throw new TypeError("Invalid task");
  const facts = task ?? (({ why, ...d }) => ({ ...d, risk, size, budget: "normal", writes }))(defaults[phase]);
  const decision = route(facts);
  if (task && writes && !(task.writes ?? legacyWriteKind(task.kind)))
    throw new TypeError("Worker exceeds read-only task; re-route the parent before writing");
  if (task && risk === "high" && task.risk !== "high")
    throw new TypeError("Worker introduces high risk; re-route the parent first");
  const wanted = new Set(writes ? [phase, "verify"] : [phase]);
  const skills = [];
  for (const p of decision.phases) {
    if (!wanted.has(p.phase)) continue;
    for (const id of [p.primary, ...p.support]) {
      if (!Object.hasOwn(registry, id)) throw new TypeError("Skill not in registry: " + id);
      if (["worker", "both"].includes(registry[id].audience)) skills.push(id);
    }
  }
  const checks = [...new Set(skills.flatMap(id => skillChecks[id] ?? []))].filter(c => decision.checks.includes(c));
  // A read-only worker may serve a writing task: its own stop rule does not depend on the task's facts.
  if (!writes && skills.includes("evidence-first-debugging") && !checks.includes("diagnosis-only-stop-before-write")) checks.push("diagnosis-only-stop-before-write");
  // ponytail has no default of its own ("use selected mode"), so its mode travels with it.
  return { contract: 2, skills, mode: skills.includes("ponytail") ? decision.mode : null, checks, source: task ? "task" : "phase-default", advisoryOnly: true };
}
