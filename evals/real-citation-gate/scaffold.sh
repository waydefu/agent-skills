#!/bin/bash
# The citation checker of this repository before #112 (reported in #109). It counts words by spaces, so Chinese prose has
# no sentences: `verify --min-coverage 1` passes a report without a single source, and `quote` rejects a full Chinese
# sentence as too short. A draft with no countable sentence passes any threshold.
# Of library/ only this skill is kept; the other paths left out are the same as in real-band-checkpoint.
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
repo=$(git -C "$here" rev-parse --show-toplevel)
base=674c2a1a21b8de37902a275e5812f0bd26dc1015
commits=$base
for c in $commits; do git -C "$repo" cat-file -e "$c^{commit}" 2>/dev/null || { echo "commit $c is missing; run: git fetch --unshallow origin main" >&2; exit 1; }; done
git -C "$repo" archive "$base" | tar x
mv library/grounded-citations .keep && rm -rf skills library evals AGENTS.md docs/references
mkdir library && mv .keep library/grounded-citations
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.invalid commit -qm init
