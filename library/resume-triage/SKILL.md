---
name: resume-triage
description: "Use when resuming work with no context."
license: MIT
metadata:
  origin: "f8-workstation"
  version: "1.1.0"
  platforms: "linux, macos, windows"
  original-sha256: "493e20cdb2c1"
---

# Resume Triage

When a session starts (or resumes) with no reliable context and several
branches exist, establish ground truth before touching anything. Never
guess which task is open from branch names or memory.

## Read-only triage sequence

1. `git status -sb` — current branch, clean or dirty, tracking state.
2. `git fetch origin --prune`, then `git log --oneline origin/main -5` —
   has main advanced since the local checkout was cut?
3. `gh pr list --state open` — the actual open work queue.
4. For each candidate PR: `gh pr checks <N>` plus
   `gh pr view <N> --json title,mergeable,mergeStateStatus,updatedAt`.
   - `mergeable=CONFLICTING` / `mergeStateStatus=DIRTY` means main moved
     past the PR base. CI may report "no checks reported" because the
     conflict blocks the run — that is expected, not a pass.
5. Prove merged-vs-stale locally, never infer from titles:
   - `git merge-base --is-ancestor <tip> main && echo YES || echo NO`
   - `git show <ref>:<key-file>` per ref to confirm a change already
     landed on main via another merge.
   - `git log --oneline origin/main..<branch>` and
     `git show --stat <commit>` to summarize what is genuinely unmerged.
6. Report: which checkouts are stale (already merged), which PR is the
   real open task, its base lag and conflict state.

## Bind authority and navigation tools to the same tree

When a project has several worktrees or a long handoff history, choose one
canonical current-state document and record its precedence over historical
"Next" sections. Preserve old evidence, but label present-tense instructions
as historical/superseded so a text search cannot revive a closed stage.

Before trusting symbol navigation, LSP, an IDE project, or a delegated scout:

1. Print the tool's resolved project root, then run `git rev-parse HEAD` and
   `git status --short` in that exact root.
2. Match both path and HEAD to the canonical authority; a familiar project
   name is not proof that it targets the active worktree.
3. Confirm the configured language server covers the files under review and
   that a read-only scout is actually read-only.
4. Discard symbol results from a mismatched root or unsupported language
   server, and fall back to bounded exact-path reads/search until configuration
   is corrected. Never blend findings from two worktrees into one verdict.

For handoff-only requests, put environment, tool boundaries, unresolved risks,
and the exact resume sequence into the canonical document itself, then give the
next agent that one path. This prevents chat compaction or stale side documents
from becoming accidental authority.

## Stacked-branch check

Branches cut from each other instead of from main silently drag one
PR's diff into another. `mergeable` stays green and CI passes, so
neither signal catches it. After step 5, for every pair of candidate
branches:

- `git merge-base <branch-A> <branch-B>` — if it equals A's tip, B was
  cut from A (stacked), not from main. Each PR must satisfy
  `merge-base(main, branch) == merge-base(feat, branch)`-style
  independence: `git log --oneline main..<branch>` must show only that
  PR's own commits.
- `gh pr view <N> --json headRefOid` plus the CI run's `headSha`
  (`gh run list --json headSha,headBranch`): a local tip ahead of the
  PR's recorded head means fixes exist that CI never ran on — green is
  stale for that content, and a fix commit on the wrong branch means it
  belongs to a different PR.
- A commit whose message references another PR's number (e.g.
  `fix(#12)`) sitting on an unrelated branch is mis-homed work: move
  it to the owning branch, never merge it through the wrong PR.

## Decision point

- Resolving conflicts on an already-pushed branch rewrites shared
  history. Stop at the plan: show the Todo and acceptance criteria,
  propose an isolated worktree, and ask before rebasing, resolving, or
  force-pushing. Never force-push silently.
- Never rebaseline evidence, add waivers, or weaken a gate to get green
  while resolving the conflict. Intentional reds stay red with reasons.

See `references/triage-commands.md` for the copy-paste command set.
