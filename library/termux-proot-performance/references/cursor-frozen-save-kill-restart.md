# Frozen Electron: Save-Kill-Restart (Cursor case, 2026-09-09)

For a frozen Electron app on Termux + PRoot + X11 where hover still changes the
cursor shape but clicks do nothing. Hover is cheap (motion path); clicks need the
full JS/renderer loop, so hover-alive + click-dead means the loop is jammed, not
that input delivery is broken.

## Triage ladder (all read-only, one command at a time)

1. D-state sweep: `ps -eLo pid,lwp,stat,wchan:30,comm | grep -iE 'cursor|hermes' | awk '$3 ~ /D/'` — zero hits rules out disk/swap-wait hangs.
2. Swap-stall check: `majflt` field ($12 of `/proc/<main>/stat`) sampled 5s apart.
   Zero growth rules out page-in stalls that D-state sampling can miss.
3. Attribute the burn with FULL cmdlines, not the process name: `ps -eo %cpu,args
   --sort=-%cpu`. In this case: `--type=gpu-process ... --use-gl=disabled` at ~25%,
   `--type=zygote` at ~24% (a fork factory should never burn CPU — suspect
   crash/refork churn or a mislabeled worker), and a `--type=utility` Node service
   at ~28%. Sum the family before blaming one member.
4. Corroborating evidence for GPU-init grinding: `DawnWebGPUCache` /
   `DawnGraphiteCache` dirs inside the user-data-dir, main log with zero GPU lines
   plus no `chrome_debug.log` (GPU debug logging simply off — absence proves nothing).
   Crashpad empty with `--crashpad-handler-pid=0` means no crash dumps by design,
   so "no dumps" does NOT rule out a crash loop; use utime-delta sampling
   (`/proc/<pid>/stat` field 14, 3s apart) to prove live userspace spin instead.

## Save-kill-restart recipe (needs explicit user approval to kill)

1. Check the safety net first: `files.autoSave` in `<user-data-dir>/User/settings.json`
   (absent = off) and `find <user-data-dir>/Backups -type f` (empty = no hot-exit
   backups). If both are off/empty, warn the user that unsaved keystrokes may be lost.
2. Best-effort synthetic save-all to the frozen window (harmless chord the user
   would press anyway):
   `xdotool windowactivate --sync <winid> key --clearmodifiers ctrl+k s sleep 1 key --clearmodifiers ctrl+s`
3. Graceful stop: `kill -TERM <main-pid>`, wait ~8s. A jammed main may ignore it.
4. Precise SIGKILL by exe symlink (immune to pgrep/pkill self-match, unlike `-f` patterns
   whose text sits in your own shell cmdline):
   `for d in /proc/[0-9]*; do [ "$(readlink $d/exe 2>/dev/null)" = "/usr/share/cursor/cursor" ] && kill -KILL "${d#/proc/}"; done`
   then re-loop to confirm zero leftovers. Leave unrelated workers (e.g. cursor-agent) alone.
5. Restart via `terminal(background=true)` WITHOUT nohup/disown/setsid — the harness
   rejects shell-level background wrappers in foreground commands. GUI daemons run silent.
6. Verify the fix at child level, not parent level: new main cmdline carries the intended
   flags AND the live `--type=gpu-process` cmdline plus its `%cpu` (here 25% -> 2.8%).
   Window id back via `xdotool search`. Parent flags alone prove nothing (silent-fallback tier).

## Session state (2026-09-09, PRoot-Ubuntu :1.0)

- Daily launcher is user-level `/root/.local/bin/cursor-gpu` (via
  `~/.local/share/applications/cursor.desktop`, system file untouched).
- It previously forced direct-env Turnip/Zink (`MESA_LOADER_DRIVER_OVERRIDE=zink`,
  `VK_ICD_FILENAMES=.../freedreno_icd.json`, `--ignore-gpu-blocklist --use-gl=desktop`)
  (the same env the pre-2026-09-25 `f8-gpu` set), and that combo produced the gpu-process spin
  above. `/dev/dri` is permission-denied under PRoot, but `/dev/kgsl-3d0` opens fine.
- User chose 認命法: env lines commented out, flags replaced with `--disable-gpu`.
  Backup: `/root/.local/bin/cursor-gpu.bak.20260909`. Takes effect on next launch only.
- That env pointed Ubuntu programs at Ubuntu's own Mesa, which has no KGSL backend (0 Vulkan
  devices), so it never reached the Adreno. The GPU is reachable through `/opt/mesa-kgsl`
  plus `libnopci.so` (`references/gpu-for-ubuntu-programs.md`), but Electron gains nothing from
  it (ELECTRON_GPU_NO_BENEFIT), so `--disable-gpu` stays the daily choice.
