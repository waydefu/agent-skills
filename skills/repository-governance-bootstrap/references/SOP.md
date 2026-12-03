# Solo public repository SOP

## Profile selection
| Profile | Intended use | Baseline |
| --- | --- | --- |
| Lite | reversible small tool/prototype | README, license decision, AGENTS, security reporting, smallest real test |
| Standard | maintained public software/research/content | Lite + architecture/doc index, issue/PR templates, label dictionary, CI with stable aggregate gate, live branch policy |
| Advanced | multi-agent, long-lived or complex integration | Standard + dependency map, ADR, bounded handoff, risk classification, independent review where available, security scanning, reproducible release/rollback |
| Critical | sensitive/security/data-integrity or irreversible workloads | Advanced + threat model, negative controls, independent qualified review, rollback rehearsals, explicitly required security/acceptance gates; block if qualified reviewer or environment unavailable |

Profiles are minimum proposals, not certifications. Research: source/version/license/evidence, integrity checks, no unsupported claims. Content: continuity/index/validation, no fabricated tests. Software: actual build/test/lint/type/security commands. Prototype: clear limitations, no permanent bypass.

## Execution sequence
- Inventory: repository identity, base/head, tracked files, existing ownership, license, settings and labels. Read code/test entrypoints and existing docs. Snapshot nonsecret current settings for rollback.
- Design: map requirements to proposed files and actual gates; agree on authority-sensitive changes. Keep AGENTS short, point to scoped docs, architecture map with task/paths/tests and boundaries, docs index with current/archive split. Keep ADR only for real tradeoffs; ledger stores next action and evidence, not personal data.
- Implement in isolated PR: existing conventions first; add issue forms (bug/feature/task/research as relevant), PR template, contribution/security policy, license/notice as applicable. Adopt labels from dictionary via explicit preview; preserve unmanaged labels. Use one issue tracker as truth, not duplicate boards. Avoid mandatory CODEOWNERS approval for sole owner.
- CI: stable final-gate; each applicable required job must succeed, aggregator always runs if split and checks explicit results (never skip on prior failure). No path filters on required workflows, no continue-on-error for gates. Trigger PR and default-branch push; merge_group only if queue enabled. Use pinned actions and unprivileged hosted runners for untrusted PRs, read-only contents and no secrets. Gate code itself is changeable; review workflow/validator diff, optionally run base validator where compatible; no claim of tamper-proof CI. Use negative fixtures to test fail-closed behavior. CodeQL if supported languages; dependency scanning, secret scanning/push protection and private reporting according to actual availability. Do not print credentials. No mandatory external services without approval.
- GitHub settings: observe successful check contexts first. Then owner-approved Ruleset on default branch, Require PR, zero approvals for solo, resolve conversations, block force-push/deletion, minimal/no bypass, strict required checks when supported. Select squash for compact feature history or merge commits for evidence ancestry; document decision. Never change history policy in an existing repo without authorization. Code scanning protection only after healthy observed scans. Default Actions token read, disallow automated PR approval unless justified.
- Verify: check actual API/UI and exact PR head/merge result. Test invalid config/gate failure on disposable repo/branch, not destructive main attempts. Reconcile missing labels and check required context does not get skipped by docs-only PR. Distinguish local tests, CI runs, settings enforcement and independent review. Capture rollback and remaining blockers. Approval to open a PR is not permission to merge or mutate settings.

## Label workflow
A single type, priority, status, risk per work item when useful; multiple areas allowed. P0 urgent blocker, P1 high, P2 normal, P3 deferred. Ready → in progress → review → closed; blocked can occur from any active state. Close only with linked evidence. No automation to change issue state without authority. Never publish vulnerability details in public issue templates.

## Reusable tools
scripts/governance-core.mjs exports labelPlan and governanceInventory (pure, no side effects). Supply actual file paths and observed facts. Unknown settings stay unknown. For this repo see scripts/labels.mjs (read-only default; explicit approved --apply), governance/labels.json and docs/governance/SETUP.md. Adapt templates to target repo; do not blindly copy this project's Node commands.


Standard and above: define Markdown authority/index and lightweight handoff; use markdown-governance. For parallel/cross-model work use repository-agent-collaboration for ownership, worktrees, integration and handoff. Single-agent projects need no artificial team or lock service.