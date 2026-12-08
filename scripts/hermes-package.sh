#!/bin/sh
# Commits the Hermes package (only the files __init__.py reads; not the Claude Code band) onto the hermes branch.
# Hermes's install scanner rates the full repository dangerous: library/ and evals/ hold
# curl-with-token and config-copy examples. Commits are appended, never force-pushed,
# so every SHA a user pinned with `--ref` stays fetchable.
set -eu
paths="plugin.yaml __init__.py hooks/bootstrap.txt skills LICENSE"
src=$(git rev-parse HEAD)
GIT_INDEX_FILE=$(mktemp -u)
export GIT_INDEX_FILE
git read-tree --empty
git ls-tree -r "$src" -- $paths | git update-index --index-info
tree=$(git write-tree)
rm -f "$GIT_INDEX_FILE"
unset GIT_INDEX_FILE
parent=$(git ls-remote origin refs/heads/hermes | cut -f1)
if [ -n "$parent" ]; then
  git fetch -q --depth=1 origin "$parent"
  if [ "$(git rev-parse "$parent^{tree}")" = "$tree" ]; then
    echo "hermes is current: $parent"
    exit 0
  fi
fi
commit=$(git commit-tree "$tree" ${parent:+-p "$parent"} \
  -m "Hermes package from $(git rev-parse --short "$src")" \
  -m "Built from waydefu/agent-skills@$src: $paths.")
git push origin "$commit:refs/heads/hermes"
echo "hermes: $commit"
