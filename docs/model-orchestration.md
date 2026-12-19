# Capability-aware model orchestration (development)

Independent axes: Ponytail simplification (off/lite/full/ultra), engineering workflow (direct/inline/subagent), model topology preference (adaptive/single/homogeneous/heterogeneous), reasoning effort, service speed, and orchestration ownership. Single means one agent and one model; homogeneous means multiple distinct agent roles using one model; heterogeneous means multiple models. Adaptive may resolve to any topology. Same model with a separate reviewer is independent only if actually executed independently. No hardcoded provider model IDs or account entitlements.

## Model facts and budget

Supply optional execution object to existing route CLI; schema is validated in router/model-plan.mjs. Models are a local runtime registry of available/authorized IDs, independently assessed roles, and explicit effort/speed profiles with estimated units or null. Units must share one budget metric (e.g. local token estimate or credit units) and encompass a planned role run, not per-token prices; do not mix account windows, tokens or dollars. Use separate current observed totals for each quota pool; cross-provider allocation needs explicit permission and compatible evidence. The planner selects the cheapest qualified profile per role using supplied estimates, preserves the current controller model, and keeps role qualification as a hard filter. Explicit heterogeneous mode first checks whether those choices already use multiple models; otherwise it selects the least additional cost of one qualified distinct worker across all eligible roles. Under independent additive role costs and a fixed controller this yields the minimum known-cost heterogeneous assignment when one exists. Unknown costs are never treated as a known zero estimate; if no fully known assignment exists, a budget check remains blocked. Ties retain deterministic role order. Existing fallback authorization, retry reservation and review gates are unchanged. Requested effort/speed is exact; inherit means no change, not a confirmed actual provider setting. Optional rolePreferences override effort and/or speed by controller, research, implementation, or review. Select those profiles according to task difficulty, measured role competence, risk, and budget; do not assume that the same effort label means equal compute across providers. The output plannedMode is a proposal, not observed execution. A host can report observedSpeed; inherited known premium speed requires authorization too. Do not set premium speed without authorization or execute inherited premium settings without confirming consent. Per-agent model control must be verified. Unknown capability is not permission.

The planner uses verified lane IDs supplied by the controller, only when the skill route supports delegation. It reserves a separate reviewer when required, including same-model independent review. Explicit single-agent mode conflicts with a mandatory independent reviewer rather than silently dropping the gate. An explicit heterogeneous preference may fall back only when fallbackAuthorized is true; adaptive can use one model on constrained hosts. maxWorkers includes reviewers; maxConcurrent is an advisory worker concurrency limit; retryReserve reserves additional estimated runs per role. budgetLimit, usedUnits and estimates are nonnegative safe integers or null where documented; unknown estimates fail a requested budget check. Estimate is not actual enforcement, provider quota, or a guarantee; runtime must recheck remaining limits before each call and reserve final verification. Never retry denied/quota failures or switch provider/account to evade limits. Escalate only after evidence and within authorized profiles; reroute on new observations. Do not expand a single task into agents merely because a premium mode exists.

## Resource facts

`execution.resources` is optional; without it the plan is unchanged. The planner never measures: the device owner (GPU for F8) supplies the facts and its own tier table, so device rules stay out of this repository. Refs [#41](https://github.com/waydefu/agent-skills/issues/41).

```json
{"now":"2026-12-08T10:00:00Z","maxAgeSeconds":300,
 "memAvailableMB":{"value":3500,"source":"/proc/meminfo MemAvailable","observedAt":"2026-12-08T09:59:30Z"},
 "tiers":[{"minMemAvailableMB":1500,"maxWorkers":1,"maxConcurrent":1},{"minMemAvailableMB":3000,"maxWorkers":3,"maxConcurrent":3}]}
```

- `now` is the caller's clock, so the planner stays pure; `maxAgeSeconds` defaults to 300.
- The highest tier at or below `memAvailableMB.value` caps `maxWorkers` and `maxConcurrent`; the lower of tier and config wins. Below every tier, no workers.
- Times are RFC 3339 with `Z` or an offset; anything else is rejected, because offset-less strings would be read in the host's time zone.
- A missing fact, one older than `maxAgeSeconds`, or one observed after `now` allows no workers. A plan that needs workers then carries `resource-facts-missing`, `-stale` or `-contradictory`; one that needs more workers than the tier allows carries `resource-tier-limits-workers`. A controller-only plan is unaffected; a required independent reviewer counts as a worker.
- Native workflows own their own delegation, so the caps are echoed with a note and not enforced.
- The result echoes `resources` with `status`, the measured value as a number, the chosen tier and the caps. Malformed facts or tiers are rejected.
- Only available memory is accepted for now. Thermal, quota and concurrent heavy jobs need their own evidence before they are added.

## Native orchestration

A native workflow already on owns delegation. Do not run a competing framework worker tree; the pure planner returns zero assignments. Native state unknown blocks planning/dispatch advice until checked. Explicit native requested but off is blocked; never toggle it automatically. Native mode cannot promise a strict cost cap, explicit topology or independent review without a separately verified runtime; when these are required, stop or arrange approved framework mode instead. Existing project blockers remain binding. No output grants dispatch authorization. User can change controls through supported client surfaces after review.

## Provider notes (verified 2026-12-03)

- Claude Code: [model configuration](https://code.claude.com/docs/en/model-config), [workflows](https://code.claude.com/docs/en/workflows), [fast mode](https://code.claude.com/docs/en/fast-mode). Ultracode is orchestration, independent of effort in v2.1.284+; legacy launch flag sets xhigh as well. Native workflow size guidance is a target, not a cap. Fast is speed/cost, not stronger reasoning. Subscription Fast uses usage credits per official docs; do not equate Ultra subscription with Ultracode or Fast availability. Observe active model, account caps, effective effort and workflow state through actual supported controls. Do not write settings automatically.
- OpenAI: [Ultrafast](https://developers.openai.com/api/docs/guides/ultrafast-mode), [reasoning](https://developers.openai.com/api/docs/guides/reasoning). Ultrafast is service tier, separate from effort and agent orchestration, with separate limits; API support does not imply a particular Codex UI/account supports it. For Codex use supported composer/host controls; do not pretend a prompt toggles speed.
- Antigravity, Hermes, OpenCode and local models: use supplied live model inventory and verified host capability mapping. No inferred availability based on model display names or upstream examples. Native model-control adapters, provider meters and actual dispatch are not implemented in this pass.

## Example

See examples/model-routing.json. Run node router/cli.mjs with its JSON contents as one argument; the example uses fictional model IDs and costs. Core tests: node tests/model-plan.test.mjs. This is a deterministic planner; actual host control, dynamic billing, native size-cap enforcement and behavior/quality comparisons remain pending.
