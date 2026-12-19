#!/bin/sh
# Commits the Hermes package (offline routing and skill references, no Claude Code band) onto the hermes branch.
# Hermes's install scanner rates the full repository dangerous: library/ and evals/ hold
# curl-with-token and config-copy examples. Commits are appended, never force-pushed,
# so every SHA a user pinned with `--ref` stays fetchable.
set -eu
case "$#:${1-}" in
  0:) mode=publish ;;
  1:--tree-only) mode=local ;;
  *) echo "unexpected argument" >&2; exit 2 ;;
esac
# Explicit allowlist. Share this tree builder with isolated package tests.
set -- plugin.yaml __init__.py hooks/bootstrap.txt skills LICENSE \
  router/cli.mjs router/route.mjs router/phases.mjs router/model-plan.mjs \
  router/tool-plan.mjs router/worker-cli.mjs router/worker.mjs router/task-graph.mjs \
  router/registry.json router/upstream-map.json \
  docs/dynamic-routing.md docs/context-efficiency.md docs/model-orchestration.md docs/tooling-setup.md \
  docs/references/architecture.md docs/references/deep-review.md \
  docs/references/pr-handoff.md docs/references/property-testing.md \
  research/domain-skills.md research/repository-governance.md \
  research/peer-integrations.md research/serena-rtk-evidence.md
src=$(git rev-parse HEAD)
tmp=$(mktemp -d)
trap 'rm -f "$tmp/index" "$tmp/index.lock" "$tmp/entries"; rmdir "$tmp"' EXIT
export GIT_INDEX_FILE="$tmp/index"
git read-tree --empty
for path do
  git cat-file -e "$src:$path" || exit 1
done
git ls-tree -r "$src" -- "$@" > "$tmp/entries"
git update-index --index-info < "$tmp/entries"
tree=$(git write-tree)
unset GIT_INDEX_FILE
if [ "$mode" = local ]; then
  echo "$tree"
  exit 0
fi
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
  -m "Built from waydefu/agent-skills@$src: $*.")
git push origin "$commit:refs/heads/hermes"
echo "hermes: $commit"
