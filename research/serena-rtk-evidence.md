# Serena / RTK evidence review — 2026-12-03

## RTK: measure end-to-end accepted work, not local output counter

| Source | Workload / vintage | Finding | Limitation |
| --- | --- | --- | --- |
| [JetBrains, 2026-07-20](https://blog.jetbrains.com/ai/2026/07/rtk-claude-code-token-savings/) | Sonnet 5, Claude Code 2.1.201, RTK 0.43.0, SkillsBench 86 tasks, 425 billed trials | Low +7.6% median cost (80 clean pairs), +13.8% turns; high ~0% (+0.1%); quality similar | Broad benchmark, full-set arms one run per task; old RTK |
| [RTK response, 2026-08-07](https://www.rtk-ai.app/blog/rtk-on-skillsbench/) | Maintainer reproduction v0.45.0, 13 dev tasks | -4.8% cost, p=.305; disputes single-run design | Interested source, no significant effect |
| [Quesma, 2026-09-11](https://quesma.com/blog/does-rtk-make-ai-coding-cheaper/) | Terminal-Bench 2.1, Fable 5.0 / DeepSeek V4 Pro 0813, 1740 attempts | Total bill -5% / +5%; cost per pass -3% / +7%; equal task weighting +1% / +17%; pass rates 84→83%, 71→69% | Different harnesses and models; Fable saving dominated by one task |
| [ATS projection study](https://github.com/Supersynergy/agent-token-saver/blob/593149c3cd48b2c89fdd7ff6433c72a5df529378/docs/RTK.md) | RTK 1.2.0, eight synthetic tasks, Nov 12 | One safe reduction, three no reduction, four lost declared details | Synthetic, no provider calls |
| [RTK issue #2762](https://github.com/rtk-ai/rtk/issues/2762) | 0.42.4, WSL2, July 1 | User reported huge gain counter despite byte-identical reads | Version-specific report, not current defect assertion |
| [Maker Ronin, July 30](https://maker-ronin.cloud/en/blog/rtk-token-killer-claude-code) | Two-month self-report | read 4.5%, grep 7.7%, Vitest 79% local output savings; no noticed daily quota benefit | Self-report |
| [Soba Labs](https://sobalabs.ai/blog/halving-claude-code-token-usage-with-rtk/) | Updated Nov 22 | 49.6% local counter across 1456 commands | Not whole-session usage |
| [Reddit thread](https://www.reddit.com/r/ClaudeAI/comments/1tsnia7/anyone_using_rtk_with_claude_code_are_you_really/) | User experience, June 2026 | 0.3% reported one-day savings, 300+ reads with 0% | Self-selected, unverified |
| [LINUX DO Aug 26](https://linux.do/t/topic/2813594) / [Nov 9](https://linux.do/t/topic/3143733) | Community discussion | Reports missing diagnostics, repeated reads and tool incompatibility; some acknowledge output reduction | Anecdotes, not population estimates |

No representative survey of most users or subscription-quota A/B found. A local raw/filtered bytes estimate is not model billed tokens, cache savings or account quota. Current stable v1.3.0 released Nov 30; older results justify caution, not a claim that all defects persist. Default no rewrite; opt-in preview after local qualification.

## Serena

- [Official evaluation methodology](https://oraios.github.io/serena/04-evaluation/010_methodology.html) and [results](https://oraios.github.io/serena/04-evaluation/030_results/000_evaluation-results.html): agent-assisted one-shot evaluations using JetBrains backend, promising for cross-file refactoring; built-ins better for small edits. Not controlled billing trials for default LSP backend.
- [Minedia/Zenn, Aug 29 2025, updated Aug 6 2026](https://zenn.dev/minedia/articles/serena-mcp-token-benchmark): one Rails migration task per arm; context 108k vs 83k with/without Serena; cost $2.14 vs $2.28. Old configuration with 36 tools. No general conclusion.
- [Local Code Navigator ablation](https://github.com/vkuprin/local-code-navigator): bundled Serena + Semble showed ~5.1x context overhead in author's setup; confounded combined tools and schema loading; not Serena alone or a universal estimate.
- [Serena security](https://oraios.github.io/serena/02-usage/070_security.html): tool-level read-only is not process isolation, particularly with REPL. Use verified native LSP when sufficient, Serena on demand, scoped to correct project. [ast-grep](https://github.com/ast-grep/ast-grep) is complementary structural search, not semantic replacement.

## Local qualification design

Freeze repo HEAD, task, host/version, model, effort, speed, native orchestration, permissions and acceptance. Compare baseline vs native LSP vs Serena (one tool change at a time), and separately raw vs RTK CLI-only; test combination only after individual arms. Include small edit, cross-file rename/reference, structural variant search, verbose successful logs, failed build with planted rare diagnostic, JSON/full patch, and stale/wrong-worktree negative controls. At least five randomized paired repeats per scenario as a starting sample, not proof of statistical power. Separate cold/warm index and provider cache; count all attempts, agents, retries, tool schema, cached/uncached input/output, cost per accepted task, elapsed and peak context, original exit, task quality and lost evidence. Record raw bytes vs output estimate separately. Stop on false green, dropped required evidence, authority violation or wrong-worktree mutation. Enable only when accepted quality preserved and measured net benefit supports the exact workload; no blanket percentage claim. Keep results local/redacted. No actual client install or benchmark performed here.
