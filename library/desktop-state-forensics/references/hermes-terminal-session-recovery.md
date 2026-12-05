# Hermes terminal session recovery

## Scope

Use this when a user asks to reopen an older terminal, a prior CPU/performance
check, or a tool that may still be running in the Hermes desktop workspace.
The goal is to distinguish a restored session from a newly created shell or
monitor.

## Evidence-first sequence

1. Focus the terminal pane:
   `focus_pane({"pane":"terminal"})`
2. Read the pane:
   `read_terminal({})`
3. Check long-lived/background terminal processes:
   `process_manage({"action":"list"})`
4. If a process is present, use its exact or unique-prefix session id with
   `poll`/`log` only as needed. If no process is present and the pane shows
   only a prompt, there is no live historical terminal session to reopen.

A layout change such as `apply_layout({"preset":"terminal-deck"})` can expose
terminal views, but it is not evidence that old scrollback exists.

## Performance-monitor launch

When the user explicitly wants a fresh monitor and the tool is not named, use
an availability probe that does not inspect shell history or potentially
sensitive command arguments:

```sh
command -v btop || command -v htop || command -v top
```

Prefer the first installed result. Interactive tools should be launched with
the terminal runner in background mode and with a PTY. Verify the resulting
process with `process_manage(action="list")`; a `running` status and matching
command are the proof that the monitor started. ANSI escape sequences in an
output preview are normal for a full-screen terminal program.

## Reporting rule

Use precise wording:

- **Restored:** the requested prior process or scrollback is demonstrably
  present.
- **Newly started:** the selected monitor was launched now and is running.
- **Not recoverable:** the current pane is only a prompt and there is no live
  process to surface.

Never turn "the installed fallback is htop" into a claim that htop was the
user's historical tool. If the request could mean either recovery or a new
launch, ask or state the assumption before starting a process.
