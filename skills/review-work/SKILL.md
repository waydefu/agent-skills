---
name: review-work
description: "Coordinate one spec-and-quality review and evaluate reviewer feedback before acting on it. Use when a change needs an independent reviewer or review comments must be judged. Trigger on 審查, 找人審, 審查意見, 審查結果."
license: MIT
metadata:
  zh: "規格品質審查"
  zh-hint: "安排規格與品質審查並評估意見"
  category: "審查與驗證"
---

# review-work

## Direct technical review

When explicitly invoked for a PR or code diff, begin with the requested review and the project rules. Skip a redundant router pass; a project-required router or reviewer remains binding. Pure manuscript and mixed requests need the appropriate scoped workflow, not this technical shortcut.

This entry is strictly read-only. Use existing local files, PR metadata and diff, and CI results for the reviewed head. Do not clone, fetch into a checkout, copy files, create a worktree or temporary files/directories (including `/tmp`), or write shell output to disk. Do not run tests, builds, or repository scripts. Do not edit files, post reviews, push or merge. Apply these limits to any downstream review methods, tool calls and independent reviewers in this entry.

If you lack files, checks or access, report the gap as **not verified** and say what you did check. If a required check or reviewer is unavailable within scope, report it as a blocker. If an operation is denied or outside this scope, stop that operation. Do not request permission to run it or retry through another tool. For requested fixes or fresh verification that requires execution or writes, finish the read-only report and use a separately authorized workflow.

## Review procedure

Bind requirements, base/head and affected code. Choose exactly one technical review method for scope (Ponytail Review for diff, Audit for repo). Add spec compliance, security, correctness, regressions, integration and acceptance to the same review brief rather than dispatching another equivalent reviewer. Independent review means a separate actual reviewer; self-review must be labeled as such. Agreement between reviewers or raters is not proof: check any claim they share against the source before relying on it. Respect host and user requirements; missing mandatory reviewer blocks completion.

For feedback, inspect the referenced code and tests, classify severity, validate claims, and explain disagreements with evidence. In explicit read-only or scoped review, report proposed fixes without editing; fix valid issues in focused batches only on a separately authorized write route. In mixed review, apply this technical method to the code only. Re-review changed ranges for fixes, then whole branch when required. A re-review is a closure check: mark each earlier finding closed, partly closed or open with evidence, and review the fixes themselves for new defects. Record unresolved findings, decisions and limitations. End every non-exhaustive review, audit or feedback report with what was not checked, even when nothing was found (the `report-unchecked-scope` check). Required safety and verification issues cannot be deferred to satisfy a retry cap. Use verification-integrity for verdicts, safe-git-ci-discipline for merge authorization.

For explicit deep review or high-risk changes consult [deep review profile](../../docs/references/deep-review.md); use combined spec, standards, structural and security lenses without redundant reviewers. For handoff follow [PR reference](../../docs/references/pr-handoff.md). Consolidate duplicate findings by root cause, record distinct effects and source evidence.

## Provenance

Locally adapted from [requesting-code-review](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/requesting-code-review), [receiving-code-review](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/receiving-code-review), [subagent-driven-development](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/subagent-driven-development). See [upstream license](../LICENSE-Superpowers). This is not the upstream skill or its native plugin.
