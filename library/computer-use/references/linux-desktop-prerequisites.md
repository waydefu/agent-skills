# Linux desktop prerequisites and bounded verification

Use for a local Linux desktop integration, including ARM64 and PRoot. Discover current support and commands; these steps do not promise that every target app accepts input.

## 1. Identify the failing layer

Run `hermes computer-use status`, `hermes computer-use doctor`, and check `DISPLAY` / the live desktop session. Separately inspect `hermes tools list` for `computer_use`. A working browser controller is not evidence that native desktop input is configured.

If installation is approved, use `hermes computer-use install`, then verify the actual binary version and driver status. For a stalled release download, inspect byte progress before waiting again. Only with download approval, use bounded connection/low-speed timeouts, resume the exact asset, and verify its published SHA-256 before installing; never silently substitute an older release. Prefer scratch paths and stop the exact download when the user says to stop.

## 2. Repair AT-SPI only when the health report identifies it

If X11 capture works but `org.a11y.Bus` is missing, inspect the installed AT-SPI package and accessibility setting first:

```sh
dpkg-query -W at-spi2-core
gsettings get org.gnome.desktop.interface toolkit-accessibility
```

On an Ubuntu environment where that package is absent, obtain package-install approval before:

```sh
apt-get install -y --no-install-recommends at-spi2-core
```

For the approved accessibility setup:

```sh
gsettings set org.gnome.desktop.interface toolkit-accessibility true
```

Locate the package's launcher rather than assuming its filesystem path. Where `/usr/libexec/at-spi-bus-launcher` exists, `--launch-immediately` starts the bus; use a tracked background process, not an untracked shell `&`. Query `busctl --user status org.a11y.Bus` and rerun `hermes computer-use doctor` afterward. Read back the setting after changing it.

## 3. Validate the target app, not just the doctor

Capture the exact app window and inspect the returned control tree. A tree containing only the outer window does not prove the app exported usable controls or establish why it did not. Never assert that restart is the cure without verifying it; restarting a real editor may lose unsaved work.

Use a harmless, clearly identified control for input verification and read its effect back. Background refusal may justify the documented foreground rung, but foreground input needs its own approval; installation approval is not focus-change approval. Activating an already-active window proves targeting at most, not typing or button interaction.

If using the driver's CLI for diagnosis, inspect the installed `describe` schemas and lifecycle commands first. Explicit `cua-driver call` may need an already-running `serve`, whereas Hermes doctor may use a temporary MCP runtime. Keep temporary services tracked and stop only the service created for the test.

## 4. Enable and report precisely

If approved and disabled, `hermes tools enable computer_use` enables the Hermes toolset; read `hermes tools list` back. Do not alter the current conversation's tool schema mid-run: use a fresh conversation/reset when required to load it. Report any untested capture, accessibility, or input capability rather than calling the entire integration working.
