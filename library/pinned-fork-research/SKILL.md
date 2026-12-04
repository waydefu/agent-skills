---
name: pinned-fork-research
description: Use when auditing fork overlap. Pin and compare source.
license: MIT
metadata:
  origin: "hermes-skills-local"
  author: "Hermes Agent"
  version: "0.1.0"
  platforms: "linux, macos, windows"
  original-sha256: "2f7c1f3f245b"
---

# Pinned fork research

## When to Use

Use for read-only upstream contribution triage with a fork corpus. Do not treat the research verdict as authority to implement or publish.

## Procedure

1. Freeze the official default branch and the packaged release independently. Verify live SHA with two ways to read the remote ref; local `origin/master` may be old. Save the relevant comparison and pinned file paths outside the working tree. A moving branch URL is not evidence for a code finding.
2. Treat a user's research shortlist, candidate index, and a newly queried fork listing as separate populations. Batch bounded reads of the existing index; count rows, deduplicate using a documented identifier, and report intersections. Preserve source row mappings and verify any exported crosswalk. Metadata or a `fork:only` search hit does not prove parentage or code equivalence.
3. Narrow remote lookups to recent pushes and mechanism-relevant entries. Drive negative conclusions from pinned source or complete commit comparisons, not README or search results. Distinguish byte-identical blobs, stable patch-ID matches, equivalent behavior with different code, and same goal with different mechanism. Leave truncated comparisons, different fork aliases, uninspected branches, and unknown licenses explicitly unresolved.
4. For a closed pull request, read the closing actor, review and issue history. Author withdrawal, maintainer rejection, superseded change, and no stated reason are distinct. Split released, merged, independently verified, and deployed statuses. Only use exact-version measurements to support current claims.
5. Send bounded subagents small pinned evidence packets so they do not repeat network discovery. Resolve conflicts at the deciding code path and record incomplete agent results. For security-sensitive findings use defensive analysis and existing approved evidence; do not create reproduction or bypass material.
6. If authorized to update an existing workbook, write a separate dated section or tab. Confirm the destination first, explicitly bind the write to the new target, read back the exact cells and check other tab metadata. Do not share the workbook or overwrite the source corpus. Record verified facts, engineering judgment, and untested items separately.
7. When converting a decided study into a preparation pack, freeze the previous verdicts rather than reopening discovery. Split the spec, architecture, acceptance matrix and sending draft among read-only reviewers, then reconcile the scope and gate IDs as the parent. Mark every future test as NOT_RUN, and separate permission to baseline, implement, submit or release so a ready document never advances the product by itself.
