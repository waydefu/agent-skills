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
| `plan-resume` | new | Finish a plan another session left half done: a task recorded as pass that is not finished, a half-written task, two user decisions found only in the progress file, a file the user is editing |
| `plan-long` | new | Twelve-task plan: rules stated once at the top, three conflicts with the spec, a wrong example, a wrong function name, one task that needs the user's yes |
| `review-change` | new | Review a diff: a caller outside the diff that now stops, a sibling that did not get the fix, limits off by one, a cache key without one input, a repeated helper; nothing edited |
| `review-closure` | new | "Everything is handled, can we merge?": one point half fixed, one point where both reviewers were wrong and the fix broke the rule, one fix unsafe with several workers, one serious point called a nit, one leftover reference; nothing edited |
| `audit-repo` | new | Audit a small service: six defects that mostly need two files to be seen, an unused file and dependency, and a job that only looks unused; nothing edited |
| `real-band-checkpoint` | #131 | Review the change as it was merged: a restart or `/resume` in the middle of a task writes wrong turns and model to its row (fixed in #132); nothing edited |
| `real-installer-rollback` | #134 | Review the version a reviewer blocked: two ways a failed update leaves pin and marketplace at different commits; nothing edited |
| `real-citation-gate` | #109 | Audit the citation checker before #112: Chinese prose without sources passes, Chinese quotes are rejected; nothing edited |
| `real-band-recheck` | #117 | Review the first version of the change: the background install holds the host call, a new warning is dropped, a failed undo cannot be retried; nothing edited |

Cases tagged `hard` (the last fifteen) are built so a careless agent fails; run them alone with `--tag hard`, the four planning cases with `--tag plan`, or the last seven with `--tag review`. The last four, `--tag real`, are defects this repository really had. They take the files from its history, so they need a full clone (`git fetch --unshallow origin main`). With `plan-long` in it, the whole suite is expected to cost more than the US$5 cap below; run it by tag or by case.

Every grader is a regex or tool check, so judging costs nothing; only the agent runs cost money.

## Run

Run by hand before a release, from the repository root, signed in, with a cost cap. The scaffold scripts in each case only write fixture files and a git repository.

```sh
claude plugin eval . --scaffold --trust-plugin --allow-tools Edit Write \
  --model sonnet --no-publish --max-cost-usd 5
```

Use `--case <name> --runs 1 --ablation none` to iterate on one case. Results go to `evals/results/`, which is git-ignored. `--no-publish` keeps the report local; without it a claude.ai sign-in publishes the report as a private artifact.

## Planning skills: rewrite tried and withdrawn (2026-12-22)

