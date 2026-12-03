# Task ledger template

Store in an authorized project-local scratch or handoff location, not automatically in a public repo. Record only necessary non-secret facts. On resume verify repo identity, current HEAD, policy, and outstanding scope before relying on it.

- Plan ID / source of requirements:
- Repository / base / current HEAD:
- Route (mode, workflow, skill IDs, risk, budget):
- Approval boundaries / blockers:

| Task / requirement | Status | Commit / evidence | Remaining risk |
| --- | --- | --- | --- |
| | pending / active / pass / fail / blocked | | |

Decisions: what / why / cost if wrong. Final: required checks and exact-head evidence, outstanding limitations, next authorized step. Never equate a recorded PASS with fresh verification when inputs changed.

For model-controlled work: observed host/native workflow state, requested vs effective model/effort/speed, orchestration owner, role assignments and evidence of actual independent reviewer, budget unit/pool, prior and observed usage, retry reservation, remaining estimate and blockers. No credentials or raw prompts.

Cross-agent handoff: task ID, controller/owner/role, assigned base, actual branch/worktree and head, allowed vs changed paths, dependency status, acceptance command/result/evidence, next action, conflicts and authorization. Controller checks state before reassignment; record actual reviewer separately. See [coordination](governance/COLLABORATION.md). No raw transcripts/private logs.