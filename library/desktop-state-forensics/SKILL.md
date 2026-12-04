---
name: desktop-state-forensics
description: "Use when desktop state reverts or an AI coding app ignores memory/rules. Audit authoritative stores, caches, project binding, and effective context before changing anything."
license: MIT
metadata:
  origin: "f8-workstation"
  author: "Hermes Agent"
  version: "1.2.0"
  platforms: "linux, macos, windows"
  original-sha256: "3c486565ceba"
---

# Desktop State Forensics

## Overview

Desktop/Electron apps often keep TWO copies of the same state: an
**authoritative store** (SQLite DB, config file the backend trusts) and a
**UI-layer cache** (JSON the renderer reads and periodically rewrites from
memory). When they disagree, the UI shows stale, empty, or apparently
"unresponsive" state — folder picks that do nothing, settings that revert
— with no error logged. Guessing at permissions or input validation wastes
the session; the split itself is the usual root cause.

**Core principle:** read both layers read-only FIRST, then write both while
the app is stopped, then verify both after restart.

## When to Use

- A desktop app ignores user actions with no error (add folder, change
  setting, reorder list — UI looks unchanged after).
- A setting reverts after restart or after a few seconds.
- Two on-disk files disagree about the same entity.
- Any "the UI says X but the backend does Y" report.
- An AI coding app acts as if it forgot standing instructions, project state, or prior decisions.
- Deciding whether to migrate memory, rules, skills, or agent presets between coding-agent platforms.

## Procedure

### 1. Map the layers (read-only, app running is fine)

- Find the authoritative store: `*.sqlite` tables, TOML/JSON the backend
  reads at startup. Query narrow columns only.
- Find the UI cache: the JSON/state file the renderer persists. Extract only
  the entity's fields (ids, paths, timestamps) — never dump whole files;
  they often sit next to secrets, which you never read.
- Record both values plus `updatedAt`-style timestamps before concluding.

#### AI coding-agent context layers

Do not call every persistence mechanism "memory." Map these layers separately,
in this order, because they have different scope and loading behavior:

1. **Project binding/root** — verify which folder the app actually opened; an
   agent launched at a nested Git root may not inherit instructions above it.
2. **Global user rules** — stable cross-project preferences only.
3. **Project rules** — `AGENTS.md` or the platform's supported project-rule
   format; current repo authority, build gates, and safety boundaries live here.
4. **Skills** — reusable procedures and topical depth, not current project state.
5. **Custom agents/modes** — role and tool scope; a domain-specific agent is not
   global memory and must not silently govern unrelated projects.
6. **Conversation summary/cache** — session-local and potentially stale; never
   use it as the only authority for live project status.

Inspect file names and narrow state keys first. Never dump an entire app database,
chat store, MCP config, auth file, or global JSON merely to find rules; adjacent
values may contain secrets. If the supported storage location is unclear, consult
the platform's current official documentation instead of guessing a hidden DB
path.

Treat cached capability files and effective context as separate evidence. Count
cached MCP/tool descriptors to size the selection surface, then query the
platform's supported MCP status command before claiming that every cached tool is
loaded. Likewise, do not interpret worker IDs, transcript directories, or recent
files as durable project memory; establish what each field represents first.

Before blaming the selected model, verify the live model ID, effort/fast/max
parameters, selected mode, and effective MCP set through supported commands or a
strictly whitelisted config-key read. Never print an entire config containing
`authInfo`, headers, environment variables, or permissions just to inspect the
model. Then test the effective context in a fresh, disposable session: ask it to
report the project root, instruction sources, task boundary, and current authority
files without doing work. An already-open session may have snapshotted rules at
launch and can stay stale after files change.

When moving a well-tuned setup between agent platforms, **distill; do not clone**:

- move stable, tool-neutral preferences into the target's global user rules;
- keep changing PIDs, SHAs, gate status, runtime state, and repo maps in project
  authority files;
