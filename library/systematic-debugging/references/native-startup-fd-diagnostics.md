# Native startup traps and file-descriptor semantics

Use when an Electron/native desktop app exits before opening a window, especially under a custom Linux compatibility runtime. Follow the diagnostic sequence, then the narrowly scoped fallback and authorized rollout procedure only when the matching host contract has been proved; this is not a universal patch for every PRoot or Electron version.

## 1. Establish the actual launch and runtime

Read workstation maintenance notes and the app's local update procedure first. Compare the desktop entry, package transaction history, app runtime version, and `/proc/<pid>/exe` / `TracerPid` with the documented working setup. Use an isolated app data directory to test configuration dependence without touching login data. Do not dump process environments, real app databases, or credentials.

Reproduce through the desktop entry when possible (`gio launch <entry.desktop>`). Matching command-line arguments alone does not prove matching wrappers, inherited environment, or tracer routing. Keep a tight launch command, exit code, and log.

## 2. Locate the failure without a symbol bundle

First test that GDB works in the current environment:

```sh
gdb --batch -nx \
  -ex 'set debuginfod enabled off' \
  -ex 'set disable-randomization off' \
  -ex run --args /bin/true
```

Then run the isolated app with the same GDB settings and add `x/12i $pc-24`, `bt 12`, and `info proc mappings` after `run`. Turning off debuginfod prevents an unexpected symbol download; retaining ASLR avoids a separate personality restriction.

If a trap has no useful symbols:

1. Confirm the stopped signal and instruction. An ARM64 `brk` proves a deliberate breakpoint, not why it was reached.
2. Read the instructions leading into that branch and inspect only the relevant scalar arguments/result.
3. Identify embedded source-path strings and native calls with `x/s` and disassembly. Translate runtime addresses using the actual mappings; never reuse an address from a different build.
4. If ARM64 pointer authentication breaks unwinding, walk the frame-pointer chain read-only. Use the target's actual address/PAC layout to normalize return addresses for lookup; do not hardcode a universal bit mask or interpret unrelated stack data as callers.
5. Break before the failed check and continue afterward to prove that the mismatch reaches the observed trap. Do not modify registers or patch out the check.

## 3. Test shared-memory access independently

When the failing check compares `fcntl(fd, F_GETFL) & O_ACCMODE` with `O_RDONLY`, reproduce using only synthetic files:

- Create a named temporary file in the approved scratch directory with `O_RDWR`; reopen its pathname with `O_RDONLY | O_CLOEXEC`.
- Reopen that same original descriptor through `/proc/self/fd/N` with the identical requested flags.
- Create a fresh `os.memfd_create` descriptor and reopen it through `/proc/self/fd/N` the same way.
- For each reopened descriptor record the actual access mode and attempt a short synthetic write. Correct readonly behavior is access mode `O_RDONLY` and write rejected with `errno.EBADF`; inspect close-on-exec separately using `F_GETFD & FD_CLOEXEC`.
- Close every created descriptor and remove only the test's own files.

A passing named-path control plus a writable purported-readonly proc-fd handle isolates reopen semantics, not general file permissions. `dup` preserves the original open-file description/access mode; substituting it for `open(..., O_RDONLY)` does not create a readonly handle. Trace compatibility-layer `openat` rewrites before blaming D-Bus, udev, graphics, or account state.

Chromium implementation reference: https://raw.githubusercontent.com/chromium/chromium/main/base/memory/platform_shared_memory_region_posix.cc . Match the installed implementation with runtime evidence; a moving upstream branch alone does not establish what a shipped binary contains.

## 4. Separate host restrictions from runtime rewrites

Run the same synthetic operation at three boundaries before assigning causality:

| Execution boundary | What it establishes |
|---|---|
| Native host, without the compatibility tracer | Whether the host permits the requested reopen at all |
| Deployed runtime | Whether the existing translation changes the access mode or flags |
| Isolated candidate started directly by the host | Whether the repair preserves the contract without interference from an outer tracer |

Verify the test process's actual tracer chain. A candidate launched inside the deployed PRoot can remain subject to both layers; passing regular-file cases does not establish that anonymous-memory handles work. If host-only `open` returns EACCES but the deployed runtime returns a writable descriptor, record two findings: the host rejects the reopen, and the translation supplies an invalid substitute. Removing that substitute alone is not a completed repair, and EACCES alone does not identify SELinux versus another access-control mechanism.

Keep pathname, proc-fd, anonymous-memory, O_PATH, and stdio controls separate. Use the same stdout transport for baseline and candidate: an ADB pipe or socket may reject reopening natively, while a terminal behaves differently. Compare both sides before declaring that a changed stdout result is solely a candidate regression. For successful readonly handles, also verify `FD_CLOEXEC` and closure across fork/exec; a correct `F_GETFL` value alone is insufficient.

