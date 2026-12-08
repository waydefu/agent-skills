# Session: Ubuntu 24.04 + XFCE clipboard history (CopyQ) — verified 2026-09-05

## Starting state
- Ubuntu 24.04.4 LTS (noble), arm64, PRoot container.
- `DISPLAY=:1.0`, `WAYLAND_DISPLAY` empty → X11.
- `XDG_CURRENT_DESKTOP`/`DESKTOP_SESSION` empty; running processes showed
  `xfce4-session`, `xfce4-panel`, `xfce4-notifyd` → XFCE.
- No CLI clipboard tools (`xclip`, `xsel`, `wl-copy` all missing).

## User correction (the key lesson)
- First installed only `xclip`+`xsel`. User corrected: they meant Win+V
  history-type clipboard, not CLI pipes. → Always disambiguate the two
  clipboard layers before declaring done.

## What was installed
- `apt-get install -y xclip xsel` → verified:
  `echo test | xclip -selection clipboard; xclip -selection clipboard -o`
  round-tripped correctly.
- `apt-get install -y copyq` → CopyQ Clipboard Manager 7.1.0
  (Qt 5.15.12, arm64) + 18 dependency packages, ~15.4 MB.

## CopyQ startup + autostart
- Autostart: copied
  `/usr/share/applications/com.github.hluk.copyq.desktop` to
  `~/.config/autostart/`.
- Started: `(copyq &>/tmp/copyq-start.log &); sleep 3`.
- `copyq info` showed `platform: Linux/X11`, config at
  `/root/.config/copyq/copyq.conf`.
- `copyq eval 'print("ok")'` → `ok`.

## Win+V binding (XFCE)
- Listed customs: `xfconf-query -c xfce4-keyboard-shortcuts -p /commands/custom -l`.
- No existing `<Super>v` → safe to claim.
- Set: `xfconf-query -c xfce4-keyboard-shortcuts -p '/commands/custom/<Super>v' -n -t string -s 'copyq toggle'`.
- Read-back confirmed `copyq toggle`.

## Functional verification
- `copyq add "test1" "test2"` → `copyq count` → `2`.
- `copyq toggle` → `true`, exit 0; `copyq hide` ok.
- Cleaned with `copyq remove 0 1` → count back to `0`.

## Failure notes (do not repeat)
- `copyq eval 'print(options().join("\n"))'` →
  `ScriptError: SyntaxError: Expected token ')'` — shell/JS double-quote
  collision. Use `copyq config` for inspection instead.
- `copyq eval` has no `removeSelected` →
  `ReferenceError: removeSelected is not defined`. Use `copyq remove <rows>`.

## Persistence answer given
- `~/.config/copyq/copyq.conf` was minimal (`tabs=&clipboard`).
- `copyq config` showed `maxitems=200` (max items per tab),
  `expire_tab=0` (never unload). History persists across reboots in
  `~/.local/share/copyq`; only eviction is oldest-out past 200. No
  time-based auto-clear by default.
