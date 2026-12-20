---
name: repository-governance-bootstrap
description: Set up, audit, upgrade or simplify governance for a public or private GitHub repository run by one owner, covering licence, vulnerability reporting, issue and PR templates, labels, agent rules, CI and branch protection. Use for a new repository, or before making one public. Trigger on 建立倉庫, 新倉庫, 開源, 私人倉庫, 授權條款, 漏洞回報, issue 範本, 治理.
license: MIT
metadata:
  zh: "倉庫治理設定"
  zh-hint: "建立、稽核或簡化倉庫治理"
  category: "倉庫治理"
---

# Repository governance bootstrap

Use when creating or repairing repository-wide governance, not for every ordinary edit. Read existing project authority and inventory before selecting a profile (lite, standard, advanced, critical) and operation (bootstrap, audit, upgrade, reconcile, optimize). Confirm the audience (open-source, source-visible or private: [what changes](references/VISIBILITY.md)), actual stack, maintenance model, default branch, existing checks, rulesets and issue labels. Do not infer settings from documentation. Preserve existing licenses and user changes. Use [reference SOP](references/SOP.md) and the portable read-only [inventory/label planner](scripts/governance-core.mjs); no dependency installation or privileged changes by default.

1. Settle the audience, then choose a profile from project risk and type (software, research, content, prototype); record why and exceptions. Audit is read-only. Bootstrap is for missing governance; upgrade/reconcile preserve working conventions; optimize removes only demonstrated duplication after approval.
2. Start from the [templates](#templates). Establish concise README, AGENTS authority/routing, license/provenance, security reporting and a task-to-entrypoint-to-test map. Build a docs index, not a dumped full source graph. Mark unknowns and verify paths. Reuse existing docs and glossary; do not invent src/ or tests/ for content projects.
3. Define acceptance, real stack commands, stable final gate and negative tests. Use safe-git-ci-discipline and verification-integrity for writes, CI and claims. No path-filtered required workflow; skipped/failed/cancelled/missing required checks do not pass. Keep fork PR jobs unprivileged, actions pinned, no secrets or write credentials. Review gate-changing PRs separately.
4. Establish issue taxonomy, bug/task/research templates, PR evidence template and label dictionary; [when and how to open an issue](references/ISSUES.md). Plan label sync before apply; never delete or silently rename existing labels. One task status and priority; close via evidence. Private security reports must not become public issues.
5. Check that the plan offers each control for this audience; where it does not, record the rule as not enforced. Stage GitHub settings only after CI names have succeeded on the target repository. Solo default zero required human approvals (not approval-free quality), require PR, resolve threads, block deletion/force-push, choose history policy from requirements, restrict bypass. Require exact observed CI context, strict updates where feasible. Bind each required check to its expected source app: anyone with write access can otherwise set that status. Where a tag or release marks an accepted revision, add a tag ruleset that blocks update and deletion. Code scanning and dependency/secret controls only after confirming support. Administrative settings, merge and publishing require explicit authority.
6. Verify file inventory, actual live settings, exact head and negative controls on disposable branches/repositories. Report missing versus present versus enforced; never claim success solely from a template. Read what the agent's own credential can do: one that can administer the repository can change the rules it works under, and a local command guard is advisory, not enforcement. Record outstanding actions, source pins and next step.

## Templates

`templates/common` fits every repository; add `templates/public` or `templates/private`, never both. List what the target already has, then copy without overwriting: `cp -rn templates/common/. templates/public/. <target>/`. Merge by hand where a file exists. Rename `AGENTS.template.md` to `AGENTS.md`.

- Lite keeps AGENTS, SECURITY, the bug form with `config.yml`, `governance/labels.json`, the matching steps of `docs/GITHUB-SETUP.md` (private reporting and labels do not switch themselves on) and one real test. Delete the rest instead of leaving it unused, and remove links to deleted files.
- Source-visible: drop CONTRIBUTING unless the owner wants contributions and has settled their terms.
- Fill every `__NAME__`; unknown means ask the owner. Search the copied files, not the whole project, with `grep -nE '__[A-Z_]+__'`: nothing may be left. Write in the language the project uses.
- Licence text is fetched, not templated. The README is written for the project: what it is, how to run it, licence or rights, where to report.
- `docs/GITHUB-SETUP.md` is the owner's checklist: settings start as not done and get a date only after a read-back. On a private repository whose plan has rulesets, also take `public/governance/ruleset-main.json`.

Sources (reviewed 2026-12-03; rulesets page re-read 2026-12-07 for expected source and tag targets): [GitHub rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets), [secure use](https://docs.github.com/en/actions/reference/security/secure-use), [security quickstart](https://docs.github.com/en/code-security/getting-started/quickstart-for-securing-your-repository), [required status checks](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks). Local source pins and decisions: [research](../../research/repository-governance.md).

For nontrivial document governance use markdown-governance; for multi-agent/model or cross-session work use repository-agent-collaboration. Keep authoritative AGENTS and handoff contracts; verify client support rather than duplicate instructions. These skills own their respective procedures.