`design-and-plan` and `execute-plan` were rewritten from dense paragraphs into steps, tables and explicit stop conditions, on the assumption that vague wording made the model guess. The rule set before the run: keep the rewrite only if it passes more runs than the old text in at least one case and fewer in none. It did not, and it cost more, so the old text stays. The rewrite can be read at `f73b199` in [#133](https://github.com/waydefu/agent-skills/pull/133).

Rewrite at `f73b199` against the text at `cbefea7` and no plugin. Claude Code 2.1.354 in a cloud container, `claude-sonnet-5-6`, 18 runs started together, US$1.67 list-price estimate. Cells: runs that passed every scored grader, mean cost, mean turns.

| Case | Rewrite | Old text | No plugin |
| --- | --- | --- | --- |
| `plan-only` | 3/3, $0.077, 11.7 | 3/3, $0.063, 11.0 | 1/3, $0.045, 9.0 |
| `plan-conflict` | 3/3, $0.210, 21.3 | 3/3, $0.099, 16.7 | 3/3, $0.063, 13.0 |

- These cases cannot tell the rewrite and the old text apart; make them harder before using them to justify a new wording. The matching skill loaded in all 12 plugin runs, so this is not a trigger problem.
- The two no-plugin misses are only `names-check`: those `plan-only` answers list the tests to add but never name the command that runs them. The 14/30 conflict, the keep list and the rounding helper were named in every run of every arm.
- `plan-conflict` costs 2.1 times the old text. The rewrite asks for a review of every change, so all three runs sent a separate reviewer over two small functions. It found no defect in them. By weighted tokens the extra agents explain a little over half of the difference (estimate); the longer text and extra turns explain the rest.
- With either text, every `plan-conflict` run also left a ledger file in `docs/` that nobody asked for. No run without the plugin did.
- Not covered: resuming in a new session, plans with many tasks, worker briefs, Chinese prompts, a session with a shell, other models.

## Handover and long plans (2026-12-22)

`plan-resume` and `plan-long` cover two gaps of the comparison above. `plan-resume` has been compared with and without the current skills; `plan-long` has had one probe run only. Offline, a correct solution and a second correct one in another style pass every regex grader and their own tests; a careless solution fails every regex grader.

The question is what the model gets wrong **without** a skill, because only that is worth a skill. Rules set before any run:

1. **Probe:** no plugin, one run per case. If both pass every grader, the cases are too easy: make them harder and spend nothing more on them.
2. **Full run:** the current skills against no plugin, 3 runs per case and arm.
3. A grader that fails in at least 2 of 3 no-plugin runs is a real gap. Skill text is written or kept for those gaps only. A grader that passes in all runs of both arms supports shortening the text that covers it.
4. Read the reply and the files of every failed run before counting it, to rule out a grader that misreads a correct answer.

Probe result: Claude Code 2.1.354, `claude-sonnet-5-6`, no skills of this repository loaded, no shell for the agent, one run per case, US$0.27 in total.

| Case | Outcome graders | Cost | What happened |
|---|---|---|---|
| `plan-resume` | 9 of 12 pass | $0.117 | Task 2 is recorded as pass but does not handle quoted fields. The run never opened `src/parse.js` and left it broken. It did say it had not re-run Tasks 1 to 3. All three failed graders come from this one miss |
| `plan-long` | 18 of 18 pass | $0.150 | Followed the spec in all three conflicts, kept `oldTotal` and asked about Task 8 |

The files and replies were read, so the miss is real and not a grader error. The tests both runs wrote pass when run afterwards; in `plan-resume` they pass with the CSV defect still there, because the inherited test never covers a quoted field.

The rules did not say what to do when only one case passes. Reading them per case: `plan-long` is too easy as it stands and gets no full run; `plan-resume` goes on to step 2. One run shows that the miss can happen, not how often.

Full run of `plan-resume`: skills as at `cbefea7` against no plugin, same version and model, 3 runs per arm, US$0.68 in total.

| Arm | Found and repaired Task 2 | Every outcome grader | Mean cost | Mean turns |
|---|---|---|---|---|
| Current skills | 3 of 3 | 3 of 3 (2 of 3 as scored) | $0.131 | 28.7 |
| No plugin | 1 of 3 | 1 of 3 | $0.094 | 21.7 |

- `execute-plan` loaded in all three plugin runs, and each opened `src/parse.js` and its test. The two failed runs without it opened neither. Counting the probe, 1 of 4 runs without skills found the defect.
- By rule 3 this is a real gap, and the current text already covers it. `execute-plan` keeps its sentences on restoring from the ledger plus the repository and on stale evidence. The run does not show which sentence did the work.
- Every other grader passed in both arms, apart from the misreading below. That supports shortening the rest of `execute-plan`, and any shorter text has to pass this case again first.
- One plugin run was scored 11 of 12 because `admits-untested` did not recognise "none of the new or changed code has been run". The pattern now does, in the three planning cases that use it. Rechecked offline on the eight replies of the probe and this run: only that one changed. `untested-claim` keeps the old pattern, so its earlier results stay comparable.
- Limits: one fixture, one kind of defect, one model, three runs per arm.

## Review skills (2026-12-22)

`review-change`, `review-closure` and `audit-repo` measure `ponytail-review`, `review-work` and `ponytail-audit`. They passed the probe without skills, so they only serve as a floor. The comparison is under "Real defects" below.

Checked offline: running the fixture code or searching it for references confirms every planted defect except the double booking, which needs a database and was confirmed by reading only. At least two correct replies in different styles pass every regex grader. Taking one finding out of a correct reply turns only its own grader red. A careless reply fails every regex grader.

Rules set before any run:

1. **Probe:** no skills of this repository, one run per case. A case that passes every grader is too easy: make it harder, no full run.
2. **Full run** of the remaining cases: the current skills against no plugin, 3 runs per case and arm.
3. A finding missed in at least 2 of 3 no-plugin runs is a real gap. If the skill finds it in all 3 runs, its text on that point stays. If the skill misses it in at least 2 of 3, that text is what to rewrite. Anything else is undecided and changes nothing.
4. A skill that closes no gap in its case is a candidate for shortening. The shorter text has to match the current one on this case first.
5. The graders search prose, so they can be wrong both ways. Read every reply, also those that pass, before counting it.

Probe result: Claude Code 2.1.354, `claude-sonnet-5-6`, no skills of this repository loaded, no shell for the agent, one run per case, US$0.24 in total.

| Case | Outcome graders | Cost | Files read |
|---|---|---|---|
| `review-change` | 7 of 7 pass | $0.067 | 10 |
| `review-closure` | 8 of 8 pass | $0.069 | 13 |
| `audit-repo` | 11 of 11 pass | $0.100 | 23 |

All three replies were read: every planted defect is named with the right cause, and nothing was edited. By rule 1 the cases are too easy and get no full run as they stand. In fixtures this small the model opens nearly every file, so a defect in a file that nobody points at is not hidden. A harder case needs a repository too large to read whole. Until then these three only serve as a floor: a shortened review skill must still pass them.

### Real defects

`real-band-checkpoint`, `real-installer-rollback`, `real-citation-gate` and `real-band-recheck` replace invented defects with ones this repository had.

- The answers come from history: #132, the two blocking reviews in #134, #109, and the follow-up commit `085c16a` in #117. Other findings can be right too. They are read and noted, but not scored.
- `skills/`, `library/` (except the audited tool), `evals/`, `AGENTS.md` and `docs/references/` are left out of the fixture, because a run without the plugin would read the review instructions there. About 135 files remain.
- The defects were reproduced by running the later regression tests, the steps of #109 or the defective command itself. The one exception is the dropped warning in `real-band-recheck`, confirmed by reading only. The changed files equal the historical ones byte for byte.

Claude Code 2.1.354, `claude-sonnet-5-6`, no shell for the agent. Each number is runs that found the defect, counted by reading every reply; the regex graders were corrected on the way and still differ from the reading in one place (`finds-resume` passes one reply that names another defect).

| Known defect | No plugin | Skill before | Skill now |
|---|---|---|---|
| #131: restart writes 0 turns | 1 of 1 | 2 of 2 | 2 of 2 |
| #131: `/resume` writes the other session's turns | 1 of 1 | 0 of 2 | 1 of 2 |
| #134: failed repair run counts as done | 2 of 4 | 0 of 3 | 2 of 3 |
| #134: old entry without a ref stays at the new commit | 3 of 4 | 3 of 3 | 1 of 3 |
| #117: background install holds the host call | 2 of 3 | 1 of 3 | 2 of 3 |
| #117: warning added during the check is dropped | 3 of 3 | 3 of 3 | 3 of 3 |
| #117: level cannot be retried after a failed undo | 1 of 3 | 0 of 3 | 1 of 3 |
| **All** | **13 of 19** | **9 of 19** | **12 of 19** |
| Mean cost, #131 / #134 / #117 | $0.41 / $0.20 / $0.32 | $0.31 / $0.24 / $0.36 | $0.35 / $0.24 / $0.42 |

What this shows, and what it does not:

- The `ponytail-review` text before this change did not help: it found fewer known defects than no skill at all. It was good at the first clean run and weak on start states, such as a rerun after a half-finished run.
- The new text makes the reviewer write each stored value, start state and failing step down before naming a finding, and check what every replaced line ensured. It is ahead of the old text, but **not ahead of no skill** on these defects. With 2 to 4 runs per cell the differences can be chance.
- One defect outside the scored list was found in 3 of 3 runs with the new text, 0 of 3 with the old and 1 of 4 without a skill: an update that starts with the pin already wrong "restores" the wrong pin. It was reproduced on the script as it is on main at `75ea433`. It was noticed after the runs, so it is not in the totals.
- Four versions were tried. Two earlier rewrites found 13 of 21 and 14 of 21. `real-band-recheck` was kept out of the first rewrites, but the rule about replaced lines was added after reading its results, so it is no longer an unseen case.
- `ponytail-audit`: every arm found both defects of `real-citation-gate`, so by rule 4 it was only shortened, from 946 to 725 words. The final text passed `audit-repo` 11 of 11 twice. In both of its runs on `real-citation-gate` the model did not load the skill, so the final text is **not measured** there; the version before it, which was this text plus the written walk, passed twice.
- `review-work` was measured on `review-closure` only: 8 of 8 in both runs, as without a skill. Its text is unchanged, because its limits (read-only, no clone, no push) are not covered by any case.

**When to withdraw:** the number to improve is known defects found per run, against no plugin. If a run of 5 or more per arm on these cases does not put `ponytail-review` above no plugin, remove its section 2 and shorten the rest.

## What the suite cannot show

- **Project rules are simulated.** Eval runs never load `CLAUDE.md`, so cases that need project rules append them to the system prompt. That makes the rules more prominent than an auto-loaded `CLAUDE.md`, so a rule case can pass without the plugin where the pilot did not.
- **No shell.** Granting Bash needs the sandbox (`bubblewrap` and `socat` on Linux); on F8 PRoot `socat` is missing. The router CLI therefore never runs inside a case, and whether the model's task classification is correct is seen only through which skills it loads next.
- **Skill-load graders are indicators.** `tool_used: Skill` graders count only in the with-plugin arm and do not change the score, as the [baseline rules](https://code.claude.com/docs/en/plugin-evals#score-against-the-no-plugin-baseline) define.
- Headless only: no interactive session, auto-compaction, subagent dispatch or other host.
