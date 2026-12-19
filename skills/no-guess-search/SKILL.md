---
name: no-guess-search
description: >-
  Before planning on an external fact, and after getting stuck once, check
  current official or authoritative docs instead of relying on model memory or
  guessing. Use when a plan depends on a standard, regulation, platform or
  tool behaviour, version or model; when stuck, unknown, unsure about an API,
  compile flags, headers, ABI, SCM_RIGHTS, host tests, missing includes, or
  any next step that would be invented rather than read. Trigger on 卡住,
  不要瞎猜, 規劃前, 新標準, 官方, 權威, 過時, 上網查, 最新, 最優解,
  亂試, 只靠記憶, look up, search the web.
metadata:
  zh: "先查官方文件"
  zh-hint: "卡住或靠外部事實時先查官方"
  category: "查資料與偵查"
---

# No Guess Search

規劃依賴外部規格或版本時，先查適用的官方或權威文件。本機與倉庫事實先查本地證據。
若仍卡住，換一種有依據的方法重試一次；仍無解就查權威資料，不重複猜測。

## When

Two triggers.

1. **Before planning.** The plan depends on an external fact: a standard,
   regulation, platform or tool behaviour, a version, model availability.
   Check today's official page first; model memory stops at its cutoff and
   misses what came after. Facts the repository or the machine can answer
   still come from local source and command output, not from a search.
2. **When stuck.** Local source/authority was read and the next step would
   still be inferred. Retry once with a different approach; if that also
   fails, search at once. Examples: unknown API, header isolation, host vs
   Android compile, ABI/`sizeof`, `recvmsg`/`SCM_RIGHTS`, tool flags, missing
   include, or a look-alike parser when production code exists.

Do not guess through a second attempt and do not repeat the same unproven
idea.

## Sources

Use only current official or authoritative documents:

- Vendor/project docs for the installed version (Android/NDK, POSIX/Linux man,
  LLVM/Clang, X.org, kernel, GitHub Actions).
- Bind URL, version, and date. Prefer the live canonical page over mirrors.
- Reject blogs, forums, Stack Overflow, and superseded/archived pages as
  authority. An old official page that the vendor replaced is 過時 / outdated —
  do not use it.

## Do

1. WebSearch/WebFetch the current official page.
2. Bind URL + version/date + the exact claim. Mark what could not be opened
   as unverified; a search summary or a secondary source is not confirmation.
3. Treat another model's answer as a lead, not evidence: verify each claim
   the same way before using it.
4. If that page and local source still disagree, stop and report UNKNOWN.

## Do not

Guess include paths, compiler flags, wire sizes, or a disconnected
implementation. Blind retries of the same unproven idea are forbidden.

Related: `evidence-first-debugging`, Serena `mem:global/no-guess-search`.
