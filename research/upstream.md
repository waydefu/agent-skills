# Upstream registry

See the [capability inventory](../docs/references/upstream-capability-inventory.md) for local equivalents, deferred runtime ports and their acceptance limits.

## Ponytail
- Repository: https://github.com/DietrichGebert/ponytail
- Pinned commit: ebd8654c2c627f721eb8f9c0d1bd4090a29f9e10
- License: MIT (upstream repository). Preserve upstream LICENSE.
- Import scope: entire source tree via pinned Git submodule, including skills, adapters, scripts, hooks, docs, tests, examples and benchmarks. Not copied into the parent Git object database.
- Initial evidence: upstream README documents modes, review, audit, debt, gain, help and band. Runtime and security review pending; no code executed.

## Superpowers
- Repository: https://github.com/obra/superpowers
- License: MIT (upstream repository).
- Research pin: 22f0b463e7a5e579904dd6211a520321035526f7
- Status: complete pinned Superpowers source via submodule; five local workflow adaptations and unified bootstrap. Native upstream plugin preserved as source, not activated. Local host adapter candidates added; qualification pending.
- [Source study](superpowers-source-study.md) and [routing proposal](../docs/superpowers-routing-proposal.md).

Upstream claims are not local benchmarks. Review pinned source, provenance, licenses and executable behavior before activation. Update pins only through reviewed PRs; never track a floating branch for runtime installation.

## GPU portable skills
- Repository: https://github.com/waydefu/GPU
- Source commit: 9376bc3da56e583efc2a06cb7dda2045c8a1b111
- Scope: five portable skill files listed in skills/README.md, copied verbatim from skills/portable/; MIT copyright preserved in skills/LICENSE-GPU.
- Excluded: historical Gate A skills, hardware-specific deployment scripts, private/local memory and configuration, runtime evidence and credentials.
- Context efficiency guidance derived from evidence/session/agent-config/GPT-OPTIMIZATION-20261129.md and PROMPT-OPTIMIZATION-20261129.md; not an import of local configurations or a benchmark claim for this repository.

## Unified package

Both full upstream trees pinned; canonical local skills are the sole normal runtime catalog. Local manifests/hooks are independent implementations. Auxiliary tools and live host feature parity pending. See docs/plugins.md and router/upstream-map.json.

## Peer integrations

See [peer integrations](peer-integrations.md) and [ACKNOWLEDGMENTS](../ACKNOWLEDGMENTS.md) for exact additional source pins, selected mechanisms and deferred ports.

## Model controls

See [official model-mode sources](model-mode-sources.md) for dated source verification and platform boundaries.

## Optional tools

[Serena / RTK evidence review](serena-rtk-evidence.md) records dated official docs, independent benchmarks, community observations and local qualification plan. No source code imported or external binary installed.

## Repository governance

See [repository governance research](repository-governance.md) for source pins, actual ruleset read-back and GitHub official guidance.

## Compatibility repair

GPU instruction bodies remain unchanged; four files normalize legacy top-level metadata and array-valued related_skills into specification-compatible string metadata. Original GPU revision, paths and original blob IDs remain in the registry. no-guess-search needs no normalization. Update 2026-12-07: four GPU-sourced bodies now carry local revisions, recorded in the registry adaptation notes; safe-git-ci-discipline is unchanged. See https://agentskills.io/specification. OpenCode adapter moved out of automatic discovery, with explicit package entrypoint based on https://opencode.ai/docs/build/plugins/server/; no live installation claimed.

## Domain skills

[Domain study](domain-skills.md): ten exact source pins, selected procedures, Renwei MIT pure code/data adaptation, and excluded runtime components.
