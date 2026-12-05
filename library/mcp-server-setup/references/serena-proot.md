# Serena on This Workstation — Install, Wire, Verify

Serena (oraios/serena, LSP symbol navigation) installed 2026-09-07 as
`serena-agent` 1.7.0 via `uv tool install -p 3.13 serena-agent`.
Binary: `/root/.local/bin/serena`. Env: `/root/.local/share/uv/tools/serena-agent`.
Global config: `~/.serena/serena_config.yml`. Hermes-only integration.

## Non-interactive `hermes mcp add`

`hermes mcp add` prompts `Enable all N tools?` and CANCELS on EOF.
Pipe confirmation instead of hand-editing `config.yaml`:

```bash
yes Y | hermes mcp add serena --command /root/.local/bin/serena --args \
  start-mcp-server --project /root/projects/clinic \
  --enable-web-dashboard False --open-web-dashboard False
```

Use the full binary path — MCP subprocesses may not share your shell PATH.

## uv install workarounds (build-scope only, safe to reuse)

- Filesystem forbids hardlinks (`Operation not permitted` in uv cache):
  `export UV_LINK_MODE=copy`.
- Ancient sdist (`proxy-tools`, via `pywebview`) fails against setuptools 84
  (`_distutils_hack has no attribute do_override`):
  `uv tool install -p 3.13 -b <constraints> serena-agent` with a file
  containing e.g. `setuptools==75.8.2`. Constraints apply to sdist builds
  only; runtime deps are untouched.

## Keep `.serena/` out of repos (official knob, not a hack)

Serena auto-creates `.serena/project.yml` inside the project root. Relocate
centrally via the GLOBAL config `~/.serena/serena_config.yml`:

```yaml
project_serena_folder_location: "/root/.serena/projects/$projectFolderName"
```

Resolution order: configured path (if it exists) wins over the in-repo
default. So `mv <repo>/.serena ~/.serena/projects/<name>` preserves the
index/cache with no reindex, and the repo returns to `git status` clean
without touching the repo's own `.gitignore`. Never commit `.serena/`.

## Project init without prompts

`serena project index` interactively asks which language servers to enable
and dies on EOF. Create explicitly first:

```bash
serena project create --ls typescript /path/to/repo
serena project index   # 303 TS files indexed in ~22s on this phone
```

## Diagnosing empty `find_referencing_symbols` (check config before env)

Same-file refs work but cross-file returns `{}`? Probe in this order:

1. Same-file symbol (e.g. helper used in the same file) — proves LS is alive.
2. Same-package other-file symbol (e.g. constant imported by a sibling).
3. Only then suspect cross-package/test-file gaps: the repo's own tsconfig
   `exclude` (e.g. `src/**/*.test.ts`) and per-package tsconfig programs
   bound what `typescript-language-server` can resolve. That is the project's
   build config behaving correctly — do NOT edit product tsconfigs to widen
   an agent index.

## Smoke pattern (direct stdio, no client needed)

Spawn `serena start-mcp-server --project <repo> --enable-web-dashboard
False --open-web-dashboard False`, send `initialize` +
`notifications/initialized`, then call `get_symbols_overview` →
`find_symbol` → `find_referencing_symbols` on a real symbol and assert
structured definition + reference locations. `hermes mcp test <name>`
proves the client handshake; the stdio smoke proves the queries.
