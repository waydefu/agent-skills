---
name: execute-plan
description: "Carry out an approved plan task by task: prove each task with its own check, keep a ledger that survives a restart, and stop only for the listed reasons. Use when a plan or task list is approved and work starts or resumes. Trigger on 照計畫做, 照計畫開始, 開始實作, 繼續做, 接著做, 把它做完."
license: MIT
metadata:
  zh: "照計畫執行"
  zh-hint: "照核准的計畫執行並記錄進度"
  category: "規劃"
---

# execute-plan

Carry out the approved plan and leave a record that lets a new session continue without this conversation. Do not pause between tasks to ask whether to go on.

## 1. Before the first task

1. Re-read the plan and confirm it is the version that was approved. If the work was approved without a written plan, write its tasks into the ledger first: files, behaviour, check command.
2. Open the ledger: a file where the project keeps its working notes, or the session's task list if it has no such place. Its first lines are the plan's path or source, the repository and branch, and the base commit (`git rev-parse HEAD`). Write the base commit once. On resume read it back; never work it out again from the current head.
3. For every task that uses something another task provides, compare the names, signatures and values. Settle each mismatch now, by the rule in section 3.
4. One writer per worktree. If another writer uses this checkout, work in a separate worktree; if you are already in one, do not create another. safe-git-ci-discipline owns branches, commits and merges.
5. Choose who does the work. The router's `workflow` decides. Without it, do the work yourself unless all four hold: the tasks do not write the same files, a subagent tool exists here, each writer gets its own worktree, and somebody other than the writer reviews the result.

## 2. For each task

1. Read the task's text in the plan again. What you remember of it is a summary.
2. For a behaviour change, write the test first and watch it fail for the reason you expect. A new test that passes before the change proves nothing: fix the test. If no test can run here, write down why and which check replaces it.
3. Make the smallest change that passes. Test through the public interface, not internals. Never delete the user's existing code to force a test-first order. For rules that must hold for all inputs (parsers, codecs, ordering), use [property testing](../../docs/references/property-testing.md).
4. Run the task's check command and compare its output with what the plan expects.
5. Write the ledger line, then start the next task.

**A task is done** when its check ran in this session and you read the output, its test failed before the change and passes after it, and every difference from the plan has a ruling in the ledger. An earlier result may stand in for a rerun only if the commit, inputs and environment are the same; cite it. Otherwise the line says `NOT RUN` and why, never `pass`.

```text
Task 2: pass - src/upload.js, test/upload.test.js - `node --test test/upload.test.js` -> 6 pass, 0 fail
Task 3: ruling - plan retries 5 times, spec allows 3 - used 3, the spec decides - if wrong: change one constant
```

Commit only if the user, the plan or a project rule calls for commits. Otherwise leave the changes uncommitted and list the files. Keep secrets and transcripts out of the ledger.

## 3. When something does not match

| What happened | What to do |
| --- | --- |
| The check fails and the code is wrong | Find the cause with evidence-first-debugging. Do not patch the output to match. |
| The plan contradicts the spec, or a step cannot work | Unless the user approved that difference, follow the spec, make the smallest change that satisfies it, write a ruling, continue. |
| Neither the plan nor the spec answers it | Take the option that is easiest to undo, write a ruling, continue. |
| Three fixes for the same problem have failed | Stop that task and record what each attempt showed. Continue with tasks that do not depend on it. |
| A required check or reviewer is unavailable | Record a blocker. Do not skip it, lower it or replace it with your own opinion. |

**Stop and ask only for these, and only when they are not already approved:**

1. an action that cannot be undone, such as deleting data or rewriting history;
2. a change to secrets, permissions or security settings;
3. an effect outside this worktree that is not already authorized, such as a push, merge, publish, deployment or message;
4. anything the plan marks `Needs approval`, or that a project rule or the approval list in safe-git-ci-discipline reserves for the user (for example a new runtime dependency or a breaking interface change);
5. a plan so wrong that every way forward would be a guess.

While waiting for an answer, finish the tasks that do not depend on it.

## 4. When workers do the tasks

- The brief stands alone: goal, files the worker may change, base commit, signatures it uses and provides, exact values, check command and expected output, and what to do when blocked. Do not write "as discussed" or "the file from before".
- The worker returns changed files, commands with results, rulings and what it could not check. No transcripts.
- Give mechanical work to the cheapest model that can do it; give integration and judgment to a stronger one. For several models or a native workflow, use [model orchestration](../../docs/model-orchestration.md): never start a second controller over an active one, and report the model, effort and usage only as observed.
- After merging workers' changes, run their checks again on the combined result.
- For several clients or sessions, use repository-agent-collaboration for ownership and handoff.

## 5. Finish

1. Run the project's required checks on the final state. Use verification-integrity before calling anything passed.
2. Get one review of the whole change through review-work, not one per task on top of it. If nobody independent is available, call it a self-review. After fixes, re-review only what changed.
3. Report what now works, each check and its result, every ruling with its cost if wrong, what was not done or not checked, and the next step that needs approval.

## Provenance

Own workflow, rewritten 2026-12-22. Ideas from Superpowers [executing-plans](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/executing-plans), [subagent-driven-development](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/subagent-driven-development), [dispatching-parallel-agents](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/dispatching-parallel-agents), [test-driven-development](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/test-driven-development), [using-git-worktrees](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/using-git-worktrees) and [finishing-a-development-branch](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/finishing-a-development-branch) (rulings, stop reasons, completion conditions; [license](../LICENSE-Superpowers)), [Matt TDD](https://github.com/mattpocock/skills/blob/fe3b143d813e0d9f0b22531e4e4c5f239745d643/skills/engineering/tdd/SKILL.md) and [ATS routing](https://github.com/Supersynergy/agent-token-saver-skill-router/blob/613f58cf12c782793c3423a290dabedd7b804256/SKILL.md). Not the upstream skills or their native plugin.
