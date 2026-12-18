# Dynamic routing

The reference router is advisory and accepts explicit task facts; it does not infer natural-language intent, grant authority, run skills or install hooks. Start with [registry](../router/registry.json), not skill bodies. Use [context efficiency](context-efficiency.md) for memory and tool loading.

`node router/cli.mjs '{"kind":"feature","risk":"medium","size":"multi","budget":"tight","reviewAvailable":true}'`

Required facts: kind, risk (low/medium/high), size (single/multi/large), budget (tight/normal/ample). Optional boolean facts are defined by route.mjs; set them from verified host capabilities, project requirements and task scope, not guesses. Unknown/invalid facts are rejected. Set reviewRequired/approvalPending when project authority requires them. The router cannot establish permissions; check authority separately. It returns selected skills, checks and blockers. Off disables Ponytail simplification only. User mode override is honored subject to safety and correctness; in Claude Code the person sets it with the task band or `/task-mode` (see plugins.md). Re-route when risk/scope changes.

## Fact definitions

- **risk**: `high` if the task would do any of: publish or change shared remote state (push, merge, PR, issue/comment, release, deploy); delete or overwrite data, branches or history; change live/deployed tools or global agent configuration; operate a physical device; touch frozen evidence, gates or baselines; run or install third-party code; handle secrets or money. Otherwise `low` or `medium`; these route identically. `high` makes independent review mandatory for engineering kinds and for any write, adds planning (full mode) when `writes:true`, and keeps log output raw (no RTK preview) either way. So the question is blast radius, not technical difficulty.
- **size**: `single` = one file or one focused change; `multi` = 2–9 files or several steps; `large` = 10+ files or several independent parts.
- **writes**: `true` for any requested change, including one conditional on a check passing. For `kind:"ci"`, omission has the same diagnosis-only behavior as `writes:false`, including worker Git checks. In diagnosis-only CI and bug tasks, collaboration stays in diagnosis and does not add an implementation phase. Request an authorized repair with `writes:true`. When unclear, route `writes:false` first and re-route before the first edit (see Investigation before repair).
- **follow-ups**: short follow-ups ("try again", "same for X") carry forward the last routed facts unless scope or risk changes.

Labeled examples for comparing a baseline with a candidate: [`evals/router-facts/`](../evals/router-facts/README.md).

## Investigation before repair

Set `writes:false` for “investigate, do not change.” A bug keeps evidence collection and diagnosis, without an implementation phase or a fix/regression requirement; follow only read-only steps from the debugger. Existing evidence and permitted non-mutating checks are usable, but stop before changing files or creating fixtures. Explicit read-only CI diagnosis keeps Git discipline in the diagnosis phase. Both explicit and default read-only tasks reject tooling `local-edit` and `rename`; read operations remain available. Required project reviews, approval checks and verification of evidence claims still apply.

After explicit authority to repair, re-route with `writes:true` and carry forward still-current evidence and revision. Omitted `writes` preserves legacy per-kind routing and never grants permission. For example, set `"kind":"bug","writes":false` for diagnosis; change to `"writes":true` only for an authorized repair.

## Skill authority and verification

Non-exhaustive review, audit, feedback and repository-scout routes add the check `report-unchecked-scope`: the report ends with what was not checked.

One authority per job: GPU debugging, verification, gate design, search and Git/CI; Ponytail implementation complexity and technical review/audit; adapted Superpowers planning, execution, review orchestration, skill evaluation and session diagnosis. Review-work coordinates Ponytail review rather than repeating it. Own approved host adapters inject a short bootstrap; no upstream bootstrap, automatic installation or telemetry. Both upstream source trees are pinned; local canonical skills are loaded selectively. GPU files are preserved verbatim; hardware-specific examples are not portable prerequisites. Required external verification takes precedence over the local-first search heuristic.

Run `node tests/router.test.mjs` (Node 18+). Tests cover decision logic, not actual model behavior, installed plugins or live host execution. Host adapter candidates exist; live validation and behavioral A/B qualification remain pending.

## Phase-aware extension

The route now returns phases with primary and support IDs, not instructions to preload all bodies. All skills remain listed for audit compatibility. Mandatory safety/checks/blockers are never truncated. New kind migration always plans and requires independent review; variantRisk with rootCauseConfirmed enables sibling-defect analysis for bug/CI; propertyTesting requests independent properties; deepReview adds a structural/security review check. For property testing or deep review read the corresponding on-demand reference. For dependency validation use router/task-graph.mjs; graph layers do not imply safe shared-state parallelism. No natural-language classifier, pre-model routing hook, or automated feedback is claimed.

## Model orchestration extension

