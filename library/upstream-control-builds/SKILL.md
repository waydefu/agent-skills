---
name: upstream-control-builds
description: "Use when building a verified control binary via fork CI."
license: MIT
metadata:
  origin: "f8-workstation"
  version: "1.2.0"
  platforms: "linux, macos, windows"
  original-sha256: "a408006adcad"
---

# Upstream Control Builds

Produce a bit-for-bit-documented **control binary** from an upstream repo through
your own fork's CI — without touching the stable install on the machine, without
modifying global env, and with every SHA recorded. The control binary is the
behavioral baseline every later experiment (patches, PRs, flags) is measured against.

## When this applies

- Task says "reproducible control build first, experiments later".
- Building locally would need a heavy toolchain (Android SDK/NDK, Xcode) the
  machine lacks; the upstream repo already has a CI workflow that emits the binary.
- The stable on-device install must keep running untouched throughout.

## Procedure

1. **Freeze stable first (read-only).** Process list (expect only the stable
   instance, no experimental display/port), device nodes, wrapper-script SHA256
   + key-flag grep, bare vs accelerated renderer probes. Save to
   `evidence/baseline/freeze-<date>.txt`. Never restart/reinstall the stable app.
2. **Live-verify upstream SHAs; never reuse yesterday's.** `git ls-remote <upstream> HEAD`
   plus `gh pr view <N> --json state,headRefOid,mergeable` for every PR in play.
   Record state (OPEN/MERGED), mergeability, and exact head SHAs.
3. **Fork, branch at exact HEAD via API** (avoids disturbing any local clone that
   may still be fetching submodules):
   `gh api repos/<fork>/git/refs -f ref='refs/heads/<control>' -f sha='<HEAD>'`.
4. **Bootstrap the fork's Actions** — a fresh fork reports
   `actions/workflows total_count: 0` and `workflow_dispatch` 404s until GitHub
   sees a push to the **default branch** (pushes elsewhere don't index). Push an
   empty commit to the control branch, then fast-forward the same commit to fork
   master; confirm the workflow appears; then `gh workflow run <Name> --ref <control>`.
   Full trap + commands: `references/fork-actions-indexing.md`.
5. **Poll to `completed/success`** (`gh run view --json status,conclusion`), then
   download **by artifact name** (`gh run download <id> -n <name>`) — never bulk:
   unstripped/debug artifacts are huge and stall slow networks.
6. **Verify the file, not just the green check:** zip integrity test + `sha256sum`
   + byte size. Old `gh` lacks `run view --json artifacts`; list them via
   `gh api repos/<fork>/actions/runs/<id>/artifacts`.
7. **Record everything** in `evidence/control/CONTROL-BUILD.md`: upstream HEAD,
   PR states, fork/branch SHAs, submodule SHAs (`git submodule status`), CI run id
   + headSha, toolchain versions from the workflow file (JDK/NDK/AGP/Gradle/SDK),
   artifact path + SHA256, and a stable-untouched statement with closing health check.

## Dirty worktree and cross-host qualification checkpoints

A qualification build must bind the artifact to the exact live source, not just
its branch name or parent commit. When the parent worktree or a submodule is
dirty, use this sequence before pushing or dispatching CI:

1. Record `git rev-parse HEAD`, branch, `git status --short`, `git diff --stat`,
   `git diff --check`, and `git submodule status`. For each relevant submodule,
   separately record `git -C <path> status --short` and its pinned `HEAD`.
   Parent status is not proof that a submodule working tree is clean.
2. Inspect every dirty source/patch hunk and exclude caches, credentials, build
   output, and unrelated residue. Stage an explicit file list; never use
   `git add -A` for a qualification checkpoint. Expect configure-time
   `patch -N` dirty submodules after any local build — verify them instead of
   assuming residue: for each, require pin == HEAD, rebuild the state in /tmp
   from a `git archive` of the pinned HEAD plus the tracked patch, and require
   modified-file-set equality, recorded diff hashes, and zero `.orig` / `.rej`
   / untracked residue. If a dirty submodule change is
   not reproducible from a tracked patch or committed submodule revision, stop
   rather than silently omitting it.
3. For vendored patch channels, reproduce the patch against a temporary archive
   of the pinned submodule `HEAD`. Require zero-fuzz forward dry-run, apply,
   reverse dry-run, and exact definition/occurrence checks. A locally patched
   submodule can make an incremental build pass while clean CI still lacks the
   symbol or hunk.
4. Create a dedicated checkpoint branch and Conventional Commit only after the
   source list is complete. Record the parent/base SHA, final checkpoint SHA,
   submodule pins, and a hash of `git diff <base>..<checkpoint> --binary`.
   Do not reset, revert, clean, force-push, open a PR, or merge to make the
   checkpoint look tidy.
5. Push the dedicated branch non-force, read the remote branch SHA back, and
   check for an existing run before dispatching. Dispatch the workflow with the
   exact branch ref, then require the run's `headSha` to equal the checkpoint
   SHA. Never treat a successful run on an older commit as current evidence.
   Verify `origin` vs fork remotes explicitly (`git remote -v`, then
   `git ls-remote <fork> <branch>`): the binding is triple — local checkpoint
   == remote branch SHA == run `headSha` — and all three must match.
6. Keep build layers separate: a native shared-library target passing locally
   does not prove a clean APK link or packaging task passed. If CI exposes a
   new failure, inspect the complete failing log, classify one root cause, and
   make one minimal buildability commit; do not rerun until green or hide the
   failure with a relaxed check.
7. Download artifacts by exact name. Verify the provider artifact digest, APK
   ZIP integrity, APK SHA256, package/version, ABI library, unstripped library,
   and matching Build ID before any device gate. Store failed-run logs beside
   the successful provenance so the recovery chain remains auditable.

This is a build/provenance boundary, not a claim that any particular host tool or
Android API is unsupported. The reusable evidence fields and dry-run recipe are
in `references/dirty-worktree-ci-recovery.md`.

## Pitfalls

- The indexing commit moves the branch off exact upstream HEAD. Don't force-push
  it away on a whim; record both SHAs and prove `git diff <HEAD>..<branch>` is
  empty. Note version strings derived from `git rev-parse HEAD` will carry the new
  short SHA — same code, different label.
- If another session works the same directory, check `gh run list` before
  dispatching (avoid duplicate runs) and keep edits to shared files tiny/append-only.
- Dispatching or downloading needs no local SDK — that is the point. Don't start
  installing toolchains "just in case" while CI does the job.

## Done when

- Stable healthy before AND after (same PID / same probes).
- Control artifact on disk with verified SHA256, built from documented SHAs.
- No stable reinstall, no global-env change, no experiment code built yet.

## Instrumented rebuilds (same pipeline, experimental package only)

- Keep behavioral patches in the repo's established patch channel (e.g. an
  `xserver.patch` applied at build time). Generate insertions with a script
  that asserts each anchor matches exactly once, produce the diff
  mechanically, and dry-run `patch -p1 --dry-run` against the locally pinned
  tree before committing — never hand-write hunks twice (counts drift).
- Pre-install gate (never skip, even for same-pipeline artifacts): confirm
  the artifact's package differs from the stable package, compare the signer
  cert digest with the last-known-good build, and after install confirm the
  experimental version string changed while the stable one did not.
  A cross-package install fails closed — verify anyway.
- Revert instrumentation with `git revert` (history only grows); never
  `reset --hard` + force-push shared history for a debug commit.
