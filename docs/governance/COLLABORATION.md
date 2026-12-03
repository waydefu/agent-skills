# Multi-model repository collaboration

Use [repository-agent-collaboration](../../skills/repository-agent-collaboration/SKILL.md) and [protocol](../../skills/repository-agent-collaboration/references/PROTOCOL.md) for agents/models/sessions sharing work. Model selection stays in model-orchestration.md. Shared facts live in Git/Issues/approved ledger, not private model memory. One controller, one writer per real worktree, distinct scopes, read-only review and serial integration of shared files. AGENTS is canonical; verify host loading. Single model remains supported.

Before starting validate dependencies, actual root/base/head, owner and write paths. Handoff bounded sanitized facts; compare actual diff and head. Native orchestration owns its workers; no extra controller. Without reliable shared assignment serialize writes. Never commit private prompts or local ledger without approval.

[Example](../../examples/collaboration-plan.json) and [checker](../../skills/repository-agent-collaboration/scripts/collaboration-core.mjs) validate declared overlap, stale base and read-only roles, not actual lock/dispatch/model adapters or independent execution. Verify real repository and CI before completion.
