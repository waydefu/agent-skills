---
name: execute-plan
description: Execute approved plans with a bounded progress ledger and risk-based agent allocation.
license: MIT
metadata:
  zh: "照計畫執行"
  zh-hint: "照核准的計畫執行並記錄進度"
  category: "規劃"
---

# execute-plan

Choose inline for cost-sensitive or tightly coupled work; choose subagent execution only when independent tasks, actual host capabilities, budget, isolation and review capacity justify it. Detect existing worktree isolation; obey safe-git-ci-discipline rather than duplicating Git rules. One writer per worktree. For behavior changes establish a meaningful failing regression or contract test before the fix when feasible, make the minimum correct change, verify GREEN and refactor safely. Never delete existing user code to force TDD. For existing unchanged tests reuse valid exact-input evidence when permitted.

Maintain a compact ledger: plan identity, requirement/task, status, base/head, evidence location, blockers, decisions and risks. Persist at task completion or a significant decision; restore from the ledger plus current repo authority on restart. Write the base commit once, when the work starts, and read it back on resume; never re-derive it from the current head. Before executing an approved plan, re-read it and confirm it is the version that was approved. Revalidate stale evidence. Do not store secrets or personal transcripts. Hand workers narrow briefs with paths, acceptance criteria and ownership; require bounded output. Use the lowest competent model for mechanical work, stronger models for integration and judgment. Do not create nested duplicate reviewers. Consolidate same-shape work and findings when independence permits.

Continue authorized steps without routine check-ins. If a meaningful review failure remains, use bounded fix/re-review, resume context when useful, escalate after repeated failure. Stop blind retries, record blockers and do not waive genuine required gates. Use review-work for review orchestration and verification-integrity for claims. Finish using the project's actual approval and Git policy.

Work in small behavioral slices through agreed public interfaces; avoid tests tied unnecessarily to implementation internals. For suitable invariants use [property testing](../../docs/references/property-testing.md). Load current phase skills, not all future phases. Worker briefs contain task, bounds, paths, invariant and acceptance; results return evidence references rather than transcript copies. Use dependency graph layers only after checking independence. Source: [Matt TDD](https://github.com/mattpocock/skills/blob/fe3b143d813e0d9f0b22531e4e4c5f239745d643/skills/engineering/tdd/SKILL.md), [ATS routing](https://github.com/Supersynergy/agent-token-saver-skill-router/blob/613f58cf12c782793c3423a290dabedd7b804256/SKILL.md).

## Provenance

Locally adapted from [executing-plans](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/executing-plans), [subagent-driven-development](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/subagent-driven-development), [dispatching-parallel-agents](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/dispatching-parallel-agents), [test-driven-development](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/test-driven-development), [using-git-worktrees](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/using-git-worktrees), [finishing-a-development-branch](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/finishing-a-development-branch). See [upstream license](../LICENSE-Superpowers). This is not the upstream skill or its native plugin.

For multi-model or native workflow tasks use [model orchestration](../../docs/model-orchestration.md). Verify the active native workflow state; never create a second controller over native Ultracode. Respect role competence, authorized profiles, bounded concurrency and budget; report actual model/effort/speed and usage only when observed. Preserve independent review even if single-model fallback is needed.

For cross-agent/client/session coordination use repository-agent-collaboration; execute-plan remains primary for execution. Verify actual write scope, exact-head handoff and controller ownership; serialize shared files and integration.
