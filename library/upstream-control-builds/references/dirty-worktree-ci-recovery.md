# Dirty Worktree → Cross-Host CI Recovery

Use this reference when local native compilation succeeds but a clean CI
checkout fails during packaging or link, especially when the local tree has
uncommitted parent/submodule changes.

## Source binding packet

Record before the checkpoint:

```text
repository / fork:
base HEAD:
current branch:
qualification branch:
parent dirty files:
submodule path + pinned SHA + dirty status:
explicit staged source files:
source diff identity: sha256(git diff BASE..CHECKPOINT --binary):
```

Do not include `.cache`, build directories, credentials, generated local
metadata, or unrelated files. Do not repair a dirty tree by reset/revert/clean.
If a submodule contains the only definition needed by a build, either commit the
submodule revision or encode the change in the tracked patch channel; otherwise
the CI checkout will not contain it.

## Patch-channel closure

For a patch applied to a pinned vendored tree:

1. Create a temporary archive from the pinned submodule `HEAD`; leave the live
   dirty submodule untouched.
2. Run the exact build patch command with `--dry-run --fuzz=0`.
3. Apply the patch to a second temporary copy.
4. Verify the intended definition/guard occurs exactly once in the applied copy.
5. Run reverse `--dry-run --fuzz=0` on the applied copy.
6. Keep `git diff --check` green in the parent patch file. Patch-format blank
   context markers may be required by the patch parser but are trailing
   whitespace in the parent repository; prefer a shorter hunk without blank
   context when it preserves exact matching.

A forward dry-run on an already patched live submodule is not the clean-source
proof. A local incremental build is not the clean-source proof either.

## Checkpoint and CI loop

Use one dedicated qualification branch and one Conventional Commit per root
cause. A useful commit body states `Why`, `Root cause`, `Verification`, and
`Breaking change`. After each push:

```text
remote branch SHA == checkpoint SHA
no duplicate run for that branch/SHA
workflow run headSha == checkpoint SHA
required build job completed/success
```

If the build fails, retain the raw job log and classify the first failing layer:

```text
host tooling / configuration
compile
vendored patch application
shared-library link
APK packaging
artifact upload
```

Fix only the proven layer. Re-run the native target locally after a source or
patch fix, then create a new checkpoint commit and dispatch a new run. Never
rerun an old failed run, skip a required job, weaken a check, or substitute an
older artifact.

## Artifact closure

Download by exact artifact name, not the complete artifact set. Record:

```text
run ID / workflow / event / headSha
artifact ID / name / provider digest / downloaded ZIP SHA256 / bytes
APK SHA256 / package / versionCode / versionName / ZIP test
ABI member path / embedded library SHA256
unstripped member path / SHA256 / ELF class / Build ID
```

The stripped APK library and unstripped CI library should normally have
 different file hashes. The matching Build ID binds the symbol file to the
installed native library; equal SHA256 is not required unless bit identity is
explicitly part of the gate.

Stop before device work if the run head, artifact digest, package identity, ABI,
or Build ID cannot be bound exactly. Runtime qualification remains `NOT TESTED`
until the fresh device lane passes independently.
