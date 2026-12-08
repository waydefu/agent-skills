---
name: linux-desktop-setup
description: "Use when configuring Linux desktop tools or GUI automation."
license: MIT
metadata:
  origin: "f8-workstation"
  author: "Hermes Agent"
  version: "1.1.0"
  platforms: "linux"
  original-sha256: "edd53559b2ae"
---

# Linux Desktop Setup

Provision and verify Linux desktop utilities from the terminal: detect the
desktop environment (DE) and display server first, then install, autostart,
and keybind the app. Never guess the DE.

## 1. Detect before installing

```bash
cat /etc/os-release | head -5
echo "DESKTOP=$XDG_CURRENT_DESKTOP SESSION=$DESKTOP_SESSION"
echo "DISPLAY=$DISPLAY WAYLAND_DISPLAY=$WAYLAND_DISPLAY XDG_SESSION_TYPE=$XDG_SESSION_TYPE"
ps -e -o comm= | sort -u | grep -iE 'gnome|kde|plasma|xfce|mate|cinnamon|hypr|sway|i3'
which xclip xsel wl-copy copyq diodon parcellite
```

- `WAYLAND_DISPLAY` set / `XDG_SESSION_TYPE=wayland` → Wayland: prefer
  `wl-clipboard` for CLI, CopyQ still works.
- `DISPLAY` set, no Wayland → X11: `xclip`/`xsel` for CLI.
- `xfce4-session`/`xfce4-panel` running → XFCE (see CopyQ + `xfconf-query` below).
- Empty `XDG_CURRENT_DESKTOP` is common under PRoot/containers — trust the
  running processes, not the env var.

## Desktop automation: qualify each capability

When a user says a native app cannot be controlled, separate app health from
the automation backend before touching the app:

1. Confirm the process and X11 window exist. A running, mapped Cursor/Electron
   window means “controller unavailable” is still possible; it does not prove
   the app is frozen.
2. Run `hermes computer-use status` and `hermes computer-use doctor`. If the
   driver is absent, check `uname -m`, the installed Hermes version, and the
   current official release assets before installing; do not preserve an old
   “Linux ARM64 is unsupported” assumption after upstream adds an artifact.
3. Read the health matrix capability by capability. Passing
   `screen_capture_capability` and X11 input only proves coordinate-level
   operation. Reliable element targeting also requires `ax_capability`.
4. On Linux/X11, verify AT-SPI rather than inferring it from `DISPLAY`:

```bash
gsettings get org.gnome.desktop.interface toolkit-accessibility
test -x /usr/libexec/at-spi-bus-launcher
busctl --user status org.a11y.Bus
```

If `org.a11y.Bus` has no owner, element trees can be empty even while screen
capture and clicks work. Enable/start the existing AT-SPI stack when present;
if its system package is missing, obtain approval before adding that dependency.
After every install or service change, rerun both `status` and `doctor`; call
the setup fully usable only when the capabilities needed for the requested
workflow pass. See `references/linux-computer-use.md` for ARM64 installation,
stalled-download recovery, capability interpretation, and final verification.

## 2. Two clipboard layers (don't conflate)

| Layer | Tool | Use |
|---|---|---|
| CLI pipe | `xclip -selection clipboard` / `xsel --clipboard` (X11), `wl-copy`/`wl-paste` (Wayland) | scripts, terminal |
| History manager (Win+V style) | CopyQ (recommended, searchable, cross-DE), Diodon/Parcellite (lightweight) | GUI history |

Installing only xclip/xsel does NOT give history. If the user says
"Win+V / history", they mean the second layer.

## 3. CopyQ recipe (Ubuntu/Debian)

```bash
apt-get update && apt-get install -y xclip xsel copyq
copyq --version
mkdir -p ~/.config/autostart
cp /usr/share/applications/com.github.hluk.copyq.desktop ~/.config/autostart/
(copyq &>/tmp/copyq-start.log &); sleep 3
copyq info | head -5
copyq eval 'print("ok")'
```

Verify functionally (write → count → read), never trust exit code alone:

```bash
echo test | xclip -selection clipboard; xclip -selection clipboard -o
copyq add "smoke-test"; copyq count; copyq remove 0
```

## 4. Win+V keybinding

- XFCE via xfconf (check for collisions first):

```bash
xfconf-query -c xfce4-keyboard-shortcuts -p /commands/custom -l | grep -i super
xfconf-query -c xfce4-keyboard-shortcuts -p '/commands/custom/<Super>v' -n -t string -s 'copyq toggle'
xfconf-query -c xfce4-keyboard-shortcuts -p '/commands/custom/<Super>v'
```

- GNOME: Settings → Keyboard → View and Customize Shortcuts → custom
  shortcut → command `copyq toggle` → bind `Super+V` (may need to unbind
  the built-in notification shortcut first).
- CopyQ's own global shortcut exists but a DE-level binding to
  `copyq toggle` is more reliable across DEs.

## 5. Persistence defaults (answer "will it auto-clear?")

- Inspect: `copyq config | grep -A2 -iE 'maxitems|expire_tab'`.
- Stock defaults: history is **persistent across reboots**
  (`~/.local/share/copyq`), `maxitems=200` per tab (oldest pushed out past
  200), `expire_tab=0` (never unload). No time-based auto-clear.
- To change: `copyq config maxitems <N>`; expiring/clearing on exit needs
  explicit config — offer it, don't assume.

## 6. Pitfalls

- `copyq eval` quoting: single-quote the JS from shell. Double-quoted
  `options().join("\n")` inside double quotes breaks the script parser —
  use `copyq config` for inspection instead of clever eval one-liners.
- No `removeSelected` scripting function — delete rows with
  `copyq remove <row…>`.
- `copyq toggle` + `copyq hide` round-trip is a safe headless smoke test
  that the server is alive.
- Always clear smoke-test items (`copyq remove …`) so the user's history
  starts clean.
- See `references/linux-clipboard-copyq-xfce.md` for a full verified
  Ubuntu 24.04 + XFCE session transcript.
- See `references/user-level-desktop-overrides.md` for the no-pollution
  pattern: wrappers in `~/.local/bin`, `.desktop` overrides (never vendor
  files), `desktop-file-validate`, dynamic binary paths, and the
  Chromium single-instance handoff caveat.
