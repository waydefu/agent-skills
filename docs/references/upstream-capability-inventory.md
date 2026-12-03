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

## Next selective port: trigger-evidence fixtures

Use the evidence questions in the [pinned upstream test](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/tests/explicit-skill-requests/run-test.sh#L59-L114) as reference. Do not copy or run its runner. Build original, deterministic fixtures for [evaluate-skill](../../skills/evaluate-skill/SKILL.md) with no subprocess, raw transcript, network or added permission.

| Fixture | What counts |
| --- | --- |
| Direct slash | Host expansion with exact revision, namespace and body digest. Zero Skill events can be expected. |
| Ordinary prompt | Successful Skill call for the expected canonical name. Bind tool and arguments to one event and pair success with that call ID. Check event order against required prerequisites. |
| Manual fallback | Read of the verified file may count as fallback, never as native invocation. |
| Negative lookup | Complete evidence shows no unrelated skill or extra router. |
| Bad or absent evidence | Wrong digest, namespace, a failed call or unexpected router fails its expected case. Truncated or missing evidence is NOT_VERIFIED. |

Offline fixture success qualifies the evidence checker only. Live acceptance remains with #17. The optional statusline, Board, repo-map hook and visual companion stay deferred for the reasons above; preserve pins and MIT provenance.
