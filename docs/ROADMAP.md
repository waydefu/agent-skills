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
| D1 — device qualification | F8 shared source, Native/PRoot/Cloud separation, two projects and two actual F8 hosts; U940 is a constrained x86-64 target with OS unknown. | [#11](https://github.com/waydefu/agent-skills/issues/11), [#7](https://github.com/waydefu/agent-skills/issues/7) |

R1 is the critical path. R2 inventory, R3 contract fixes and R4 bounded research may proceed independently; shared router/registry/adapter changes integrate serially. R1 need not wait for optional upstream features or native Hook. D1 validates the common product, never defines generic policy.

## Release gates

- Preview: pinned package and one actual host/version/environment passes install, ordinary prompt routing, task quality, permission denial, second-project rules, update, uninstall and rollback. Verify controller/worker/compaction where applicable. Other hosts remain candidates.
- Broader release: each advertised host/platform passes applicable checks; provenance, security, reproducible package and release instructions reviewed. Record PASS/FAIL/NOT_RUN/N/A with evidence. No mock-only support claims.
- Preserve five GPU skills, seven Ponytail entries, five Superpowers adaptations and other local skills. Maintain [source map](../router/upstream-map.json); runtime parity is separate.
- Required CI, CodeQL, independent review and approvals remain binding. Plans grant no dispatch, device, install, publish or premium authorization. No automatic MCP, upstream bootstrap, telemetry, network scan or settings change. Optional tools on demand.
- GPU owns F8 device rules. #7 four-file allowlist governs external GPU reads; no log/evidence crawl. Devices are validation targets, not architecture constraints.
- Optimize against comparable correctness and measured cost. No token-to-billing extrapolation; native C/C++/Rust Hook adoption requires evidence and fallback.

See [host candidates](plugins.md), [skill catalog](../skills/README.md), [model planning](model-orchestration.md). Load roadmap only for planning.