- port only reusable procedures into target-native skills;
- rewrite or omit source-platform tool names, profile semantics, and approval
  mechanisms that the target does not implement;
- never copy secrets, auth state, transcripts, or raw personal memory stores.

After changing context, start a new session and verify what was actually loaded.
A file write proves persistence, not effective prompt inclusion.

See `references/ai-agent-context-layer-audit.md` for the migration decision table
and verification checklist.

### 2. Reconstruct WHEN it broke

- Timestamped `.bak`/backup files are evidence: diff the entity's fields
  across them to find when a value was lost or reverted.
- Check the app's log store for validation/rejection errors around that
  time. If no rejection error exists, a suspected restriction ("type X is
  silently dropped") is UNPROVEN — report it as hypothesis, never as fact.

### 3. Fix while stopped (needs user approval — app persistent state)

1. Back up every file you will touch into a timestamped dir; verify the
   backup with `find`/`ls -a` (plain `ls` hides dotfiles).
2. Fully quit the app. Verify with an ANCHORED process match
   (`pgrep -af "^<exact argv>"`); unanchored `pgrep -f` self-matches the
   probing shell and reports a false positive. Confirm the singleton lock
   will be re-taken on relaunch.
3. Update ALL layers in one script while the app is stopped; bump their
   timestamps together. Leave per-session/thread working-directory hints
   alone unless asked — they preserve user context.
4. Relaunch with the app's original flags; re-read all layers after ~10s
   and again later. Confirm the singleton lock points at the new PID.

### 4. Shell-observation pitfalls (validated the hard way)

- No `sqlite3` CLI? Use stdlib `sqlite3` with a read-only URI:
  `sqlite3.connect('file:<db>?mode=ro', uri=True)`. Never open a live app
  DB writable for inspection.
- `ls <dir>` hides dotfiles — a just-written `.name.json` backup looks
  "missing". Use `ls -la` or `find <dir> -ls`.
- Never use shell background wrappers (`nohup`/`&`) in sandboxed
  terminals; launch daemons via the terminal tool's background mode.
- Do not edit undocumented hidden state merely because no plaintext rules file
  was found; absence on disk does not prove the UI-level rule is empty, and a
  live app may overwrite unsupported edits.
- If a read-only state probe is blocked by an approval boundary, stop that probe
  and report the unverified layer; do not infer emptiness or retry through a
  different path.

## 5. Hermes terminal and performance-monitor continuity

A visible terminal pane is not proof that an older terminal session was
restored. When the user asks for a terminal from a previous day or session:

1. Reveal the terminal pane with `focus_pane("terminal")`.
2. Read the visible pane with `read_terminal`; treat a lone shell prompt as a
   new/current shell, not recovered historical output.
3. Check the background terminal registry with `process_manage(action="list")`.
   A running process can be inspected or surfaced from the terminal status
   stack; an empty registry means there is no live background terminal to
   recover.
4. Report the evidence plainly. Do not claim that an old terminal, command,
   or output was reopened when only a fresh prompt is visible.

If the user changes the request to "today's performance tool", first separate
"reopen an existing tool" from "start a new monitor" when that distinction is
ambiguous. For a new monitor, check availability without reading shell
history: `command -v btop || command -v htop || command -v top`. Launch an
interactive monitor through the terminal tool with a PTY and background mode,
then verify it with `process_manage(action="list")` or `poll`. State whether
the monitor was restored or newly started. Applying the `terminal-deck` layout
may expose terminal tabs, but it does not restore missing history by itself.

See `references/hermes-terminal-session-recovery.md` for the verified
recovery and evidence checklist.

## Session Detail

- `references/codex-desktop-project-binding.md` — worked example: Codex
  Desktop `state_5.sqlite` (`project_roots`) vs `.codex-global-state.json`
  (`local-projects.*.rootPaths`), full quit-write-relaunch-verify cycle.
- `references/hermes-terminal-session-recovery.md` — Hermes terminal-pane
  recovery, background-process checks, and performance-monitor launch proof.
