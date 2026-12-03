# Optional code navigation and output tools — 2026-12-03

No external tool is a mandatory dependency. Use existing native capabilities first; install only after user authorization. This guide is not an installer. Record exact version, source, architecture, host, scope, checksum when published, and rollback. Keep credentials out of repository configuration. Do not execute floating remote installer scripts blindly.

## Serena (optional MCP)

Official [install](https://oraios.github.io/serena/02-usage/010_installation.html), [clients](https://oraios.github.io/serena/02-usage/030_clients.html), [security](https://oraios.github.io/serena/02-usage/070_security.html), [configuration](https://oraios.github.io/serena/02-usage/050_configuration.html). Install uv from [Astral](https://docs.astral.sh/uv/getting-started/installation/). Example reviewed release pin (2.1.0, PyPI); reconfirm before installation, not a promise of latest.

```sh
uv tool install -p 3.13 'serena-agent==2.1.0'
serena init
serena --help
# In the intended checkout, after reviewing indexing scope:
serena project index
serena project health-check
```

Serena can download language backends; verify language dependencies, workspace root and actual symbol/reference results. In Termux/PRoot, verify architecture, PATH, Python/uv and language-server binary compatibility inside the same environment as the host; do not assume Android native packages work. No live Android qualification.

Claude Code local project registration (from intended checkout):
```sh
claude mcp add serena -- serena start-mcp-server --context claude-code --project "$(pwd)"
```
Or official serena setup claude-code after inspecting its configuration changes; avoid duplicate registration. Verify /mcp. Codex: serena setup codex after review, or manually merge (not replace) ~/.codex/config.toml:
```toml
[mcp_servers.serena]
startup_timeout_sec = 15
command = "serena"
args = ["start-mcp-server", "--project-from-cwd", "--context=codex"]
```
Verify /mcp and explicitly activate the correct project in the desktop app when needed. Antigravity MCP configuration (merge into existing settings):
```json
{"mcpServers":{"serena":{"command":"serena","args":["start-mcp-server","--context=antigravity"]}}}
```
Activate the intended project manually; this client does not pass cwd in the MCP configuration according to the upstream guide. A Serena server has one active project; separate stdio instances per concurrently used worktree/project, do not switch a shared server underneath workers. For Hermes/OpenCode/Muse use their actual supported MCP configuration and Serena's context list; no invented setup command or verified adapter claim.

Initially enable navigation tools only as supported; defer schema loading where supported; use minimum tool surface and project scope. No automatic approval hook, shell/REPL, cross-project access or remote server exposure by default. Serena read_only and tool exclusions are not OS sandboxing; disable REPL if not needed and enforce host sandbox permissions. Do not mirror private memories into public repos. Keep generated caches out of version control after review. One source of truth for task ledger; no duplicate onboarding. Rollback: remove/disable the exact MCP entry through host UI/CLI, restore only changed settings, then uv tool uninstall serena-agent if no longer needed. Keep other users' settings intact.

## Alternatives and routing

- Native LSP/code intelligence first when healthy: definition/references/diagnostics and supported refactoring. [Claude Code docs](https://code.claude.com/docs/en/how-claude-code-works).
- Serena for symbol-aware navigation across files when native tooling lacks required capability or tested benefit warrants it. Verify backend coverage and worktree identity; text search cannot prove exhaustive semantic references.
- [ast-grep](https://github.com/ast-grep/ast-grep) for structural code patterns, repeatable variant scans, no persistent MCP schema cost. Official install example: npm install --global @ast-grep/cli (prefer reviewed pinned version); ast-grep --version; inspect matches before any rewrite. Not equivalent to type-aware references.
- rg/git grep plus native file tools for exact strings, configs, small edits, and fallback. Verify ignore rules and full result coverage where required.
- Do not stack semantic indexers or mandate a tool on every lookup. router/tool-plan.mjs provides optional advisory selection using verified capabilities; it does not probe or install tools.

## RTK (optional CLI preview)

Latest stable observed 2026-12-03: v1.3.0 (2026-11-30); older tests are not current-version qualification. [Releases](https://github.com/rtk-ai/rtk/releases), [installation](https://github.com/rtk-ai/rtk/blob/develop/INSTALL.md), [README](https://github.com/rtk-ai/rtk). Choose reviewed matching OSS release asset; confirm checksum if available and exact binary identity (there are unrelated RTK packages). Use the official OSS installation path, e.g. brew install rtk-ai/tap/rtk-oss where supported. Verify rtk --version and rtk gain. Start explicit commands only; do not install global rewrite hooks initially. Compare git status with rtk git status in a disposable repository; check original exit, raw output, and semantic completeness. Never run write/destructive commands twice for comparison.

If locally qualified and user approves, inspect rtk init --help and dry-run for target client. Official examples: rtk init -g (Claude), rtk init -g --codex, rtk init -g --opencode, rtk init --agent hermes, rtk init --agent antigravity (rules file rather than equivalent hook). Review changes before applying. Do not stack rewrite hooks or turn on API proxy, community pipelines, model routing, telemetry, or credential forwarding; newer RTK includes optional separately licensed BUSL proxy and pipelines that can send data to models. CLI-only evaluation is separate. Disable/remove the exact hook/rule/plugin and restore changed settings for rollback. Consult version-specific raw bypass (current docs mention rtk bypass); ordinary original command in an unmodified environment remains the fallback.

Use only on qualified noncritical summaries with separately retained original evidence and original exit code. No compression for failed diagnostics, security review, release/CI/gate evidence, machine-readable output, patches or completeness claims. Existing evidence-view helper only selects exact-line projections; it does not validate arbitrary RTK transformation or retain raw files itself. A raw recovery requirement cannot be satisfied by rerunning side-effectful commands. If original capture is unavailable, use raw from the start. For benchmark and community findings see [research](../research/serena-rtk-evidence.md).
