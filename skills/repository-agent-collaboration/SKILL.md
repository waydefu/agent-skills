---
name: repository-agent-collaboration
description: Coordinate agents and models across Git worktrees, task ownership, handoff, evidence and integration without shared chat or vendor-specific memory.
license: MIT
metadata:
  zh: "多代理協作"
  zh-hint: "用 worktree 協調多個代理"
  category: "倉庫治理"
---

# Repository agent collaboration

Use for multiple agents, models, clients or sessions, sequential or concurrent. Read [protocol](references/PROTOCOL.md). execute-plan owns implementation, model-plan owns role/model/budget suggestions, review-work owns review; this skill owns repository coordination.

- One controller owns task graph, shared ledger and integration; verify native orchestration before adding workers. Stable task IDs and owners are opaque roles, not model names. User remains approval authority.
- Writers receive bounded scope, acceptance, dependencies, base SHA, branch/worktree and allowed paths. One writer per real worktree; avoid overlapping semantic contracts even if paths differ. Researchers/reviewers are read-only. Shared registry, lockfiles, architecture, CI and policy are serialized by integrator.
- Before dispatch/handoff verify repo, base/head, actual diff, dependencies and owner. Use compare-and-swap when available; advisory checks are not locks. A lock is real only when taking it is atomic and a second taker is refused (`mkdir`, an exclusive create, compare-and-swap); a note in a file or a claim in chat is not one, and neither is `git worktree add`, which checks and then creates, so two at once can both succeed. Stale base, uncertain owner, changed contract or unexpected write stops integration. No force push/reset or overwriting a worker.
- Return task ID, base/head, changed paths, commands/exit/results, limits and next action, not raw transcripts. Integrator re-runs required tests on integrated head. Independent review means actual separate execution.
- Resolve disagreement with requirements and evidence, not model reputation or majority vote. Escalate material unresolved decisions. Keep requested and observed model/effort/speed/budget separate.
- Cross-provider context transfer requires authorization and minimal sanitized data. Public issues/PRs contain publishable facts only. Without shared task service, serialize handoff in authorized ledger. No fake parallelism, lock or background worker.

Derived from GPU evidence/Git governance, Superpowers isolated execution and Agent Skills model orchestration. See [research](../../research/repository-governance.md).
