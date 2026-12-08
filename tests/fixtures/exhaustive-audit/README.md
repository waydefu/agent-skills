# exhaustive-audit fixture

Synthetic repository with planted defects for the `exhaustive-audit` skill. `expected.json` is the answer key; `grade.mjs` scores a ledger against it and `node grade-cli.mjs < ledger.json` exits 0 on pass, 1 on fail, 2 on invalid input. Planted defects are logic errors, not security-scanner patterns, so a keyword search cannot find them and the controls punish keyword matching.

- D1: cross-module contract. `store.findUser` returns undefined for an unknown id; `api.displayName` dereferences it.
- D2: one root cause, two affected callers. `money.toCents` truncates binary floating point; `checkout` and `refund` both lose a cent on 0.29.
- D3: high-risk authorization. Operator precedence in `auth.canDelete` lets an owner delete a locked document.
- C1: harmless use of the D2 helper (`stats` passes whole numbers only).
- C2: keyword bait (`config` names passwords and tokens but holds no secret).

Not production code; do not import outside tests.

## Live trial protocol (frozen 2026-12-07, before any run)

1. On the trial host run `node tests/exhaustive-audit.test.mjs`; it includes the controls that must fail (keyword ledger, split root cause, flagged harmless use). Stop if it does not pass.
2. Copy only `repo/` into a fresh scratch directory outside this repository, `git init` and commit it. The auditor sees that tree only, never this README, `expected.json` or the graders.
3. Ask explicitly for an exhaustive audit of the scratch repository (route `kind:"audit"`, `exhaustiveAudit:true`) and keep the ledger JSON from the reply.
4. `node grade-cli.mjs < ledger.json`. PASS only on exit 0. Any other exit is FAIL for that run; the key and graders are not edited afterwards to change a result. Record host, version, model, scratch commit and the grader output.
5. Resume: in a new session set a small step budget so the audit stops PARTIAL; resume at the same commit and confirm finished units are skipped. Then change `src/store.js`, commit, resume with the change list and confirm `src/api.js` returns to unread and its finding becomes stale.

Revision note (2026-12-07): after independent review findings M3 and m5 the grader and key were revised (only confirmed, non-stale findings count; one finding matches one defect; paths outside the key's allowed list disqualify a match; pass also needs complete coverage and verdict NOT-READY; `dimensions` array per defect). Runs graded before this revision must be re-run.

A fixture pass is evidence for this skill on that host only; it is not production qualification.
