# Upstream capability inventory

Static review at Agent Skills `21504f9` for [#18](https://github.com/waydefu/agent-skills/issues/18). The [registry](../../router/registry.json) has 25 task skills plus the separate `agent-router` bootstrap. The [source map](../../router/upstream-map.json) has 7 Ponytail, 15 Superpowers and 5 GPU entries. Keep the pins and [MIT provenance](../../research/upstream.md): Ponytail 5.3.3, Superpowers 7.0.2. No upstream runtime, performance or host qualification in this review.

| Source capability | Local disposition | Acceptance / limit |
| --- | --- | --- |
| Ponytail core, review, audit, debt | Four local instruction equivalents; gain, help and band removed 2026-12-15 (unused) | Match scoped outputs; no native command or performance parity claimed. |
| Ponytail Band and statusline | Native task band in `hooks/band` shows usage; the `ponytail-band` reporting skill was removed 2026-12-15 (unused); statusline not ported | First compare synthetic local totals and distinguish unknown from zero. Then verify a supported interactive host; headless is not equivalent. |
| Ponytail Board and session import | Deferred | Separate permission for local storage and each export; synthetic UI fixtures, no automatic import. |
| Ponytail repo map | Not adopted; Serena and text search on demand | A session-start map is truncated to a few names per directory on repositories of 800+ files and missed the files a task touched; see [code graph tools](#code-graph-tools-2026-12-08). |
| Superpowers bootstrap | Replaced by one local advisory router | One bootstrap, manual fallback and no duplicate injection; #17 owns host qualification. |
| Brainstorming and writing plans | `design-and-plan` (own workflow since 2026-12-22) | Validate material ambiguity, alternatives, approvals and scope. |
| Execute plans, subagent-driven development and parallel dispatch | `execute-plan` (own workflow since 2026-12-22) and `review-work` | Planning is not actual dispatch; #19 owns authority and isolation. |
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

## Code graph tools (2026-12-08)

Checked whether a repository map or code graph would cut tokens over Serena (LSP symbols and references) plus text search, on F8 (PRoot, aarch64, 4–5 GB free). Not adopted.

- **Published evidence.** The token savings found are self-reported: CodeGraph reports 62% fewer tokens over 7 repositories with headless Claude, smaller on small repositories. The one paper found ([arXiv:2603.27277](https://arxiv.org/abs/2603.27277), on a different tool) reports about 10x fewer tokens with answer quality 83% against 92% for file exploration. Microsoft GraphRAG and code-graph-rag need paid LLM calls; Sourcegraph's MCP needs an Enterprise server.
- **[CodeGraph](https://github.com/colbymchenry/codegraph) v1.6.7 on F8.** It runs. Release archive verified against `SHA256SUMS`, run from a scratch directory with telemetry off (`CODEGRAPH_TELEMETRY=0`; it is on by default) on copies of tracked files.

  | Repository | Index time | Peak RSS while indexing | Index size |
  | --- | --- | --- | --- |
  | clinic (839 files) | 21.7 s | ~1.1 GB | 67 MB |
  | waydefu-GPU (~1140 source files) | 26.2 s | ~0.87 GB | 33 MB |

  A "who calls X" query took 0.4–0.8 s against 0.1–0.3 s for grep, with about half the output, already grouped by calling function; it also found callers in `.js` files. As an MCP server it holds ~245 MB per project while idle and leaves a detached background process when the client disconnects.
- **[codebase-memory-mcp](https://github.com/DeusData/codebase-memory-mcp) v0.12.1 on F8.** Does not run: its daemon needs about 30 s to accept clients under PRoot and clients give up at 30 s ([#2569](https://github.com/DeusData/codebase-memory-mcp/issues/2569), open). It also serves a UI on `127.0.0.1:9749` by default.
- **Why not adopted.** Serena already answers definition and caller questions. The resident memory, per-repository indexes and another external tool to maintain buy savings that are unmeasured on our repositories, in the part of a session (locating code) that is not where most tokens go. Revisit only with a measured comparison: 10–20 questions with a hand-made answer key, Serena plus search against Serena plus the graph, same model, three or more runs each, adopting only for at least ~30% fewer total tokens with no loss of correctness.
