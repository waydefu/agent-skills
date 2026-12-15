# Product roadmap

Baseline: 2026-12-03, main `860cab5fbddf69121b009ca09c1155bc22ee502f`. Roadmap owns priorities; Issues own progress and evidence. [Architecture](ARCHITECTURE.md) maps implementation.

## Product goal

Shared with [waydefu/GPU](https://github.com/waydefu/GPU) (adopted 2026-12-08): make the device in use a fully dynamic, self-adapting, hardware-specialized AI-agent engineering workstation, optimizing the whole chain from user intent to correctly delivered result. Seek the global optimum of the engineering system, not the limit of any single model, tool or hardware part. The user only states intent and constraints. This repository targets all devices; the POCO F8 Ultra comes first.

Maximize four targets together: token conversion, work efficiency, engineering quality and execution precision.

Dynamic orchestration decides, from task nature, complexity, dependencies, model capability, live hardware resources and measured history: model, reasoning effort per model, agent count and concurrency, work assignment, tools, skill routing, quality governance (tests, verification and review scaled to risk), resource management (memory, CPU, GPU, temperature, power, model quota) and re-planning during execution.

Design principles:

1. Deterministic first: what code does reliably spends no model reasoning.
2. Minimum necessary: no extra skill loaded, agent dispatched or reasoning spent.
3. Global optimization: no local gain at the system's expense.
4. Deep hardware specialization: specialize to the measured device, F8 first; every other device stays supported.
5. Evidence-driven: measurable, reproducible, verifiable.
6. Continuous adaptation: task history, execution evidence and performance data keep correcting the orchestration policy.
7. Quality floor is not negotiable: lowest cost and shortest time only after quality and precision pass.

Final form, a closed loop: intent and constraints → adaptive orchestration core (task analysis, resource awareness, measured history, dynamic decision) → coordinated execution and deterministic verification → delivery → measurement, feedback, memory and continued optimization.

This repository's part: the skill catalog, routing and planning policy, and host packages. One explicitly installed package per supported host, one canonical catalog, one minimal bootstrap; preserve manual Markdown fallback, project authority, permission prompts and mandatory verification. GPU owns F8 device rules, live resource measurement and device tooling. Device facts enter routing as measured inputs, so one catalog serves every device with no per-device fork.

## Delivery sequence

| Track | Scope / acceptance | Issue |
| --- | --- | --- |
| R0 — baseline | Governance, pure JS planners and 26 canonical entries exist. #14/#15 merged and #16 evidence indexed; headless evidence does not qualify a host. Preserve audit #7/#8 and fixes #6/#13. | [#7](https://github.com/waydefu/agent-skills/issues/7), [#11](https://github.com/waydefu/agent-skills/issues/11) |
| R1 — install and use | Claude Code preview, then Hermes installable; Codex and Antigravity second, OpenCode candidate, Muse removed. Reliable discovery and routing, install/update/uninstall/rollback, identity and one bootstrap, behavior suite with a no-plugin baseline. | [#17](https://github.com/waydefu/agent-skills/issues/17) |
| R2 — upstream parity | Inventory Ponytail/Superpowers capabilities; port, replace, optionally integrate or defer with evidence. Pinned source is not runtime parity. | [#18](https://github.com/waydefu/agent-skills/issues/18) |
| R3 — planning/execution | Fix contract composition, model/tool selection, then authorized bounded host delegation, durable handoff and writer isolation. | [#19](https://github.com/waydefu/agent-skills/issues/19) |
| R4 — quality/efficiency | Context and trigger A/B, native Hook language prototypes, Chinese prose accuracy/complexity, domain task quality. | [#20](https://github.com/waydefu/agent-skills/issues/20) |
| R5 — exhaustive audit | Explicitly triggered, read-only `exhaustive-audit` (added 2026-12-07): coverage ledger bound to exact SHA and scope, twelve dimensions with explicit N/A, untruncated findings, resume and SHA-invalidation contract, budget with PARTIAL/BLOCKED. Reuses existing review skills; `ponytail-audit` stays the quick path and ordinary audits never auto-upgrade. Fixtures are not host qualification. | [#29](https://github.com/waydefu/agent-skills/issues/29) |
| R6 — adaptive loop | Caller-supplied resource facts as planner inputs, evidence records per qualified run, policy changes as reviewed PRs with same-case comparison. Planners stay pure; no telemetry. | [#41](https://github.com/waydefu/agent-skills/issues/41) |
| D1 — device qualification | F8 first: shared source, Native/PRoot/Cloud listed separately, two projects and two actual F8 hosts, update and rollback. U940 (x86-64, Windows 10) deferred by owner decision 2026-12-07. Replaces #11 and #7. | [#40](https://github.com/waydefu/agent-skills/issues/40) |

### Priority and order (2026-12-08)

P1: R1 ([#17](https://github.com/waydefu/agent-skills/issues/17)), R3 ([#19](https://github.com/waydefu/agent-skills/issues/19)), D1 ([#40](https://github.com/waydefu/agent-skills/issues/40)). P2: R2 ([#18](https://github.com/waydefu/agent-skills/issues/18)), R4 ([#20](https://github.com/waydefu/agent-skills/issues/20)), R6 ([#41](https://github.com/waydefu/agent-skills/issues/41)). R5 is delivered.

1. R1 quick fixes: `fork` SessionStart matcher, marketplace description, `SECURITY.md`, headless prerequisite, Muse package removed.
2. R1 behavior suite: pilot cases in `evals/`, run with `claude plugin eval`; one case first, cost capped, run by hand on F8 before a release. Besides skill use, measure how often the model calls the router and whether its task-fact classification is correct: routing is advisory, so both are unverified links.
3. Measured by that suite: bootstrap wording A/B, and the R2 SubagentStart agent-type matcher that lets the live F8 setup drop the upstream `ponytail` plugin.
4. R1 Hermes: root install fixed; test whether a root [Agent Plugins](https://agent-plugins.org/specification) `plugin.json` keeps the per-turn bootstrap before adopting it for Codex.
5. R3 contract fixes (fiction-only review still selects code-review skills) with the R6 resource-input contract.
6. D1 on F8: Native and PRoot separately, second host read-back, update and rollback.
7. R6 evidence record and the first evidence-backed policy change.
8. R3 execution: authorized, bounded dispatch through supported host APIs, durable handoff and writer isolation. Until then the planners only advise. Starts after steps 5 and 7 supply measured policy, with separate design review.

Deferred: semver tags, CHANGELOG, immutable releases and attestation until a second user exists (the pinned commit SHA remains the version); U940; OpenCode. Each step still needs its own approval where it spends quota, changes a live F8 tool or touches the device.

R1 is the critical path. R2 inventory, R3 contract fixes, R4 bounded research and R6 design may proceed independently; shared router/registry/adapter changes integrate serially. R1 need not wait for optional upstream features or native Hook. D1 qualifies F8 first; other devices follow, and device rules stay in GPU.

### R4: native Hook pilot and next gate

Cloud pilot, 2026-12-04, [Node baseline `ea798ff`](https://github.com/waydefu/agent-skills/blob/ea798ff10ed82282e86d3b4a8fd808e6acec2b8b/hooks/session-start.mjs): C17, C++17 and Rust fixed-payload prototypes each matched the baseline's exit code, stdout and stderr in 15/15 cases. Controller and worker events, invalid arguments, and ignored-stdin behavior were covered. This validates CLI parity for a frozen snapshot, not host execution. See the [Claude Hook output contract](https://code.claude.com/docs/en/hooks#add-context-for-claude).

On Linux x86_64/glibc 2.41, 40 fresh processes per candidate with warm OS cache gave median/p95 launch-to-capture times (ms): Node 73.479/89.376, C17 1.053/1.268, C++17 1.982/2.277, Rust 1.285/1.533. Results include caller overhead; they do not measure F8, memory, model latency or token savings.

- Advance C17 as the first F8 candidate. Keep Node as the default and fallback. A frozen payload must be regenerated and rebuilt when its source changes; reject stale builds.
- With separate device approval, test Native Android/Bionic ARM64 and PRoot/glibc ARM64 independently. Repeat exit/output parity, record exact toolchain/ABI, warmed and cold-start measurements, RSS/PSS where reliable, and binary footprint. Check actual host delivery once per applicable event and prove explicit rollback to the pinned Node path.
- No adoption until reproducible builds, scoped host parity, a meaningful measured benefit and rollback all pass. No production Hook change or R1 release dependency. Track evidence in [#20](https://github.com/waydefu/agent-skills/issues/20).

## Release gates

- Preview: pinned package and one actual host/version/environment passes install, ordinary prompt routing, task quality, permission denial, second-project rules, update, uninstall and rollback. Verify controller/worker/compaction where applicable. Other hosts remain candidates.
- Broader release: each advertised host/platform passes applicable checks; provenance, security, reproducible package and release instructions reviewed. Record PASS/FAIL/NOT_RUN/N/A with evidence. No mock-only support claims.
- Preserve five GPU skills, four Ponytail entries (gain, help and band removed 2026-12-15), five Superpowers adaptations and other local skills. Maintain [source map](../router/upstream-map.json); runtime parity is separate.
- Required CI, CodeQL, independent review and approvals remain binding. Plans grant no dispatch, device, install, publish or premium authorization. No automatic MCP, upstream bootstrap, telemetry, network scan or settings change. Optional tools on demand.
- GPU owns F8 device rules. The [four-file allowlist](references/poco-f8-ultra.md#gpu-參考資料的讀取範圍) governs external GPU reads; no log/evidence crawl. All devices are in scope; F8 is qualified first.
- Optimize against comparable correctness and measured cost. No token-to-billing extrapolation; native C/C++/Rust Hook adoption requires evidence and fallback.

See [host candidates](plugins.md), [skill catalog](../skills/README.md), [model planning](model-orchestration.md). Load roadmap only for planning.
