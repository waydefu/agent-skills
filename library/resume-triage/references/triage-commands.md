# Triage command set (copy-paste)

Run in the repo root. All read-only until the decision point.

```bash
# 1. Where am I?
git status -sb; git branch --show-current

# 2. Has main moved?
git fetch origin --prune
git log --oneline origin/main -5

# 3. Real open queue
gh pr list --state open

# 4. Per-candidate PR state (repeat per N)
gh pr checks <N>
gh pr view <N> --json title,mergeable,mergeStateStatus,updatedAt

# 5a. Is this tip already in main?
git merge-base --is-ancestor <tip-sha> main && echo IN_MAIN || echo NOT_IN_MAIN

# 5b. Same file state across refs? (proves a merge landed via another PR)
git show origin/main:<path> | sha256sum
git show origin/<branch>:<path> | sha256sum

# 5c. What is genuinely unmerged on the branch?
git log --oneline origin/main..<branch>
git diff --stat origin/main...<branch> | tail -n 20

# 5d. Stacked branches? (was this branch cut from another feature branch?)
# Always range against origin/main: bare `main` is the stale local checkout
# and fabricates phantom unique commits (a fully-merged branch can show
# dozens of commits vs `main` but only sync merges vs `origin/main`).
git merge-base <branch-A> <branch-B> | xargs git log --oneline -1
git log --oneline origin/main..<branch-A>
git log --oneline origin/main..<branch-B>
# If merge-base(A,B) == tip of A, B contains all of A's commits:
# the second PR's diff drags the first PR inside it. Fix by
# re-cutting from main, not by merging through.

# 5e. Does the PR head match the local tip (or did CI run on a stale SHA)?
gh pr view <N> --json headRefOid
git rev-parse <branch>
gh run list --json headSha,headBranch --limit 5
```

Interpretation:

- Current branch tip is an ancestor of main (or file states match) →
  stale checkout, do not continue work there.
- Open PR with `CONFLICTING` / `DIRTY` → needs rebase onto current
  main; `gh pr checks` showing nothing is expected, not green.
- Stop before any history rewrite on a pushed branch; ask first.
