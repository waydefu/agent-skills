# Termux widget vs PRoot worlds (POCO F8 Ultra setup)

Two execution worlds coexist. Debugging the wrong one wastes a full round-trip — this happened once (patched `/usr/local/bin/f8-android-apps` for a widget-01 failure whose real code was Termux-side `f8-app-launcher`).

## The two worlds

| | Termux world | PRoot world (Ubuntu) |
|---|---|---|
| Shell | `/data/data/com.termux/files/usr/bin/bash` | `/bin/bash` inside `proot-distro login ubuntu` |
| Binaries | `/data/data/com.termux/files/usr/bin/*` (`f8desk`, `f8desk-external`, `f8stop`, `f8-app-launcher`, `f8-fullscreen`, `f8-mouse-external`, `f8-adb-port`, `adb`, `termux-*`) | `/usr/local/bin/*` (`f8-doctor`, `f8-gpu`, `f8-android-apps`, `f8-xfce-session`, `f8-ekbar-toggle`), `/root/.local/bin/*` |
| X11 view | owns Termux:X11 app, `am`, `dumpsys` via adb | X11 client only (`DISPLAY=:1`, `/tmp/.X11-unix/X1` via `--shared-tmp`) |
| Sees Android | directly (`am`, `termux-api`, adb) | only through Termux-side adb bridge |

## Rule: widget issues start Termux-side

Phone-desktop Termux widgets are scripts in `/data/data/com.termux/files/home/.shortcuts/`. Since 2026-09-25 there are three (the old eight are in `~/.shortcuts-backup-20260925/`):

| Widget | Does |
|---|---|
| `F8 工作站` | XFCE not running → `f8desk`. Running → dialog: 切到桌面 (`f8desk`) / 關閉桌面 (`f8stop`). Detects XFCE by reading `/proc/*/comm`, because Termux `pgrep -x` truncates names to 7 chars and never matches `xfce4-session`. |
| `F8 外接` | dialog: 外接 App (`f8-app-launcher`) / 外接 Linux 桌面 (`f8desk-external`) / 滿版 (`f8-fullscreen`) / 滑鼠 (`f8-mouse-external`) |
| `F8 設定` | toggles `~/.f8-proot-stock` (proot-fast vs stock proot); takes effect after the desktop restarts |

When a widget misbehaves, read the `.shortcuts` entry first, then the Termux-side target — never assume it runs the same-named PRoot script.

## External-display query recipe (adb-pinned, read-only)

```bash
D=127.0.0.1:$(f8-adb-port)   # Termux-side f8-adb-port
adb -s "$D" shell dumpsys display | grep 'mBaseDisplayInfo=DisplayInfo' | grep 'type EXTERNAL'
# sed extract: s/.*displayId \([0-9][0-9]*\).*/\1/p  → e.g. 2 (AOC HDMI, 1920x1080, ON)
```
Always `-s`-pin (see android-device-status multi-device pitfall). Launching onto it: `adb -s "$D" shell am start --display "$ID" --windowingMode 1 -n <component>` (fullscreen, covers whatever is on that display; Termux:X11 returns via `F8 外接` → 外接 Linux 桌面).

## Shell pitfall: parse the display number BEFORE building paths

`SOCK="/tmp/.X11-unix/X${DISPLAY#:}"; SOCK="${SOCK%%.*}"` is broken: `%%.*` strips from the FIRST dot, so `/tmp/.X11-unix/X99` collapses to `/tmp/`. Correct order:

```bash
DNUM="${DISPLAY#:}"; DNUM="${DNUM%%.*}"; SOCK="/tmp/.X11-unix/X${DNUM}"
```
Shipped the broken form once; a `DISPLAY=:99` dry run caught it before release. Display-probing edits always get a bogus-DISPLAY dry run.
