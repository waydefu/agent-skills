---
name: mcp-server-setup
description: "Use when installing or wiring an MCP server for any client."
license: MIT
metadata:
  origin: "f8-workstation"
  author: "curator"
  version: "1.0.0"
  platforms: "linux, macos, windows"
  original-sha256: "3748e9abf243"
---

# MCP Server Setup — One Binary, Many Clients

Install a verified MCP server binary once at user level, point Hermes, Codex
CLI, and Cursor at the same executable, and prove a real query works before
claiming success.

## Rules

1. **Verify before executing.** Fresh-check the upstream releases API for the
   latest stable tag; download the release archive plus `checksums.txt`;
   match `sha256sum` against the checksums line; list archive members
   (`tar tzf`) and refuse unexpected entries. Never copy an install command
   from memory, never `curl | bash` an unread script — read `install.sh`
   fully first.
2. **User level only.** Install to `~/.local/bin` (or another PATH dir you
   own). Never into a tracked repo, never commit binaries/DBs/indexes, never
   sudo for a user-local install.
3. **Backup before editing.** Timestamp-copy every client MCP config before
   the installer or you touch it; installers can fail halfway and leave
   configs half-edited:

```bash
TS=$(date +%Y%m%d_%H%M%S); mkdir -p ~/.cache/mcp-backup
cp -a ~/.hermes/config.yaml ~/.cache/mcp-backup/hermes-config.yaml.$TS
cp -a ~/.codex/config.toml ~/.cache/mcp-backup/codex-config.toml.$TS
cp -a ~/.cursor/mcp.json ~/.cache/mcp-backup/cursor-mcp.json.$TS
```

4. **Merge, never overwrite.** Preserve existing servers in every config.
   Prefer Cursor's global `~/.cursor/mcp.json` over repo-local files, and
   never put machine-absolute paths in a repo-local MCP config.
5. **One shared daemon needs one shared env.** Every client sharing a
   server daemon must see identical cache/runtime root env vars. Hermes
   stdio servers inherit only a filtered env — pass through explicitly in
   the server `env:` map. See `references/cbm-client-recipes.md` for the
   exact per-client entries.
6. **"Enabled" is not "working".** After wiring, run a direct stdio
   `initialize` handshake plus one real tool call before reporting PASS for
   any client.
7. **Serena specifics live in `references/serena-proot.md`.** Non-interactive
   `hermes mcp add`, uv hardlink/sdist workarounds, relocating `.serena/`
   outside repos via `project_serena_folder_location`, prompt-free project
   init, and the tsconfig-boundary diagnostic for empty reference results.

## Daemon Triage (when the server lists OK but queries hang)

1. Read the server's own daemon log first.
2. Probe the host itself: a tiny Unix-socket + TCP-loopback bind test tells
   whether the sandbox denies socket syscalls — an environment limit, not a
   config bug.
3. Check upstream issues before inventing workarounds, then stop after two
   failed fix attempts and report with options instead of burning the
   session.
