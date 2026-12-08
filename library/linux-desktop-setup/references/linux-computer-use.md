# Linux computer-use qualification

Use this when Hermes must drive a native Linux application, especially on
ARM64, X11, XFCE, or PRoot. The completion criterion is not “the binary
exists”; it is that the health checks required by the requested interaction
pass.

## Fast path

```bash
uname -m
printf 'DISPLAY=%s WAYLAND_DISPLAY=%s XDG_SESSION_TYPE=%s\n' \
  "${DISPLAY-}" "${WAYLAND_DISPLAY-}" "${XDG_SESSION_TYPE-}"
hermes --version
hermes computer-use status
hermes computer-use doctor
```

If the driver is absent, confirm the current official documentation and release
assets include this OS/architecture, then use the supported entry point:

```bash
hermes computer-use install
hermes computer-use status
hermes computer-use doctor
```

Do not rely on an earlier platform limitation without rechecking current
release assets. For Linux `aarch64`, require a `linux-arm64` artifact and verify
that `platform_supported` reports `arm64` after installation.

## Interpret the health matrix

| Check | What a pass proves | What failure blocks |
|---|---|---|
| `binary_version` | Executable launches and reports a compatible version | All computer-use actions |
| `platform_supported` | This OS/architecture has a supported runtime | Reliable runtime startup |
| `session_active` | MCP session starts | Tool calls through Hermes |
| `screen_capture_capability` | The desktop can be captured | Visual/SOM verification |
| X11 input route | Coordinate clicks/typing can be injected | Acting on the desktop |
| `ax_capability` | Accessibility elements can be enumerated | Reliable semantic element targeting |

A degraded result can still support pixel input, but it is not proof that an
Electron app is reliably controllable. State exactly which layer passed.

For X11 accessibility, inspect the setting, launcher, and D-Bus owner:

```bash
gsettings get org.gnome.desktop.interface toolkit-accessibility
test -x /usr/libexec/at-spi-bus-launcher
busctl --user status org.a11y.Bus
```

If `DBUS_SESSION_BUS_ADDRESS` exists but `org.a11y.Bus` has no owner, AT-SPI is
not active. Enable/start an already-installed stack first. Treat installation
of a missing system package as a separate approval boundary, then rerun the
health report instead of assuming the package fixed the session bus.

## Recover a stalled release download

The upstream installer holds a per-user install lock and may invoke `curl`
without a useful progress timeout. Do not start a second installer while the
first lock holder is alive.

1. Identify its child downloader and partial path with `pstree -ap <pid>`.
2. Sample the partial file twice with `stat`; a stable size plus a downloader
   waiting in `do_sys_poll` is evidence of a stalled transfer, not extraction.
3. Stop the original installer cleanly so its trap releases the lock.
4. Download the exact architecture asset with resume/retry, then verify it
   against the same release’s official `checksums.txt` before extraction:

```bash
VERSION=<release-version>
ASSET="cua-driver-rs-${VERSION}-linux-arm64-binary.tar.gz"
BASE="https://github.com/trycua/cua/releases/download/cua-driver-rs-v${VERSION}"
curl -4 -fsSL --connect-timeout 20 --max-time 60 \
  "$BASE/checksums.txt" -o "/tmp/${VERSION}-checksums.txt"
curl -4 -fL -C - --retry 10 --retry-all-errors \
  --connect-timeout 20 --max-time 900 --speed-time 60 --speed-limit 1024 \
  "$BASE/$ASSET" -o "/tmp/$ASSET"
python3 - "/tmp/$ASSET" "/tmp/${VERSION}-checksums.txt" <<'PY'
from pathlib import Path
import hashlib, sys
asset, sums = map(Path, sys.argv[1:])
rows = [line.split() for line in sums.read_text().splitlines()
        if line.strip().endswith(asset.name)]
if len(rows) != 1:
    raise SystemExit(f"expected one checksum row, got {len(rows)}")
h = hashlib.sha256()
with asset.open("rb") as f:
    for chunk in iter(lambda: f.read(1024 * 1024), b""):
        h.update(chunk)
print(f"expected={rows[0][0]}\nactual={h.hexdigest()}")
raise SystemExit(0 if h.hexdigest() == rows[0][0] else 1)
PY
```

Prefer rerunning the official installer once the network route is healthy. If
it repeatedly cannot consume the already-verified asset, the Linux installer’s
versioned layout can be staged manually, but first inspect the current upstream
installer because paths may change between releases. The validated layout is:

```text
~/.cua-driver/packages/releases/<version>-<rust-target>/cua-driver
~/.cua-driver/packages/current -> releases/<version>-<rust-target>
~/.local/bin/cua-driver -> ~/.cua-driver/packages/current/cua-driver
```

After any fallback install, verify the real target rather than the staging
archive:

```bash
readlink ~/.cua-driver/packages/current
readlink ~/.local/bin/cua-driver
~/.local/bin/cua-driver --version
hermes computer-use status
hermes computer-use doctor
```

Stop at the user’s requested gate after verification; do not continue with
optional skill packs, autostart, telemetry changes, or UI polish unless asked.
