# Governance setup and status

Target: solo-maintained public software repo; standard profile, advanced controls where justified by plugin execution/security. Existing PR workflow uses squash; no external admin changes in bootstrap PR. Baseline read on 2026-12-03: main 1ca44a1181483d3dd2880149ade33d77ab8dcd06, rulesets empty; live labels read was blocked by connector endpoint. No inference of branch protection from absence of rulesets.

## Files in PR
CI final-gate on all PRs + main push; real npm test, governance check, YAML parse, Python syntax; CodeQL JS/TS and Python separate workflow; Dependabot actions, issue forms, PR template, policy, indexes, label dictionary. CodeQL configuration is not proof of a successful scan. GitHub Actions status and live enforcement require read-back.

## Owner-authorized settings (pending, after first CI succeeds)
1. Settings > General: allow squash merge; disable alternative methods only if confirmed appropriate; auto-delete merged branches optional. Preserve existing branches and evidence.
2. Settings > Rules > Rulesets: target default branch, Active; require PR, zero approvals for sole maintainer, resolve conversations, block deletion and force-push; strict checks and required observed context `final-gate` from GitHub Actions. No bypass actors by default. Enable linear history for squash policy. Do not require a nonexistent check or human CODEOWNERS approval. If existing branch protection/rulesets conflict, reconcile first. Do not silently disable existing rules.
3. Settings > Actions: default read permissions; no automatic approval. Restrict actions to trusted pinned versions where supported. CodeQL results, dependency alerts, secret scanning/push protection, private vulnerability reporting: verify availability, turn on with owner authority; require healthy scanning only after successful scan and risk review.
4. Labels: inspect `node scripts/labels.mjs --repo waydefu/agent-skills` (requires authenticated gh). After owner approves exact plan, add `--apply`; create missing / update managed descriptions and colors, never prune. Existing labels remain. Issue forms intentionally do not auto-assign nonexistent labels. No label sync workflow with write credentials on fork PRs.
5. Verify a subsequent docs-only PR runs required checks; test failure controls in disposable repository, do not attempt destructive main changes. Capture live settings, actual check source, exact head and outstanding items. If a required check cannot run, fix configuration rather than bypass. Keep previous settings snapshot for authorized rollback; never remove protections automatically.

Status: PR files and local core tests are separate from live activation; no settings or labels changed by PR creation. No stable release, paid service or actual host installation assumed. See [portable SOP](../../skills/repository-governance-bootstrap/references/SOP.md).

Cross-model baseline: [Markdown policy](MARKDOWN.md), [collaboration protocol](COLLABORATION.md), authority registry and advisory conflict checks. No duplicate per-host rule files or live coordination service installed.
CI repair: prior workflow parse failure (0 jobs) is not a passing test; CodeQL is separate. Fix YAML commands with block scalars and add parsed skill metadata validation. OpenCode activation is explicit, not a repository auto-discovery side effect. Runtime installation remains unqualified.
