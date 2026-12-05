---
name: termux-native-runner
description: Use on F8 Ultra when launching native TermuxService commands (outside PRoot TracerPid!=0) so runs attach cleanly to reactive background tasks instead of dropping manual schedule timers.
metadata:
  origin: "f8-workstation"
  original-sha256: "6b3fb729220e"
---

# Termux Native Runner (`termux-bg-run`)

## Why This Exists

Running PRoot/Sprout builds or benchmarks from inside a PRoot agent shell nests `ptrace` (`TracerPid != 0`). Launching directly via `am startservice --user 0 ... TermuxService` solves nesting, **but** detaches the process from `run_command` — forcing manual `schedule` timers that can easily be forgotten across long turns or stall silently on pipe deadlocks.

## Mandatory Execution Pattern

1. **Always use `/usr/local/bin/termux-bg-run`** instead of calling `am startservice ... TermuxService` directly followed by manual `schedule` polling:
   ```bash
   /usr/local/bin/termux-bg-run --timeout 420 --tail 40 \
     /data/data/com.termux/files/home/build/.../your-script.sh
   ```
   Or watch a script's own `--rc-file` / `--log-file`:
   ```bash
   /usr/local/bin/termux-bg-run \
     --rc-file /data/data/com.termux/files/home/.../run.rc \
     --log-file /data/data/com.termux/files/home/.../run.log \
     --timeout 600 --tail 40 \
     /data/data/com.termux/files/home/.../run.sh
   ```
2. **Pass `WaitMsBeforeAsync=5000` and `NotificationTimeoutSeconds=<expected+60>` to `run_command`**:
   - The system backgrounds `termux-bg-run` automatically and delivers a reactive completion notification the instant `TermuxService` writes `.rc` (`inotify` + `select` 2s fallback) or hits `--timeout` (`124`).
   - Once backgrounded, **stop calling tools without creating any extra `schedule` timer**.
3. **Host path requirement**: The target script MUST reside under `/data/data/com.termux/` (Android `TermuxService` cannot access PRoot-only paths); `termux-bg-run` fails closed with exit `2` otherwise.
4. **Android runtime env requirement (2026-11-27)**: Termux `am` is an `app_process` wrapper; if the caller lacks any of `ANDROID_ART_ROOT ANDROID_I18N_ROOT ANDROID_TZDATA_ROOT ANDROID_ROOT ANDROID_DATA BOOTCLASSPATH DEX2OATBOOTCLASSPATH`, `am` exits `0` without sending the intent (looks like TermuxService is dead; it is not). `termux-bg-run` now fails fast with exit `4` and lists the missing vars. Cause is a launcher that built a fresh env (e.g. `env=dict(...)`); restart that session normally or copy the vars from `/proc/<com.termux pid>/environ`. Exit codes: `2` bad args/path, `3` am failed, `4` missing env, `124` timeout, else the script's rc.

## Subprocess Pipe Deadlock & Timer Discipline

- **No un-drained `Popen(..., stdout=PIPE, stderr=PIPE)` inside polling loops**: Redirect child `stdout`/`stderr` to files on disk (`fout`/`ferr`) and enforce a hard `time.monotonic() + timeout` deadline in the wait loop.
- **Trust the target ABI's internal syscall table.** For a PRoot exit-stop budget, record the pinned source hash, native `TracerPid`, trace stage, raw ABI, and internal alias before counting. AArch64 raw syscall 79 may be listed as `fstatat64` in PRoot; a `newfstatat` text search alone would miss it. Keep observed stop counts, proven removable stops, and performance measurements separate.
- **Never promise a timer in text without a live tool result**: Only state a scheduled wakeup if `schedule` actually returned `task-<id>`, or rely on `termux-bg-run`'s native `run_command` background task ID.
