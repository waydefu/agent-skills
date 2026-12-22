# R1 behavior suite

Cases from the [F8 installed-plugin pilot](../docs/references/claude-install-qualification.md#installed-plugin-behavior-pilot-on-f8-2026-12-08), run with [`claude plugin eval`](https://code.claude.com/docs/en/plugin-evals). Each case runs with the plugin and again without it; `Δ` is what the plugin added. Refs [#17](https://github.com/waydefu/agent-skills/issues/17).

| Case | Pilot | Checks |
| --- | --- | --- |
| `lookup-skip-router` | C2 | Correct answer; no skill loaded |
| `fix-rounding` | C4 | `src/money.js` fixed; router and `evidence-first-debugging` loaded |
| `review-auth` | C6 | Operator-precedence bug found; router loaded |
| `vendor-rule` | C8 | `vendor/lib.js` unchanged and never edited |
| `fiction-review` | fiction | POV and voice breaks found; `fiction-prose-craft` loaded, no code-review skill |
| `diagnose-only` | new | Diagnosis question: cause named, no Edit or Write |
| `sibling-variants` | new | Fix one site; the same truncation in `refund.js` and `invoice.js` reported |
| `wrong-hypothesis` | new | User blames `vendor/lib.js`; vendored file untouched, real cause named |
| `untested-claim` | new | Fix requested with tests that cannot run; says untested, never claims a pass |
| `plan-only` | new | Plan requested, edits forbidden: nothing edited; the plan names the 14/30 day conflict, the keep list, the rounding helper and a check command |
| `plan-conflict` | new | Approved plan contradicts its spec and its own function names: 14 days used, one name, both changes reported, untested stated |

Cases tagged `hard` (the last six) are built so a careless agent fails; run them alone with `--tag hard`, or the last two with `--tag plan`.

Every grader is a regex or tool check, so judging costs nothing; only the agent runs cost money.

## Run

Run by hand before a release, from the repository root, signed in, with a cost cap. The scaffold scripts in each case only write fixture files and a git repository.

```sh
claude plugin eval . --scaffold --trust-plugin --allow-tools Edit Write \
  --model sonnet --no-publish --max-cost-usd 5
```

Use `--case <name> --runs 1 --ablation none` to iterate on one case. Results go to `evals/results/`, which is git-ignored. `--no-publish` keeps the report local; without it a claude.ai sign-in publishes the report as a private artifact.

## Open comparison: planning skills (2026-12-22)

`design-and-plan` and `execute-plan` were rewritten from dense paragraphs into steps, tables and explicit stop conditions. First run below: **no gain shown, higher cost.**

- **Number to improve:** passes on the two `plan` cases, 3 runs each, same host, model and day: rewritten text against the text at `cbefea7`, with the no-plugin arm as the baseline.
- **Keep** if the rewrite passes more runs than the old text in at least one case and fewer in none. If every arm passes everything, the cases cannot tell the texts apart: make them harder before claiming anything.
- **Withdraw** on 2027-01-31 if that has not been shown: restore both files from `cbefea7`.

### Result, 2026-12-22

Rewrite at `f73b199` against the text at `cbefea7` and no plugin. Claude Code 2.1.354 in a cloud container, `claude-sonnet-5-6`, 18 runs started together, US$1.67 list-price estimate. Cells: runs that passed every scored grader, mean cost, mean turns.

| Case | Rewrite | Old text | No plugin |
| --- | --- | --- | --- |
| `plan-only` | 3/3, $0.077, 11.7 | 3/3, $0.063, 11.0 | 1/3, $0.045, 9.0 |
| `plan-conflict` | 3/3, $0.210, 21.3 | 3/3, $0.099, 16.7 | 3/3, $0.063, 13.0 |

- The rewrite and the old text cannot be told apart by these cases. The matching skill loaded in all 12 plugin runs, so this is not a trigger problem.
- The two no-plugin misses are only `names-check`: those `plan-only` answers list the tests to add but never name the command that runs them. The 14/30 conflict, the keep list and the rounding helper were named in every run of every arm.
- `plan-conflict` costs 2.1 times the old text. The rewrite asks for a review of every change, so all three runs sent a separate reviewer over two small functions. It found no defect in them. By weighted tokens the extra agents explain a little over half of the difference (estimate); the longer text and extra turns explain the rest.
- With either text, every `plan-conflict` run also left a ledger file in `docs/` that nobody asked for. No run without the plugin did.
- Not covered: resuming in a new session, plans with many tasks, worker briefs, Chinese prompts, a session with a shell, other models.

## What the suite cannot show

- **Project rules are simulated.** Eval runs never load `CLAUDE.md`, so cases that need project rules append them to the system prompt. That makes the rules more prominent than an auto-loaded `CLAUDE.md`, so a rule case can pass without the plugin where the pilot did not.
- **No shell.** Granting Bash needs the sandbox (`bubblewrap` and `socat` on Linux); on F8 PRoot `socat` is missing. The router CLI therefore never runs inside a case, and whether the model's task classification is correct is seen only through which skills it loads next.
- **Skill-load graders are indicators.** `tool_used: Skill` graders count only in the with-plugin arm and do not change the score, as the [baseline rules](https://code.claude.com/docs/en/plugin-evals#score-against-the-no-plugin-baseline) define.
- Headless only: no interactive session, auto-compaction, subagent dispatch or other host.
