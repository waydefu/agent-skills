# Governance setup and status

Target: solo-maintained public software repo (`waydefu/agent-skills`); standard profile with security controls justified by plugin execution. Tracking issue: #3.

## Baseline snapshot (pre-activation, 2026-12-03)
- `main` revision: `d92f28783e8a39a738626f0dbebfc8512f476e3e` (after PR #2 squash merge; `CI` run `47054145278` and `CodeQL` run `47054145283` both `completed/success`).
- Merge methods: `allow_squash_merge: true`, `allow_merge_commit: true`, `allow_rebase_merge: true`; `delete_branch_on_merge: false`, `allow_auto_merge: false`, `allow_update_branch: false`.
- Branch protection / rulesets: classic protection on `main` absent (`HTTP 404`); rulesets empty (`[]`).
- Actions workflow permissions: `default_workflow_permissions: "read"`, `can_approve_pull_request_reviews: false`; `allowed_actions: "all"`, `sha_pinning_required: false`.
- Security controls: `secret_scanning: enabled`, `secret_scanning_push_protection: enabled`; Dependabot vulnerability alerts disabled (`HTTP 404`); private vulnerability reporting disabled (`enabled: false`); `dependabot_security_updates: disabled`; CodeQL default setup `not-configured` (advanced workflow `.github/workflows/codeql.yml` active).
- Labels: 10 default GitHub labels (`accessibility`, `bug`, `documentation`, `duplicate`, `enhancement`, `good first issue`, `help wanted`, `invalid`, `question`, `wontfix`).

## Live enforced settings (verified read-back, 2026-12-03)
- **General merge settings**: `allow_squash_merge: true`, `allow_merge_commit: false`, `allow_rebase_merge: false`; existing branches (`feat/repository-governance-bootstrap`, `research/bootstrap-governance`) preserved.
- **Ruleset**: ID `28637243` (`Protect main branch`, `node_id: RRS_lACqUmVwb3NpdG9yec5YUL3bzgG0-Ds`), `target: branch`, `enforcement: active`, `conditions.ref_name.include: ["~DEFAULT_BRANCH"]`, `bypass_actors: []`, `current_user_can_bypass: "never"`. Verified via `GET /repos/waydefu/agent-skills/rulesets/28637243` and effective rules `GET /repos/waydefu/agent-skills/rules/branches/main`:
  - `deletion` (blocks deleting `main`)
  - `non_fast_forward` (blocks force-push to `main`)
  - `required_linear_history` (enforces linear history)
  - `pull_request`: `required_approving_review_count: 0`, `dismiss_stale_reviews_on_push: false`, `require_code_owner_review: false`, `require_last_push_approval: false`, `required_review_thread_resolution: true`, `require_extra_approval_for_unattributed_changes: true`, `allowed_merge_methods: ["squash"]`
  - `required_status_checks`: `strict_required_status_checks_policy: true`, `do_not_enforce_on_create: false`, `required_status_checks: [{"context": "final-gate", "integration_id": 15368}]` (`github-actions`)
  - `code_scanning`: `code_scanning_tools: [{"tool": "CodeQL", "alerts_threshold": "errors", "security_alerts_threshold": "high_or_higher"}]`
- **Classic branch protection**: none (`HTTP 404`); no competing protection layer.
- **Actions permissions**: `default_workflow_permissions: "read"`, `can_approve_pull_request_reviews: false` (explicitly verified via `PUT` + `GET /actions/permissions/workflow`). External action SHA pinning is enforced by `scripts/check-governance.mjs` inside `final-gate`.
- **Security controls**:
  - Secret Scanning: `enabled` (0 open alerts)
  - Secret Scanning Push Protection: `enabled`
  - Dependabot Alerts (`vulnerability-alerts`): `enabled` (`HTTP 204`; `GET /dependabot/alerts` returns `HTTP 200`, 0 alerts)
  - Private Vulnerability Reporting: `enabled: true`
  - CodeQL analyses on `main` (`d92f28783e8a`): `/language:javascript-typescript` (analysis `2304620949`, 0 results, no error) and `/language:python` (analysis `2304620579`, 0 results, no error); 0 open code scanning alerts.
- **Labels**: `scripts/labels.mjs` updated for `gh >= 2.45.0` pagination compatibility (`--jq '.[]'` NDJSON instead of `--slurp`), previewed then synced against `governance/labels.json`: 25 managed labels created, 0 updated, 10 unmanaged labels preserved, 0 deleted; post-apply preview verified zero drift.

## Verification evidence (2026-12-03)
All live gate tests used disposable PR #4 (`test/p0-governance-control` -> `main`, closed unmerged, remote branch deleted; `main` untouched, zero bypass):
1. **Negative control — failing required check (`ebf6d1dd84c0604f2f9ee9f68121e4d0c3350171`)**: broken local link in `docs/INDEX.md` caused `final-gate` (`actions/runs/47057150709/job/144083272615`) to finish `failure` while `CodeQL` (`runs/144083567917`, `actions/runs/47057150855`) passed. PR reported `mergeable_state=blocked`; owner-authenticated `PUT /pulls/4/merge` (`squash`) returned `HTTP 405`: `Repository rule violations found — Required status check "final-gate" is failing.`
2. **Negative control — disallowed merge methods (`ebf6d1dd84c0604f2f9ee9f68121e4d0c3350171`)**: `PUT /pulls/4/merge` returned `HTTP 405` for both `merge` (`Merge commits are not allowed on this repository.`) and `rebase` (`Rebase merges are not allowed on this repository.`).
3. **Positive control — docs-only PR runs required checks (`58913ba6d61cb0e7a05a23f4d39406173da22c6c`)**: valid docs-only diff in `docs/INDEX.md` triggered and passed `final-gate` (`actions/runs/47057410690/job/144084150980`), `CodeQL (javascript-typescript)` (`actions/runs/47057410589/job/144084150405`), `CodeQL (python)` (`actions/runs/47057410589/job/144084150817`), and `CodeQL` check (`runs/144084451285`); PR became `mergeable_state=clean` with 0 approvals.
4. **Negative control — unresolved review thread (`58913ba6d61cb0e7a05a23f4d39406173da22c6c`)**: adding inline review comment `4781251087` on `docs/INDEX.md:15` moved PR to `mergeable_state=blocked`; owner-authenticated `PUT /pulls/4/merge` (`squash`) returned `HTTP 405`: `Repository rule violations found — A conversation must be resolved before this pull request can be merged.`

## Rollback procedure (owner-authorized only; never auto-run)
- Disable or delete Ruleset `28637243`: fetch the full ruleset JSON via `gh api repos/waydefu/agent-skills/rulesets/28637243` (removing read-only metadata fields if needed), change `"enforcement"` to `"disabled"`, and send the complete replacement payload via `gh api --method PUT repos/waydefu/agent-skills/rulesets/28637243 --input -`; or delete it directly via `gh api --method DELETE repos/waydefu/agent-skills/rulesets/28637243`.
- Restore prior merge methods: `gh api --method PATCH repos/waydefu/agent-skills -F allow_squash_merge=true -F allow_merge_commit=true -F allow_rebase_merge=true`.
- Disable newly enabled security toggles if required: `gh api --method DELETE repos/waydefu/agent-skills/vulnerability-alerts` and `gh api --method DELETE repos/waydefu/agent-skills/private-vulnerability-reporting`.
- Managed labels are additive and non-destructive; unmanaged labels were preserved.

## Remaining limitations and P1 handoff
- Gate definitions (`.github/workflows/ci.yml`, `.github/workflows/codeql.yml`, `scripts/check-governance.mjs`) live in-repo and remain editable by PRs; gate-changing PRs require explicit review.
- `required_approving_review_count: 0` avoids solo-maintainer deadlock, so independent human review is risk-based rather than mechanically enforced for owner PRs.
- `strict_required_status_checks_policy`, `non_fast_forward`, `deletion`, and `required_linear_history` are verified via live effective rules read-back (`GET /rules/branches/main`), not via destructive push/delete attempts against `main`.
- `dependabot_security_updates`, repository-level Actions `sha_pinning_required`, and native plugin runtime/host qualification remain out of P0 scope (P1+).
- Cross-model baseline: [Markdown policy](MARKDOWN.md), [collaboration protocol](COLLABORATION.md), and [portable SOP](../../skills/repository-governance-bootstrap/references/SOP.md). OpenCode activation remains explicit; no duplicate per-host rule files installed.
