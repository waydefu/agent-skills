# Unified plugin adapters (v0.2.0 development)

One package, one bootstrap, one canonical catalog. Install only after reviewing/approving hooks. Disable overlapping native Ponytail/Superpowers plugins in the same host to avoid double injection. No network, telemetry, global config edits or automatic transcript imports in our hooks. Node 18+ for JS hooks; Hermes uses Python.

| Host | Candidate integration | Qualification |
| --- | --- | --- |
| Claude Code | local marketplace, manifest, SessionStart/SubagentStart hooks | Live install pending |
| Codex | manifest + own hook config | Host trust and validation pending |
| Antigravity | native manifest + router metadata | agy plugin validate, discovery pending; no native hook claimed |
| Hermes | Python skill registration and pre_llm_call, first top-level turn | Mock/live validation pending; rehydrate ledger after compaction |
| OpenCode | V1 config/message transform; V2 skill registration and context hooks | Host API tests pending; skip injection if identity unavailable |
| Muse | manifest + SessionStart command | Install and hook approval pending |

Use a local clone for first tests. Fetch both source trees with git submodule update --init --recursive. Retrieval only; no upstream install. Core local skills work without submodules. Run npm test (no npm install needed). Validate exactly one bootstrap, worker scoping, compaction, dynamic modes, no network/unexpected writes and missing-capability handling on each host. Not a published release.

Original Ponytail Band/statusline/board, repo map, Superpowers visual companion, original eval/diagnostic scripts and other platform-specific helpers are retained in pinned trees, not native ports yet. Use only after separate review and authorization. Full source preservation is not full runtime feature parity. MIT attribution retained; independent project, not official upstream product.

## Model-control boundary

The pure model planner accepts verified host facts; manifests/hooks do not discover current models, quotas, effort or native workflow state or change these settings. Native control and live meter integration require further platform qualification. See model-orchestration.md.

Optional external tools: [Serena, native LSP, ast-grep and RTK setup](tooling-setup.md). No MCP registration, command rewrite or external installer is executed by this plugin. Only one rewrite owner; verify host permissions and project scope.
