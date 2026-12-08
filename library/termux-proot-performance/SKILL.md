---
name: termux-proot-performance
description: "Use when Termux desktop apps lag."
license: MIT
metadata:
  origin: "f8-workstation"
  author: "Hermes Agent"
  version: "0.4.0"
  platforms: "linux"
  original-sha256: "66753cf8c109"
---

# Termux PRoot Performance

Diagnose slow desktop apps (Cursor, Hermes, ChatGPT, Claude, any Electron) on Termux + PRoot + X11 on ARM Android. Measured cost order on this phone (2026-09-23..25): the PRoot tracer first (a single-threaded ptrace supervisor; stock proot sat at ~1 core), then Electron JS / main-thread work, then memory contention and project scans. Electron renders in software by choice: the GPU is reachable from Ubuntu, but it gives Electron no measurable benefit.

## When to Use

- User says opening Cursor or another Electron app is very slow/stuck on this Termux setup, or the whole desktop stutters.
- User asks whether GPU acceleration is possible here, in general or for a specific Ubuntu program.
- Don't use for: regular x86 desktops with real GPUs, or Android battery questions (use `android-device-status`).

## Prerequisites

- Commands available in this environment: `free`, `df`, `ps`, `python3`, `f8-doctor`, `f8-gpu`.
- `glxinfo`, `vulkaninfo` and `eglinfo` on PATH are Termux (bionic) builds. They load Termux's Mesa, not what an Ubuntu (glibc) program gets, so they are never evidence for Ubuntu programs.
- Expect `/sys/class/` and `/dev/dri` to be unreadable under PRoot even as root. GPU access goes through `/dev/kgsl-3d0`, which PRoot can open.
- Cursor logs live under `/root/.cursor-data/logs/<timestamp>/` (`main.log`, `window1_wb*/renderer.log`, `mcpprocess.log`).

## Procedure

