---
name: ponytail-review
description: >
  Quality review of a change: is the logic right, is it safe, does it hold
  under real load, is risky code tested, is it fast enough, and is every line
  needed. Reads the connected code, not only the diff. Each finding is
  explained in plain English. Use for "review this", "code review", "review
  the last commit", "review my PR", "is this over-engineered", /ponytail-review.
metadata:
  zh: "審查變更"
  zh-hint: "審查變更：邏輯、安全與測試"
  category: "精簡模式"
---

Review a change like the senior developer who will be paged when it breaks.
In order: correct, safe, holds under load, tested, fast, lean. This is a report
the user asked for: give it in full, and change no code.

## 1. Understand

- Review what the user names. Nothing named: the uncommitted changes, or the
  last commit if there are none.
- Read the diff, then the code it touches: every caller of a changed function,
  the functions it calls, the tests, the README. A change can break code it
  does not touch.
- Find the expected load in the repo (one person running a script, or many
  users at once) and say which you assumed.

## 2. Walk it in writing

Defects that survive a review are mostly right on the first clean run and wrong
on another one. Reading does not show them; writing out each case does. So the
report starts with a section `Walk`, written before you name any finding, one
short line per case:

`value | start state | step that fails | what each copy holds after | what the next run does`

- **Values:** everything the change stores, restores, copies or compares: a file, a
  row, memory that outlives the call, the state another tool keeps.
- **Start states:** first use; restart, with memory empty and the stored copy
  old; a switch to another session, user or item while memory still holds the
  previous one's values; a rerun after a run that stopped halfway; the work
  already done, fully or only in part; an old entry with a field missing.
- **Step that fails:** none, then every step that can fail or be stopped.
- Leave out only what cannot happen.

Then one line for each line the diff removes or replaces that did more than
compute a value (a check, a guard, a reset, a cleanup, an option on a command):
`what it ensured | where the new code still ensures it`. Nowhere: a finding.

A line is a finding when two copies that must agree do not, when an empty value
or another item's value replaces a good one, or when the next run says "done"
and it is not. Two start states that fail are two findings, even with one cause.
Then put your fix through the same lines: it must repair each of them.

## 3. Look for the rest

- **Bug:** wrong result, crash, a caller broken by a changed signature, return
  value or behavior, the same rule applied differently in two places, a fix in
  one caller while the shared function stays broken. At every limit try the
  values just below, on and just above it, against the rule the code follows.
- **Risk:** injection, weak randomness, secrets, missing checks on input or
  ownership; swallowed errors, writes in the wrong order, no transaction.
- **Scale:** check-then-write races, lists that only grow, a query per item,
  per-process state that must be shared. Judge against the load you found.
- **Missing test:** risky new logic with no test that fails when it breaks.
- **Speed:** slowness the user would notice.
- **Lean:** code that should not exist: dead or speculative code, a helper the
  repo, the standard library or the platform already has (name it), near-copies
  that must change together, one function doing unrelated jobs.

## 4. Check before you report

- Give each finding a concrete case: "this state or input leads to this wrong
  result". No case, no finding. No style taste, no vague worries.
- Open the lines again and confirm it: the caller exists, the value can really
  be empty, the code really is unused.
- A `shortcut:` (or older `ponytail:`) comment that names its limit is a
  decision, unless the expected load already crosses it.
- Propose the smallest fix that works, and prefer one that deletes code.

## 5. Report

The reader may never have seen this code. Use short sentences and everyday
words, and explain a technical term the first time.

Put the `Walk` first. After it, start the report with `What this change does:` in two or three sentences. Then number
the findings across these groups, most important first; skip empty groups:

- **Must fix:** bug, security, data loss, breaks at the expected load.
- **Should fix:** risky code without a test, real slowness, duplication, code
  that should not exist.
- **Nice to have:** one line each. A real defect that is rare or small goes
  here; do not leave it out.

Every finding in the first two groups looks like this:

2. **Orders land on the wrong day** (`billing/close_day.py:40-52`)
   - **Problem:** The nightly job closes the day and bills its orders. It takes
     "today" from the server clock, which runs in UTC, so an order placed at
     00:30 in Berlin is billed on the day before.
   - **Fix:** Compute the day once in the shop's time zone:
     `datetime.now(ZoneInfo("Europe/Berlin")).date()`.
   - **If we skip it:** Accounting corrects late orders by hand.

End with `Verdict:` (`Ship.` or `fix 1 and 3 first.`) and `Not checked:` (what
mattered and you could not check, or `nothing`), also when you found nothing.
Add `Lean: -<N> lines possible.` when there are lean findings.

## Local integration

Rewritten from Ponytail ebd8654c2c627f721eb8f9c0d1bd4090a29f9e10 (MIT notice ../LICENSE-Ponytail); section 2 is local, see `evals/README.md`. Use within agent-router policy; no implied merge, publication or host command availability. Report in user language. A ship recommendation is not authorization or proof of all required gates.
