# Portable cross-model protocol

Controller reads AGENTS and task state, then targeted architecture/skills. Verify actual host instruction loading. Single-agent default remains valid. Same-model and cross-model agents use the same contract. Native Ultracode or other native orchestration owns its own workers; no second tree.

Task packet: repository identity, task ID, owner/role, scope/non-goals, dependencies, base SHA, branch/worktree, allowed literal repo-relative write paths, acceptance, risk, budget, authorization and stop conditions. Only controller reconciles shared state and integration. Reviewer receives exact head and spec, read-only. Keep private runtime facts in authorized local scratch.

Lifecycle pending -> active -> done or blocked; controller validates before closing. Read current state and acquire real host lock or isolate worktree with serialized assignment. One writer per actual worktree; no overlapping paths or contracts. Checker compares declared paths conservatively case-insensitively, base and worktree IDs; does not check actual Git state, symlinks, dependencies, locks or permission. Use task-graph for dependencies. Verify actual roots/diff, not names. On overlap stop affected lane, reconcile and rerun impacted tests. Never force.

Integration: consume validated commit/patch, compare actual diff to scope, resolve serially, test combined behavior and exact revision. Reuse evidence only if identity/input/environment/claim still match. No agent vote substitutes for gate. If required reviewer or budget unavailable, report blocked. Transfer minimal authorized project data only; no automatic provider switching, publishing or remote coordination.