Optional execution facts produce a model/role plan and propagate its blockers. See [model orchestration](model-orchestration.md). Existing callers without execution retain previous behavior. No host controls or model calls are executed by the router.

## Tool planning

Optional tooling facts select navigation and output preview via router/tool-plan.mjs; see examples/tool-routing.json and tooling-setup.md. Verified means host capability checked for the current operation, language and worktree, not merely installed. No installation or dispatch permission. RTK defaults raw unless a qualified summary contract and original evidence are supplied. Existing routes without tooling unchanged.

Repository governance: kind `governance` selects repository-governance-bootstrap. Default read-only audit; set writes=true for explicitly authorized modifications. Existing Git and verification rules remain binding. Administrative settings are never authorized by a route.

Markdown: kind `markdown` selects markdown-governance. Collaboration: kind `collaboration` or `crossModelCollaboration:true` selects repository-agent-collaboration. Standalone kinds default read-only; writes=true activates write governance. These skills complement execution/model/review planning.

Domain routes: kind `web-design`, `fiction`, `repository-scout` default read-only; web/fiction writes require explicit writes=true. `webDesign:true` / `fictionProse:true` can supplement an existing engineering kind. Scout rejects writes=true; separate authorized task needed for execution or adoption. Standalone fiction forces code-simplification mode off and does not load Ponytail technical review. Domain checks are advisory; no runtime/browser/network authorization. See [domain research](../research/domain-skills.md).

## Scoped review

For `kind:"review"`, `"audit"`, or `"feedback"`, use optional `reviewScope`:

- `fiction`: load the fiction skill in the review phase for story facts, POV, voice and continuity. No code-diff method is selected for the manuscript.
- `technical`: use the existing engineering review for code.
- `mixed`: use one review brief with separate manuscript and code targets. Apply fiction criteria to the manuscript and engineering criteria to the code; load each skill once.

Omitting `reviewScope` preserves existing skills, including the additive `fictionProse:true` hint. Because that hint cannot tell a manuscript-only review from a mixed one, a read-only review also gets the `declare-review-scope` check: re-route with `reviewScope:"fiction"` for a manuscript alone, so the code-review skills are dropped. Do not pass a contradictory hint with an explicit scope: `reviewScope:"fiction"` rejects `webDesign:true`. For manuscript and web/code review together use `mixed`; technical web review may use `technical` with `webDesign:true`. Scoped review is read-only; perform authorized fixes as a separate task. Required reviewer checks, unavailable-reviewer blockers, and native orchestration boundaries still apply across all scopes.

Scout also rejects write tooling operations `rename` and `local-edit` at the tool planner boundary, including CLI composition; read operations remain advisory.

## Exhaustive audit

`exhaustiveAudit:true` is valid only with `kind:"audit"` and selects exhaustive-audit in place of ponytail-audit; review-work still coordinates and each skill loads once. Set it only when the user explicitly asks for an exhaustive, coverage-tracked, multi-round or resumed audit; an ordinary audit request keeps ponytail-audit. The route is read-only: it rejects `writes:true`, write tooling, `fictionProse:true`, `propertyTesting:true` and any `reviewScope` other than `technical`, and adds ledger, resume-invalidation and partial-report checks. Required reviewers and blockers are unchanged. See the [skill](../skills/exhaustive-audit/SKILL.md) and its [ledger contract](../skills/exhaustive-audit/references/ledger.md).

## Worker slice

`node router/worker-cli.mjs '{"phase":"implement","writes":true,"risk":"high","size":"single"}'` says which skills one dispatched worker should get for its phase (`discover`, `design`, `diagnose`, `implement`, `review`, `verify`). Output: `{"contract":2,"skills":[…],"mode":"lite"|"full"|…|null,"checks":[…],"source":"task"|"phase-default","advisoryOnly":true}`; invalid input exits 2. With optional `task` (full router facts) the skills are `route(task)` skills in that phase, plus `verify` when `writes` is true; without it, a default task per phase is routed. Only registry entries whose `audience` is `worker` or `both` are returned: skills that coordinate agents, plan the whole task or act for the main session are `controller` and are never handed to a worker. `mode` is the ponytail mode and is null when ponytail is not among the skills. Without `task`, `risk` and `size` decide only that mode; with `task`, a worker introducing high risk or writing beyond the parent's effective write scope must re-route first (exit 2). Otherwise the parent determines selection and the outer `writes` adds verification. `writes:false` gives a worker that gets evidence-first-debugging the check `diagnosis-only-stop-before-write`, even when the task itself may write. A phase may yield no skills. The slice is advisory and `route()` output is unchanged.
