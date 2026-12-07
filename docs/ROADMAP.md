# Product roadmap

Baseline: 2026-12-03, main `860cab5fbddf69121b009ca09c1155bc22ee502f`. Roadmap owns priorities; Issues own progress and evidence. [Architecture](ARCHITECTURE.md) maps implementation.

## Product goal

One explicitly installed package per supported host, one canonical catalog, one minimal bootstrap. Users state goals and constraints normally; routing selects relevant skills, models and tools using verified capabilities. Preserve manual Markdown fallback, project authority, permission prompts and mandatory verification. No device-specific fork.

## Delivery sequence

| Track | Scope / acceptance | Issue |
| --- | --- | --- |
| R0 — baseline | Governance, pure JS planners and 26 canonical entries exist. #14/#15 merged and #16 evidence indexed; headless evidence does not qualify a host. Preserve audit #7/#8 and fixes #6/#13. | [#7](https://github.com/waydefu/agent-skills/issues/7), [#11](https://github.com/waydefu/agent-skills/issues/11) |
| R1 — install and use | First qualified host (Claude Code first), reliable discovery and routing, install/update/uninstall/rollback, identity and one bootstrap. Expand by actual host support. | [#17](https://github.com/waydefu/agent-skills/issues/17) |
| R2 — upstream parity | Inventory Ponytail/Superpowers capabilities; port, replace, optionally integrate or defer with evidence. Pinned source is not runtime parity. | [#18](https://github.com/waydefu/agent-skills/issues/18) |
| R3 — planning/execution | Fix contract composition, model/tool selection, then authorized bounded host delegation, durable handoff and writer isolation. | [#19](https://github.com/waydefu/agent-skills/issues/19) |
| R4 — quality/efficiency | Context and trigger A/B, native Hook language prototypes, Chinese prose accuracy/complexity, domain task quality. | [#20](https://github.com/waydefu/agent-skills/issues/20) |
| R5 — exhaustive audit | Explicitly triggered, read-only `exhaustive-audit` (added 2026-12-07): coverage ledger bound to exact SHA and scope, twelve dimensions with explicit N/A, untruncated findings, resume and SHA-invalidation contract, budget with PARTIAL/BLOCKED. Reuses existing review skills; `ponytail-audit` stays the quick path and ordinary audits never auto-upgrade. Fixtures are not host qualification. | [#29](https://github.com/waydefu/agent-skills/issues/29) |
| D1 — device qualification | F8 shared source, Native/PRoot/Cloud separation, two projects and two actual F8 hosts; U940 is a constrained x86-64 target with OS unknown. | [#11](https://github.com/waydefu/agent-skills/issues/11), [#7](https://github.com/waydefu/agent-skills/issues/7) |

R1 is the critical path. R2 inventory, R3 contract fixes, R4 bounded research and R5 may proceed independently; shared router/registry/adapter changes integrate serially, and the R5 router entry coordinates with R3. R1 need not wait for optional upstream features or native Hook. D1 validates the common product, never defines generic policy.

### R4: native Hook pilot and next gate

Cloud pilot, 2026-12-04, [Node baseline `ea798ff`](https://github.com/waydefu/agent-skills/blob/ea798ff10ed82282e86d3b4a8fd808e6acec2b8b/hooks/session-start.mjs): C17, C++17 and Rust fixed-payload prototypes each matched the baseline's exit code, stdout and stderr in 15/15 cases. Controller and worker events, invalid arguments, and ignored-stdin behavior were covered. This validates CLI parity for a frozen snapshot, not host execution. See the [Claude Hook output contract](https://code.claude.com/docs/en/hooks#add-context-for-claude).

On Linux x86_64/glibc 2.41, 40 fresh processes per candidate with warm OS cache gave median/p95 launch-to-capture times (ms): Node 73.479/89.376, C17 1.053/1.268, C++17 1.982/2.277, Rust 1.285/1.533. Results include caller overhead; they do not measure F8, memory, model latency or token savings.

- Advance C17 as the first F8 candidate. Keep Node as the default and fallback. A frozen payload must be regenerated and rebuilt when its source changes; reject stale builds.
- With separate device approval, test Native Android/Bionic ARM64 and PRoot/glibc ARM64 independently. Repeat exit/output parity, record exact toolchain/ABI, warmed and cold-start measurements, RSS/PSS where reliable, and binary footprint. Check actual host delivery once per applicable event and prove explicit rollback to the pinned Node path.
- No adoption until reproducible builds, scoped host parity, a meaningful measured benefit and rollback all pass. No production Hook change or R1 release dependency. Track evidence in [#20](https://github.com/waydefu/agent-skills/issues/20).

## Release gates

- Preview: pinned package and one actual host/version/environment passes install, ordinary prompt routing, task quality, permission denial, second-project rules, update, uninstall and rollback. Verify controller/worker/compaction where applicable. Other hosts remain candidates.
- Broader release: each advertised host/platform passes applicable checks; provenance, security, reproducible package and release instructions reviewed. Record PASS/FAIL/NOT_RUN/N/A with evidence. No mock-only support claims.
- Preserve five GPU skills, seven Ponytail entries, five Superpowers adaptations and other local skills. Maintain [source map](../router/upstream-map.json); runtime parity is separate.
- Required CI, CodeQL, independent review and approvals remain binding. Plans grant no dispatch, device, install, publish or premium authorization. No automatic MCP, upstream bootstrap, telemetry, network scan or settings change. Optional tools on demand.
- GPU owns F8 device rules. #7 four-file allowlist governs external GPU reads; no log/evidence crawl. Devices are validation targets, not architecture constraints.
- Optimize against comparable correctness and measured cost. No token-to-billing extrapolation; native C/C++/Rust Hook adoption requires evidence and fallback.

See [host candidates](plugins.md), [skill catalog](../skills/README.md), [model planning](model-orchestration.md). Load roadmap only for planning.
