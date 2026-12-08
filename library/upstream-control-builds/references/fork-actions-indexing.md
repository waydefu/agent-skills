# Fresh-Fork Actions Indexing Trap

## Symptom (verified 2026-09, termux/termux-x11 fork)

Right after `gh repo fork owner/repo --clone=false`:

- `gh api repos/<fork>/actions/workflows --jq '.total_count'` → `0`, although
  `.github/workflows/*.yml` exist in the tree and Actions permissions read
  `{"enabled":true,"allowed_actions":"all"}`.
- `gh workflow run <Name> --ref <branch>` → `could not find any workflows named <Name>`.
- Direct dispatch `POST .../actions/workflows/<file>/dispatches` → `404 Not Found`.

Not an auth problem. GitHub indexes a fork's workflows on push to the **default
branch**; pushes to other branches do not index them.

## Fix sequence

```bash
UP=termux/termux-x11; FORK=<you>/$REPO; HEAD_SHA=<upstream HEAD>; BR=<control-branch>

gh repo fork $UP --clone=false

# Branch at exact HEAD via API (safe while a local clone still fetches submodules):
gh api repos/$FORK/git/refs -f ref="refs/heads/$BR" -f sha="$HEAD_SHA"

# Empty commit -> branch, then fast-forward SAME commit to fork master.
# The master push forces indexing (and matches `on: push: branches: [master]`):
git branch $BR && git commit --allow-empty -m "chore: trigger workflow indexing on fork (no code change)"
git push fork $BR && git push fork $BR:master

gh api repos/$FORK/actions/workflows --jq '.workflows[] | .name'  # workflow appears
gh workflow run <Name> --repo $FORK --ref $BR
ID=$(gh run list --repo $FORK --limit 1 --json databaseId --jq '.[0].databaseId')
for i in $(seq 1 30); do
  gh run view $ID --repo $FORK --json status,conclusion --jq '"\(.status)/\(.conclusion)"'
  sleep 60
done
```

## Download / verify notes

- List artifacts: `gh api repos/$FORK/actions/runs/$ID/artifacts
  --jq '.artifacts[] | "\(.name) \(.size_in_bytes)"'`.
- Selective download: `gh run download $ID --repo $FORK -n <artifact-name>`.
- Verify: zip integrity (`zipfile.testzip() is None`) + `sha256sum` + byte size
  before reporting success.
