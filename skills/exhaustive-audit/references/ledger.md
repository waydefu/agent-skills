# Ledger contract

The ledger is the audit's state. Keep it in JSON with `schemaVersion: 1`; [`ledger.mjs`](../scripts/ledger.mjs) rejects unknown fields and the cases below.

## Fields

- `revision`: full commit id (40 or 64 hex). `resumedFrom`: the prior commit after a resume.
- `scope`: what was asked, in words (paths, packages, exclusions).
- `dimensions`: all twelve keys (`correctness`, `security`, `privacy`, `data-consistency`, `concurrency`, `architecture`, `performance`, `testing`, `dependencies`, `deployment`, `ui-ux`, `docs-governance`), each `{applicable:true}` or `{applicable:false, reason}`.
- `units`: `{id, state, reason?, exclusion?, dependsOn?, evidence?}`. `id` is a relative path (file or module directory). `dependsOn` lists unit ids whose change can break this unit.
- `findings`: `{id, severity, status, dimension, rootCause?, locations[{path, line?}], case, evidence[], impact, fix, verification, stale?}`. Every location path is a unit id.
- `budget` (optional): `{exhausted, limits[{kind, limit, used?, usedSource?}]}`; `kind` is steps, minutes, tokens or quota.
- `blockers` (optional): `[{reason, detail?}]`, for example tool-unavailable, access-denied, write-denied.

## Unit states

| State | Meaning | Required |
| --- | --- | --- |
| unread | Listed, not opened | |
| read | Opened; no semantic review yet | |
| reviewed | Reviewed against every applicable dimension | |
| verified | Reviewed and a claim checked against evidence | evidence |
| blocked | Could not be reviewed | reason |
| not-applicable | Excluded from the denominator | exclusion (generated, vendor, binary, out-of-scope, removed) and reason |

Coverage ratio is (reviewed + verified) / (units not excluded). With nothing in scope the ratio is null, never 0.

## Findings

Severity follows ponytail-audit groups: `must-fix` (bug, security, data loss, breaks at expected load), `should-fix`, `nice-to-have`. Status: `confirmed` (case traced in source with evidence), `not-run` (needs execution that was not performed), `not-reproduced` (attempted, did not reproduce). Evidence is required for every status. Findings that share `rootCause` are reported as one entry with every location.

## Verdict

1. NOT-READY: a confirmed, non-stale must-fix exists, even on partial coverage.
2. BLOCKED: a ledger blocker or a blocked unit.
3. PARTIAL: units remain unread or read, or a finding is stale. Budget exhaustion is recorded as a reason.
4. NOT-READY: complete coverage, but a must-fix is only not-run.
5. READY: none of the above. Residual risk still lists N/A dimensions, exclusions and non-confirmed findings; no finding is not zero defects.

## Resume

Same revision: finished units (reviewed, verified, not-applicable) are skipped; the rest are the to-do list. New revision with a known change list (`git diff --name-only <prior> <current>`, run where reading is authorized): changed units and their transitive dependents return to unread and lose evidence; findings touching them become stale; new paths become unread units; an exclusion is rechecked only when its own path changed. Unknown change list: every in-scope unit returns to unread. A stale finding is re-confirmed or removed before READY.

## Budget

Steps and minutes may be counted by the auditor (`usedSource: "counted"`). Token and quota use must be host-reported (`usedSource: "host"`); never estimate them. When a limit is reached, stop at the next checkpoint, set `exhausted:true` and report the remaining units.
