---
name: serena-projects
description: "Use when setting up Serena projects, memories, indexes."
metadata:
  origin: "f8-workstation"
  version: "1.0.0"
  original-sha256: "deddf277304b"
---

# Serena Projects

Register, onboard, and maintain Serena MCP projects (symbol navigation +
Markdown memories + LSP symbol index) across many repos and worktrees.

## Register (pick one, in order of preference)

1. `activate_project` with the directory path — auto-creates config with
   detected languages on first use. Centralized config under
   `~/.serena/projects/<name>/`; the repo tree stays clean (no `.serena/`
   pollution, matters for PR hygiene).
2. `serena project create` in the dir — only when you want explicit language
   choice or `--index` immediately. Note: writes `.serena/` INTO the repo.
3. New conversation per project if you need the MCP `onboarding` tool — it
   allows at most one call per conversation. For project 2..N in the same
   session use the CLI instead: `serena memories initialize` seeds
   `memory_maintenance` without the MCP tool.

## Onboard (first time per project)

1. Read `memory_maintenance` before writing anything (convention source).
2. Write the standard layout: `core`, `tech_stack`, `suggested_commands`,
   `conventions`, `task_completion`. Dense agent notes, `mem:name` refs.
3. `serena memories check` from the project root after any memory edit.
4. `serena project index` once after creation (auto-increments afterwards).
   Long runs: background + notify; never parallel-index on small machines.

## Worktree pattern

One Serena project per worktree (parallel agents stay isolated). Slim `core`
only: branch name + pointer to the main project's memories (cross-project
`mem:` refs do not resolve — use plain paths). Defer `index` until first
symbol use; note that in `core`.

## Global memories

Machine-wide facts (device redlines, workstation limits) belong in `global/<topic>`
(`~/.serena/memories/global/`) — visible to every project, no duplication.
Seed via `write_memory` with the `global/` prefix from any active project.

## Memory doctrine: navigation, not law

Memories tell future agents WHERE to read, never restate WHAT governed docs
say. A copied rule (roles, gates, prohibitions) becomes a second truth the
day canon updates. Write pointers: authority start + routing + code map
(`clinic-entrypoints` / `clinic-code-map` pattern). Enforced detail + the
session case that proved it: `references/memory-doctrine.md`.

## Pitfalls

- `activate_project` switches the GLOBAL active project. Switch back to the
  working project when done or the next session inherits the wrong context.
- Re-activating an already-registered project prints the same "Created and
  activated a new project" message as first registration — noise, not state.
  Verify on disk (`project.yml`, `memories/`, `cache/` under
  `~/.serena/projects/<name>/`) instead of trusting the message.
- After changing `language_servers`, re-run `project index` to verify; a
  failing language server aborts the whole index run.
- Re-running onboarding never overwrites existing memories; delete first to redo.
- Docs-only projects: register + `core`, skip languages and index.
- Do not wire Serena MCP into clients with a native codebase index
  (Cursor and kin): it duplicates their built-in recall with no gain.
  Serena serves MCP-agent lanes; leave native-index clients alone.
- CLI reference: `references/cli-cheatsheet.md`.
