# Upstream capability inventory

Static review at Agent Skills `21504f9` for [#18](https://github.com/waydefu/agent-skills/issues/18). The [registry](../../router/registry.json) has 25 task skills plus the separate `agent-router` bootstrap. The [source map](../../router/upstream-map.json) has 7 Ponytail, 15 Superpowers and 5 GPU entries. Keep the pins and [MIT provenance](../../research/upstream.md): Ponytail 5.3.3, Superpowers 7.0.2. No upstream runtime, performance or host qualification in this review.

| Source capability | Local disposition | Acceptance / limit |
| --- | --- | --- |
| Ponytail core, review, audit, debt, gain, help | Six local instruction equivalents | Match scoped outputs; no native command or performance parity claimed. |
| Ponytail Band and statusline | Reporting guidance; interactive UI deferred | First compare synthetic local totals and distinguish unknown from zero. Then verify a supported interactive host; headless is not equivalent. |
| Ponytail Board and session import | Deferred | Separate permission for local storage and each export; synthetic UI fixtures, no automatic import. |
| Ponytail repo map | Scoped file navigation; native hook deferred | Require bounded read-only output and measure context cost before adopting. |
| Superpowers bootstrap | Replaced by one local advisory router | One bootstrap, manual fallback and no duplicate injection; #17 owns host qualification. |
| Brainstorming and writing plans | `design-and-plan` | Validate material ambiguity, alternatives, approvals and scope. |
| Execute plans, subagent-driven development and parallel dispatch | `execute-plan` and `review-work` | Planning is not actual dispatch; #19 owns authority and isolation. |
| TDD, debugging and completion verification | Local workflow plus GPU evidence skills | Validate baseline/candidate tests, exact revision and checked postconditions. |
| Requesting and receiving code review | `review-work` and `ponytail-review` | Preserve reviewer independence and spec/code-quality checks. |
| Worktrees and finishing a branch | Git/CI and verification skills | Test approval and cleanup denials; no automatic merge or deletion. |
| Writing skills and original evaluators | `evaluate-skill`; native helpers reference-only | Add deterministic positive and negative trigger fixtures before runtime parity claims. |
| Diagnosing Superpowers and original diagnostics | `diagnose-session`; native export deferred | Authorized minimized local evidence only, no automatic session import/export. |
| Visual companion | Static mockup workflow only | No bundled browser, server, downloader or remote assets. Separate approved local qualification before any integration. |
| Host adapters and hooks | Pinned reference and separate local candidates | Qualify install, discovery and rollback per host in #17. |

Prioritize bounded metrics and trigger fixtures before ports. Keep core install independent of optional helpers and upstream trees.
