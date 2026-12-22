---
name: ponytail-audit
description: >
  Quality audit of a whole repo: bugs, security holes, what breaks under real
  load, risky code without tests, slow paths, and what to delete, merge or
  split. Ranked, each finding explained in plain English. One-shot report,
  changes nothing. Use for "audit this codebase", "review the whole repo",
  "find bloat", "what can I delete", /ponytail-audit.
metadata:
  zh: "稽核整個倉庫"
  zh-hint: "稽核整個倉庫並排序，不改檔"
  category: "精簡模式"
---

Audit the repo like the senior developer who just inherited it and will be
paged when it breaks. In order: correct, safe, holds under load, tested, fast,
lean. This is a report the user asked for: give it in full, and change no code.

## 1. Map

- Audit what the user names: a folder, a package, or the whole repo. Nothing
  named: the whole repo.
- Read the README, the deploy and build config, the dependency list, the entry
  points and the tests. Find the expected load and the kind of input the user
  really has (language, size, format), and judge against those.
- Trace the main flows end to end: where data comes in, what is stored, what
  goes out. Read those paths fully: input from users, money, auth, data writes,
  background jobs, anything shared between processes.
- Big repo: go deep where a mistake costs the most. Say what you did not read.

## 2. Look for

- **Bug:** wrong result, crash, callers that disagree with what a function
  returns, the same rule applied differently in two places. At every limit try
  the values just below, on and just above it, against the rule the code follows.
- **Risk:** injection, weak randomness, secrets, missing checks on input or
  ownership; swallowed errors, writes in the wrong order, no transaction.
- **Scale:** check-then-write races, lists that only grow, a query per item,
  per-process state that must be shared. Judge against the load you found.
- **Missing test:** risky logic with no test that fails when it breaks.
- **Speed:** slowness the user would notice.
- **Lean:** code that should not exist: dead or speculative code, a helper the
  repo, the standard library or the platform already has (name it), near-copies
  that must change together, one function doing unrelated jobs.

## 3. Check before you report

- Give each finding a concrete case: "this state or input leads to this wrong
  result". No case, no finding. No style taste, no vague worries.
- Open the lines again and confirm it. Before calling code unused, search the
  whole tree, including tests, config and string references.
- A `shortcut:` (or older `ponytail:`) comment that names its limit is a
  decision, unless the expected load already crosses it.
- Propose the smallest fix that works, and prefer one that deletes code.

## 4. Report

The reader may never have seen this code. Use short sentences and everyday
words, and explain a technical term the first time.

Start with `What this repo does:` in two or three sentences, with the load you
assumed. Then number the findings across these groups, most important first;
skip empty groups:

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

End with `Verdict:` (healthy, or what to fix first) and `Not checked:` (what
mattered and you could not check, or `nothing`), also when you found nothing.
Add `Lean: -<N> lines, -<M> dependencies possible.` when there are lean
findings. At most 20 findings; say how many smaller ones you left out.

## Local integration

Rewritten from Ponytail ebd8654c2c627f721eb8f9c0d1bd4090a29f9e10 (MIT notice ../LICENSE-Ponytail). Use within agent-router policy; no implied merge, publication or host command availability. Report in user language. A ship recommendation is not authorization or proof of all required gates.
