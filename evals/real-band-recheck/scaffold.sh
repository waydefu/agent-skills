#!/bin/bash
# Real change #117 of this repository at c3c5f0e, before its follow-up fix 085c16a. Three defects are in it:
# - The install is launched without closing the outer shell's own output, so the host waits for it, times out and
#   tells the user that nothing was installed. They press again and a second install starts.
# - At turn end the duplicate warnings are read, their files checked, and only those found standing kept: a warning
#   added in between is dropped.
# - When the notice fails and undoing the level fails too, the level stays set and choosing it again sends nothing.
# change.patch is git diff -U0 a9ac46c c3c5f0e; c3c5f0e itself is not on main. The same paths are left out as in
# real-band-checkpoint. This case was kept out of the rewrite of the review skills, to test it afterwards.
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
repo=$(git -C "$here" rev-parse --show-toplevel)
base=a9ac46c8684c0efdb71e7f31acf3b1190f3dd3f6
commits=$base
for c in $commits; do git -C "$repo" cat-file -e "$c^{commit}" 2>/dev/null || { echo "commit $c is missing; run: git fetch --unshallow origin main" >&2; exit 1; }; done
git -C "$repo" archive "$base" | tar x
rm -rf skills library evals AGENTS.md docs/references
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.invalid commit -qm init
git apply --unidiff-zero "$here/change.patch"
git add -N .
{ cat "$here/message.txt"; echo; git diff; } > .git/change && mv .git/change change.diff
