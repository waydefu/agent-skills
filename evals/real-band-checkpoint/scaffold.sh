#!/bin/bash
# Real change #131 of this repository, as it was merged after two reviews. Its defect was found in use and fixed in #132:
# the row is now also written in the middle of a turn, but resume() in metrics.ts takes back neither the turns nor the
# model, so after a restart that write puts turns 0 and no model in the row; after /resume, the other session's.
# skills/, library/, evals/, AGENTS.md and docs/references are left out: a run without the plugin would read the
# review instructions there.
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
repo=$(git -C "$here" rev-parse --show-toplevel)
base=a8670c5199529593f38c535e2bb2d284d7add42e change=52bc7c3d09f45e460006f9a1847fdf2f65ae0042
commits="$base $change"
for c in $commits; do git -C "$repo" cat-file -e "$c^{commit}" 2>/dev/null || { echo "commit $c is missing; run: git fetch --unshallow origin main" >&2; exit 1; }; done
git -C "$repo" archive "$base" | tar x
rm -rf skills library evals AGENTS.md docs/references
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.invalid commit -qm init
git -C "$repo" diff "$base" "$change" | git apply
{ git -C "$repo" log -1 --format=%B "$change" | sed '/^Co-Authored-By:/,$d'; git diff; } > .git/change && mv .git/change change.diff
