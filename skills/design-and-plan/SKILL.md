---
name: design-and-plan
description: "Resolve material design decisions and plan nontrivial engineering work before writing code: read existing authority, explain options and trade-offs, confirm decisions that need approval, then record scope, acceptance criteria and verifiable tasks. Use when the user asks how something should be done or wants a plan first. Trigger on 規劃, 計畫, 方案, 怎麼做, 你打算, 先說你的理解, 先不要動手."
license: MIT
metadata:
  zh: "設計與規劃"
  zh-hint: "先定設計決策，再規劃大工作"
  category: "規劃"
---

# design-and-plan

Turn a request into decisions that someone else can carry out. The plan is good enough when a reader who has only the plan and the repository can do every task and can tell whether it worked, without asking what you meant.

**No plan needed** when all three hold: the wanted behaviour is already stated, the change stays inside one module, and one test or command can prove it. Make the change directly.

## 1. Read, then ask once

Read the project rules, the issue or spec, the code to be changed, its callers and its tests. Then list everything the request leaves open and settle each item:

| The open item | What to do |
| --- | --- |
| The repository or the machine can answer it | Look it up. Cite `path:line` or the command. |
| It is an outside fact: a standard, a version, how a platform or tool behaves | Check the official source with no-guess-search before planning on it. Memory and another model's answer are leads, not evidence. |
| Every reading gives the user the same result | Take the simplest reading and write it under Assumptions. |
| The readings give different results, or the choice is hard to undo, costs money, or changes a public interface or a data format | Ask the user. |

Put all questions in one message. For each, give the options, what each one costs the user, and the one you recommend. Do not ask again about something already approved. If nobody can answer now, plan with the option that can be undone and mark it `UNCONFIRMED`; the tasks that depend on it wait for the answer.

## 2. Choose the design

- Search for an existing component, standard library or platform feature that already does the job, and name what you found. Add a new abstraction only when two tasks in this plan use it.
- Compare approaches only when they differ in something the user would notice: result, cost, risk, or how hard they are to undo. One line per approach, then the choice and the reason.
- For a domain or architecture change, read the [architecture reference](../../docs/references/architecture.md). For an incompatible change that has to roll out in stages, use safe-migration.
- A feasibility trial answers a question. Its code is thrown away unless the plan has a task that adopts it.

## 3. Write the plan

```text
Goal: what the user can do afterwards, in one sentence
Not included: what a reader might expect but will not get
Limits: exact values copied from the request or spec; for speed, security or capacity, a number and the command that measures it
Decisions: what - why - what it costs if wrong
Assumptions: what you took as true; mark each unconfirmed number UNCONFIRMED
Likely to break: up to five inputs or failures the request implies but does not mention - expected behaviour - the task whose test covers it

Task 1: name
  Files: create / change / test, with full paths
  Uses: names and signatures it takes from existing code or earlier tasks
  Provides: names and signatures later tasks rely on
  Behaviour: what is different afterwards, with exact values
  Test: test name and what it asserts
  Check: command -> the output that means it worked
  Waits for: task numbers, or none
  Needs approval: the action that needs the user's yes, or none
```

- A task is the smallest change that has its own test and that a reviewer could reject while accepting the others. Setup, configuration and documentation belong to the task that needs them.
- Cut tasks by behaviour someone can use, not by layer (all storage, then all logic, then all screens).
- Write signatures and assertions, not function bodies. Write a body only for an algorithm that the signature and the test do not determine.
- Two tasks that write the same file or the same state run one after the other. `router/task-graph.mjs` finds missing dependencies and cycles; tasks it puts in one layer are candidates for parallel work, not permission for it.

## 4. Check the plan before showing it

1. Every requirement points to a task. Add the missing ones.
2. Every name in a `Uses` line matches the `Provides` line or the existing code, letter for letter.
3. No line leaves the decision to the reader: "TBD", "handle edge cases", "add validation", "as needed", "if appropriate". Replace each with a value, a file or a test.
4. Every `Check` command exists in the repository, or a task creates it.
5. The plan is shorter than the code it describes. If not, remove function bodies.

## 5. Hand it over

- The user wants only the plan or your understanding (先說你的理解, 先不要動手): answer in chat and create no file.
- Otherwise save it where the project keeps its plans. If the project has no such place, keep it in chat.
- End with the questions still open and the tasks that need approval.
- A finished plan does not authorize the work. Go on to execute-plan only when the user's message or a project rule already does.

## Provenance

Own workflow, rewritten 2026-12-22. Ideas from Superpowers [brainstorming](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/brainstorming) and [writing-plans](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/writing-plans) (task interfaces, inputs the spec does not mention, plan self-check; [license](../LICENSE-Superpowers)) and [Matt ticket decomposition](https://github.com/mattpocock/skills/blob/fe3b143d813e0d9f0b22531e4e4c5f239745d643/skills/engineering/to-tickets/SKILL.md). Not the upstream skill or its native plugin.