1. Check headroom first: run `/usr/local/bin/f8-doctor` (one read-only pass: X11/XFCE, GPU visible to Ubuntu programs via `f8-gpu`, wrapper presence, RAM/swap/disk, renderer runaway; never reads credentials), then `nproc`, `free -h`, `df -h /tmp /root` for detail. Completion: total/used/available RAM, swap used, and disk-use percent recorded (89% full already degrades index and cache; reclaim before 95%).
2. Check the PRoot tracer before blaming any app (details: `references/proot-tracer.md`). Find which binary traces this shell (`TracerPid` in `/proc/self/status`, then `/proc/<pid>/exe`; the daily one is `proot-fast6`, sha256 prefix `2d5596dc`), then sample its `utime+stime` from `/proc/<pid>/stat` over a 30 s window. Descriptive baselines (same method): stock proot 0.360 cores, proot-fast v2 0.013, v6 0.007. Completion: tracer binary and cores recorded; a stock tracer or anything ≥0.3 cores is the lead suspect.
3. List heaviest processes: `ps aux --sort=-%mem | head -25`. Completion: concurrent Electron instances counted (Cursor, Hermes, ChatGPT, Claude each cost hundreds of MB plus zygote/utility workers).
4. Enforce the capacity rule: max two Electron apps at once on this 8-core/14G phone setup. The third forces CPU contention plus swap paging. Completion: user confirms which two stay open.
5. Read Cursor startup evidence, newest timestamp dir first (see `references/cursor-startup-lag-case.md`): look for `WorktreeManager initialization timed out` repeats, sandbox `Landlock V3 not supported` / Bubblewrap preflight failure, MCP connect plus config-changed reload, extension-host sandbox errors. Completion: which of the four (contention / project scan / sandbox retry / MCP load) actually appears in the logs.
6. Weigh the opened project: `du -sh <project>/*` with `node_modules` and `.git` broken out. A 500M `node_modules` plus 50M `.git` opened at the repo root on slow PRoot FS stalls file-watcher and git discovery. Completion: fix direction chosen (open subdir like `apps/api`, add watcher excludes) instead of deleting anything. Excludes go in the User-level settings file only, never in a repo-tracked `.cursor/settings.json` (starter snippet: `templates/cursor-user-settings-excludes.json`; validate with JSON parse after edit).
7. Answer the GPU question from the Ubuntu side (details: `references/gpu-for-ubuntu-programs.md`). `f8-gpu` sets the `/opt/mesa-kgsl` environment (self-built Mesa 26.0.6: Turnip on KGSL plus Zink, with the UBWC 5/6 patch). Ground truth is a Vulkan device enumerated through Ubuntu's `/usr/lib/aarch64-linux-gnu/libvulkan.so.1`: `f8-doctor` does this, and so do `/root/build/mesa-kgsl/probes/vkprobe.py` and `eglprobe.py` (no window, no X). Measured 2026-09-25: Ubuntu's own Mesa gives 0 devices, `f8-gpu` gives `Adreno (TM) 840`. Completion: the verdict cites an Ubuntu-side probe, never a Termux binary.
8. For Electron/Chromium GPU, the answer is "possible, not worth it". The working recipe is `f8-gpu` plus `LD_PRELOAD=/root/build/electron-probe/nopci/libnopci.so` plus `--ignore-gpu-blocklist --use-gl=angle --use-angle=vulkan --enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan`. Without `libnopci.so`, every GPU process dies with `exit_code=256` (libpci's default handler calls `exit(1)`; last log line `pcilib: Cannot open /proc/bus/pci/devices`). Without mesa-kgsl it lands on llvmpipe, which is worse than `--disable-gpu`. ELECTRON-BENCH-01 verdict: `ELECTRON_GPU_NO_BENEFIT` (0.963× / 0.966× against a ≤0.80 threshold), because Electron CPU is JS. Daily policy: Electron stays on software rendering, and daily launchers change only with user approval. Completion: user told where GPU pays (GL/Vulkan programs) and where it does not (Electron).
9. Suspect a single runaway renderer when one `--type=renderer` line sits at ~30%+ CPU for tens of minutes while sibling renderers idle (full case: `references/chatgpt-renderer-runaway.md`): prefer running `f8-doctor` first, it double-samples renderers 10s apart and WARNs with the PID above 25% twice. If going manual, copy the app History DB to /tmp and query domains only via python sqlite3 (never print full URLs; an empty history means the main window itself is the burner), then restart the app (cloud-side conversations survive; local settings untouched) and re-sample renderers after ~2 minutes. Completion: no single renderer pinned post-restart.
10. Reply in Traditional Chinese, concise and matched to the ask. Professional English terms get a Chinese gloss on first use (e.g. software rendering（軟體算圖）, swap paging（換頁）). Completion: root causes ranked plus reversible next step; no config changed without explicit approval (check-only means report first).

## Pitfalls

- Never send placeholder or garbled one-line replies while tools are still running; verify every reply before sending. The user corrected stray outputs before and counts repeats.
- Keep terminal commands single-purpose and simple; complex glob loops with `2>/dev/null` have failed in this environment.
- 0 Vulkan devices from an Ubuntu program is real, not a PRoot illusion: Ubuntu's Mesa has no KGSL backend, and upstream Mesa up to 26.0.6 silently rejects this phone's `UBWC_MODE=6`. Use `f8-gpu`. When rebuilding Mesa, keep Termux patches 0017 (EGL stays on Zink without a DRM fd) and 0019 (UBWC 5/6), and run meson with `--wrap-mode=nofallback`.
- Termux's procps `pgrep`/`ps` truncate process names to 7 characters (`xfce4-session` → `xfce4-s`), so `pgrep -x <long-name>` never matches in Termux-side scripts. Match `/proc/*/comm`, or use Ubuntu's `pgrep` inside PRoot.
- Anything started inside PRoot is ptraced, including an X server launched from there: its latency numbers are invalid for performance work. Start measured X servers from the Termux side (TermuxService). Stable `:1` is not traced.
- Serena with `ignore_all_files_in_gitignore: true` walks the whole project tree at session start and loads the tracer (0.755 cores for 6–8 minutes on GPU加速). It was disabled for that project on 2026-09-23; check it first when a session start feels heavy.
- Do not present `sandboxed=false` fallback or Landlock failure as fixable config; it is a PRoot kernel limit and each preflight retry just costs seconds.
- Do not delete `node_modules`/`.git` or lower test/CI gates to make startup feel faster. Safe reversible fix is watcher excludes plus opening a smaller folder.
- Stale wrapper backups (`.bak`, `.pre-*` beside live scripts) are dead code once superseded: verify with hashes that the live file differs/supersedes, archive the set into a timestamped tarball first (rollback preserved), then remove from the bin dir. Never delete without the archive step; never treat the rollback keeper (e.g. `cursor-f8`, the only software-path fallback) as dead code.
- `pkill -f "pattern"` and `ps | grep "pattern"` match your own shell because the pattern sits in its command string; one cleanup command once SIGTERMed its own session. Use the bracket trick (`pkill -f "cursor-gpu-tes[t]"`) and never chain a self-matching pkill with further work in the same command. Plain `rm` needs no trick.
- A fresh launch that starts smooth then lags within minutes is not a regression until proven: check the newest log dir for GPU errors and session lifespan first. Zero GPU errors plus a clean extension-host exit (code 0) points at post-startup workload (indexing, git scan, MCP load) and standing CPU/memory hogs, not the renderer.
- Clicking a `.desktop` entry that flashes a blank window then does nothing is usually the Chromium single-instance handoff, not a failed launch: check `SingletonLock`/`SingletonSocket` mtimes under the app profile dir (e.g. `~/.config/Hermes`). A second instance never starts; the old window just focuses. To truly test new flags, quit the old instance first — and warn that quitting Hermes ends the chat session.
- Permanent-fix standard for this user: a restart that relieves symptoms is relief, not repair. Every transient fix must either land as a persistent mechanism (health-check rule, baseline doc entry) or be explicitly labeled unresolved with a trigger-hunt plan.
- Chat-window switching lag in a software-rendered chat app is mainly main-thread DOM layout on long conversations, not compositing: GPU would only ever relieve the smaller half, and paging under ~300M free RAM amplifies every switch. Adopted policy for this user: dual-entry ChatGPT (light chat path for daily long conversations, Desktop kept as the Codex-capable tool since the Codex view plus the `codex-review` CLI both live in the desktop install — removing the app would also remove the CLI). A `chatgpt-web` wrapper plus `ChatGPT-Web.desktop` opens chatgpt.com in full Chromium via the hermes-chrome profile/CDP (reuses open tab instead of spawning duplicates; flatten CDP pretty-JSON newlines before grepping). Do not promise GPU will fix switch lag.
- Under PRoot, `TracerPid` points to the PRoot supervisor (`proot-fast6` on the daily desktop) because PRoot intercepts guest syscalls with `ptrace`; a momentary `t (tracing stop)` process state is therefore not proof that an app is frozen or debugger-paused. Sample the state more than once and correlate it with mapped-window state, renderer progress, and actual input response before diagnosing a hang.
- Frozen UI (hover changes cursor, clicks dead) is a jammed JS/renderer loop, not broken input delivery: run the D-state / majflt-delta / full-cmdline triage, then the autoSave-check plus synthetic-save-all plus exe-symlink-SIGKILL plus background=true restart recipe (full case: `references/cursor-frozen-save-kill-restart.md`). Kill by exe symlink, never `pkill -f`, and verify the fix at child gpu-process level, not parent flags.
- Two worlds: phone-desktop Termux widgets (`~/.shortcuts/`) exec Termux-side binaries, NOT the same-named PRoot scripts in `/usr/local/bin` — read the shortcut target first (see `references/termux-widget-vs-proot-worlds.md` for the map, the adb-pinned external-display recipe, and the display-number parsing pitfall).
- Evidence tiers stay separate: launcher-PERMANENTIZED (file persists, validates, reverts cleanly) and runtime-VERIFIED (measured process/log evidence) are different states. Never mark a launcher verified when only its persistence was proven. For GPU claims, read the child gpu-process cmdline and the renderer string it reports, not the parent launch flags: a `--use-gl=desktop` parent can own a healthy `--use-gl=disabled` gpu-process (silent fallback), and fresh-restart smoothness without child-level evidence is fresh-start effect.
- CPU numbers lie in specific ways under PRoot: `top -bn1` first sample is since-boot average, `ps` %CPU is lifetime average (read the slope, not the absolute), sampler processes spike the TOP list, loadavg can freeze, and `/proc/uptime` does not share a base with `/proc/<pid>/stat` starttime. Recipe plus long-window log pattern: `references/cpu-sampling-proot.md`.

## Verification

- Every claimed cause traces to a real output this session (free/swap/disk numbers, tracer binary and cores, ps entries, log lines, du sizes, Ubuntu-side GPU probe).
- Uncertain items (e.g. OEM-specific background load) labeled uncertain with the reason.
- Report ends with what was checked, what is verified, and what still needs a user decision; check-only tasks change nothing.
