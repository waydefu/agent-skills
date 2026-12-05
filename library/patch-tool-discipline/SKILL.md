---
name: patch-tool-discipline
description: "Use when editing files with fuzzy-match patch tools."
license: MIT
metadata:
  origin: "f8-workstation"
  author: "Hermes Agent"
  version: "1.0.0"
  platforms: "linux, macos, windows"
  original-sha256: "cb9c0185dcae"
---

# Patch-Tool Discipline

Fuzzy-match find-and-replace tools silently mangle edits when the match
string touches a line boundary. Three rules keep edits surgical.

## Never end old_string at a line boundary

An `old_string` with a trailing newline fuses the following line onto
the last line of `new_string` (or strips the newline), producing
merged lines and syntax errors — observed three times in one session
across test, gate, and doc files, each needing an immediate revert.

- `old_string` must end with visible characters, never `\n`.
- To insert before a line: `old_string` is that single unique line;
  `new_string` is the new content + newline + that same line.
- Include enough surrounding context for uniqueness instead of
  extending to line edges.

## Verify every edit immediately

After each patch: read the returned diff hunk (it shows exactly what
landed), run `git diff --check`, and heed any lint output in the tool
result. If a hunk shows fused lines, revert that hunk at once before
stacking more edits — later edits on a mangled file compound.

Secret-redaction habits stop at the tool boundary: redact secret VALUES in
chat, reports, and logs, never identifiers inside `new_string` — writing a
placeholder like `***` where the code needs the real variable or field name
produces a patch that applies cleanly and breaks syntax, caught only by the
post-edit syntax check. Reproduce secret-adjacent identifiers (`apikey`,
`token`, key params) verbatim.

## Re-read before mutating

Before a patch or write, confirm the anchor against a fresh read of the
target region — never patch from memory of an earlier read once other turns
or tool calls have intervened. A stale mental copy can match the wrong text
and apply cleanly, so unlike a failed patch it produces no error signal and
the corruption surfaces far later. When in doubt, spend the one read. Authorship is not freshness: re-grep the anchor even for text you wrote yourself earlier in the session — a prior successful patch to the same file is exactly when overconfidence skips the check. A cheap grep of the anchor lines satisfies this for short edits.

## Same-file batching and retries

- Disjoint unique anchors in one file are safe to batch in one turn.
- Overlapping or adjacent regions go sequentially.
- If a patch fails to apply, re-read the file (stale content) before
  retrying — never repeat a stale patch verbatim.
- After two failures on one region, rewrite the enclosing block with
  `write_file` instead of attempting a third patch.
