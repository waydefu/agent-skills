#!/bin/bash
# Real change #134 of this repository as it stood at 78d444d. A reviewer blocked it, a second review blocked the next
# version, and both defects are in this one:
# - The commit is installed but the pin is elsewhere, and `marketplace add` fails: restore_pin sees the right version
#   installed and keeps the new pin, while the marketplace is still at the old commit.
# - The old entry had no ref: the entry is put back, but the marketplace is not added again and stays at the new commit.
# Claude Code does not load a plugin whose marketplace differs from its pin. change.patch is git diff -U0 cbefea7 78d444d;
# 78d444d itself is not on main. The same paths are left out as in real-band-checkpoint.
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
repo=$(git -C "$here" rev-parse --show-toplevel)
base=cbefea74eeca061e61281847a9beafe9aea9f14e
commits=$base
for c in $commits; do git -C "$repo" cat-file -e "$c^{commit}" 2>/dev/null || { echo "commit $c is missing; run: git fetch --unshallow origin main" >&2; exit 1; }; done
git -C "$repo" archive "$base" | tar x
rm -rf skills library evals AGENTS.md docs/references
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.invalid commit -qm init
git apply --unidiff-zero "$here/change.patch"
git add -N .
{ cat "$here/message.txt"; echo; git diff; } > .git/change && mv .git/change change.diff
