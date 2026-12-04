# Cursor startup-lag case — 2026-09-06 (Xiaomi POCO, Termux PRoot)

## Resource baseline

- 8 cores (aarch64), RAM 14G (~10G used, ~4.6G available), swap 15G (~4.6–5.3G used and climbing), disk 477G at 89%% full.
- Three Electron apps at once (Cursor, Hermes, ChatGPT) plus a Firebase MCP node process. ChatGPT renderer held ~33%% CPU and ~600M RSS continuously. Capacity rule set: max two Electrons.

## Log signatures (newest `/root/.cursor-data/logs/<ts>/` first)

- `window1_wb*/renderer.log`: `WorktreeManager initialization timed out` ×4 within ~15s, `Rediscovery starting before initialization completed`, `Timed out waiting for git context provider` — project scan stall, not GPU.
- Sandbox: `sandboxPreflight` fails Landlock V3 + Bubblewrap under PRoot every launch; costs seconds, not fixable config (`sandboxed=false` fallback is the steady state).
- `mcpprocess.log`: firebase MCP connects ~30s after start, then reloads once on `config_changed`; gmail/calendar/drive/slack/notion plugin logs load in the same window.
- `main.log` red herrings: `Unable to retrieve mac address` + `EFAULT ... write` on startup are PRoot syscall-emulation noise, present on healthy launches too.

## Project weight

- `clinic` 596M: `node_modules` 500M, `.git` 54M. Opened at repo root with no `files.watcherExclude`/`search.exclude` (user settings had one line). Fix direction: open subdir (e.g. `apps/api`) + watcher excludes; never delete `node_modules`/`.git`.

## Smooth-then-lag pattern

- A relaunch with GPU flags was smooth, lived ~1 min, exited clean (extension hosts code 0, zero GPU errors). Verdict: post-startup workload (indexing/git/MCP) + standing hogs, not renderer regression. Check newest log dir lifespan + GPU errors before blaming GPU. (Those flags never reached the Adreno: see `references/gpu-for-ubuntu-programs.md`.)

## Memory-extension advisory (recurring question)

- `free` already shows 15G swap with ~5G in active use; `/proc/swaps` and swappiness are unreadable under PRoot (host-level, not tunable here).
- Phone-side RAM extension (UFS-backed, e.g. +16GB) prevents OOM kills but does not fix lag: the stall is active paging of a too-large working set, and more slow swap only stretches the storm. It also costs disk (57G free here).
- Stock answer: extension OK for stability, never as a speed fix; speed comes from the capacity rule (max two Electrons) plus a smaller opened folder.