For an Android host test, read the local ADB connection procedure before starting a server. Use its native client, designated isolated server lane, and existing authenticated HOME without inspecting key files. Require a fresh connect endpoint and confirm device identity before `shell run-as <package>`. Do not start the default server, scan ports, guess an old endpoint, or change Android permissions when the local procedure forbids it. A successful connection is only the transport prerequisite, not proof that the candidate test passed.

## 5. Choose and prove a bounded repair

Inspect the active tracer's matching source and governance, preserve existing patches, and build/test in an isolated copy or worktree. Preserve actual access enforcement, close-on-exec, existing stdio compatibility, and O_PATH reopen behavior. Do not fake `F_GETFL`, skip the trap, or relax app checks.

When native Android rejects readonly memfd reopen, but Chromium explicitly provides a named-file shared-memory fallback:

1. Verify that the installed code really calls this creation path and supports the fallback; source from a moving upstream branch alone is insufficient.
2. Prefer that existing upstream implementation over inventing a memory backend. A proven bounded compatibility route is to return `ENOSYS` for the exact Chromium `memfd_create` name `shared-memory-region`, on Android/Bionic only, so Chromium selects its own named-file implementation. Do not reject every memfd or pretend that an invalid readonly reopen succeeded.
3. Size any syscall-name buffer for the complete string plus its NUL terminator, and verify the actual string-reading helper's truncation behavior; an exact-name rule silently fails if the name was truncated before comparison.
4. Preserve real `openat` for ordinary proc-fd reopens. If native stdio cannot be reopened over the test transport, keep only the required conventional standard-descriptor compatibility route and implement `O_CLOEXEC` with `F_DUPFD_CLOEXEC` rather than plain `dup`. Expose the true source access mode; record unusual redirected-stdio modes as untested unless separately verified.
5. Reproduce the original failure, then require the candidate to preserve native denial for unrelated raw memfd while its named-file fallback supplies actual readonly enforcement and close-on-exec. This is a distinct supported-path test, not a skipped memfd failure or permission-check bypass. Also run named-path, proc-fd, O_PATH, stdio, and fork/exec controls under the same host transport.
6. Open the real app in a clean profile on a private display. For Xvfb, explicitly set the guest PATH, use a private temporary-directory bind and an unused display, and disable TCP listening. Where PRoot cannot create the X lock, `-nolock` is appropriate only with that collision-isolated display; never remove the daily display's locks. Verify an app-owned visible window, continued process liveness, and the candidate's actual `TracerPid`/executable, not merely any window on the display. Clean up only the test's own processes.

An isolated repair still needs this app-window verification; installing a replacement tracer is a separate approval boundary. Do not publish an unverified fallback or partial candidate as a working fix.

## 6. Finish an explicitly approved rollout

1. Revalidate the current host endpoint, device identity, installed binary hash, and exact tested candidate hash. Keep each real-device command bounded and check its result before the next one. Use the designated isolated ADB server; if its listener is absent, start only that lane and read back its status before connecting.
2. Rerun the candidate regression immediately before installation. Save the original binary, candidate, patch, and provenance in a durable release directory, not only in an auto-pruned scratch tree. Verify the original backup's hash before changing the installed path.
3. Stage the candidate beside the target with the required executable mode, verify its hash, then use a same-filesystem atomic rename such as `mv -T "$staged" "$target"`. Never copy directly over an executable inode that a running tracer may still map. Verify the installed hash and rerun the regression through the installed path.
4. Do not restart unrelated desktop processes. Existing tracers keep their mapped old inode; a new file at the pathname does not update them. Start the requested app through a newly launched, verified installed tracer, retaining the local launch recipe and existing user data without inspecting credentials. Use explicit nonsecret display/session settings rather than copying environment dumps. If the normal launcher should auto-shard, follow its documented route and verify the resulting chain instead of assuming that replacing the file updated a running parent tracer.
5. Confirm the normal app's visible window belongs to its actual PID. Cross-check the app/tracer relationship using native host process inspection when needed, and hash `/proc/<tracer-pid>/exe` as well as the installed file; both must match the tested release. Do not equate an isolated blank-profile window with successful normal launch or successful account/Code/MCP operations.
6. Record the persistent backup and rollback method, installed/running hashes, commands and exit codes, what was not exercised, and whether other old tracers remain alive. If only a binary was released, preserve the matching source patch and explicitly warn that rebuilding the unchanged source would restore the bug; reconcile source provenance before the next build.
7. Update the current summary in the project and desktop reports, maintenance/pitfall records, and evidence manifest to reflect the applied release. Preserve isolated and failed attempts as historical evidence, not competing current-state claims. Package only selected synthetic tests, patch/build provenance, hashes, and safe results; exclude credentials, real profiles, production app logs that might contain secrets, and worker transcripts. Verify archive integrity and per-entry hashes before delivery, then verify any authorized cloud upload separately by reading back the exact remote object.
