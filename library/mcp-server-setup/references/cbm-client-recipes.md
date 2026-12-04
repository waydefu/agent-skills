# Client Recipes — codebase-memory-mcp (v0.10.8, verified 2026-09-07)

All entries point at one user-level binary, e.g.
`/root/.local/bin/codebase-memory-mcp` (use the real `$HOME` path).
Upstream: `DeusData/codebase-memory-mcp`. Linux ships standard
(`codebase-memory-mcp-linux-<arch>.tar.gz`, needs glibc 2.38+) and
fully-static portable (`-portable`); prefer standard when `ldd --version`
and a `--version` run confirm it works.

## Hermes (`$HERMES_HOME/config.yaml`, stdio)

```yaml
mcp_servers:
  codebase-memory-mcp:
    command: "/root/.local/bin/codebase-memory-mcp"
```

Verify: `hermes mcp list`, then `hermes mcp test codebase-memory-mcp`.
The installer's `pre_llm_call` hook is optional augmentation — if that step
fails, MCP tools still work. Never hand-edit `config.yaml`; use
`hermes config set` for manual tweaks.

## Codex CLI (`$CODEX_HOME/config.toml`, default `~/.codex/config.toml`)

```toml
[mcp_servers.codebase-memory-mcp]
command = "/root/.local/bin/codebase-memory-mcp"
args = []
env_vars = ["CBM_CACHE_DIR", "CBM_RUNTIME_DIR"]
```

The installer also adds SessionStart/SubagentStart `hook-augment` hooks,
`AGENTS.md` notes, a skill, and three agent profiles.

## Cursor (global `~/.cursor/mcp.json`)

```json
{ "mcpServers": {
    "codebase-memory-mcp": { "command": "/root/.local/bin/codebase-memory-mcp", "args": [] } } }
```

## Shared-daemon env (upstream `docs/CONFIGURATION.md`)

```bash
mkdir -p ~/cbm-runtime && chmod 700 ~/cbm-runtime
export CBM_RUNTIME_DIR="$HOME/cbm-runtime"
```

Required when the default rendezvous ancestry (`/tmp/cbm-daemon-<uid>`)
fails the private-directory check (world-writable `/tmp`, containers).
Cursor needs an `"env"` map on the server entry; Codex passes through via
`env_vars`. Mixed-version binaries sharing one daemon are rejected by the
admission barrier.

## Known upstream tracking (diagnostic pointers, not workarounds)

- Issue #1760: stale rendezvous directory blocks install/update.
- PR #2072: in-process stdio mode for socket-restricted hosts.
