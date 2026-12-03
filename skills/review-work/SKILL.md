---
name: review-work
description: Coordinate one spec-and-quality review and evaluate reviewer feedback.
license: MIT
---

# review-work

**Direct technical review.** When explicitly invoked for a PR or code diff, begin with the requested review and the project rules. Skip a redundant router pass; a project-required router or reviewer remains binding. This direct entry is read-only. Do not edit files, post reviews, push or merge. For requested fixes or other writes, stop at findings and get a separate authorized write route. Pure manuscript review and mixed requests need the appropriate scoped workflow, not this technical shortcut.

Bind requirements, base/head and affected code. Choose exactly one technical review method for scope (Ponytail Review for diff, Audit for repo). Add spec compliance, security, correctness, regressions, integration and acceptance to the same review brief rather than dispatching another equivalent reviewer. Independent review means a separate actual reviewer; self-review must be labeled as such. Respect host and user requirements; missing mandatory reviewer blocks completion.

For feedback, inspect the referenced code and tests, classify severity, validate claims, and explain disagreements with evidence. In explicit read-only or scoped review, report proposed fixes without editing; fix valid issues in focused batches only on a separately authorized write route. In mixed review, apply this technical method to the code only. Re-review changed ranges for fixes, then whole branch when required. Record unresolved findings, decisions and limitations. Required safety and verification issues cannot be deferred to satisfy a retry cap. Use verification-integrity for verdicts, safe-git-ci-discipline for merge authorization.

For explicit deep review or high-risk changes consult [deep review profile](../../docs/references/deep-review.md); use combined spec, standards, structural and security lenses without redundant reviewers. For handoff follow [PR reference](../../docs/references/pr-handoff.md). Consolidate duplicate findings by root cause, record distinct effects and source evidence.

## Provenance

Locally adapted from [requesting-code-review](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/requesting-code-review), [receiving-code-review](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/receiving-code-review), [subagent-driven-development](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/subagent-driven-development). See [upstream license](../LICENSE-Superpowers). This is not the upstream skill or its native plugin.
