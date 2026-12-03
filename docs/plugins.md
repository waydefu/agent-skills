# Unified plugin adapters (v0.2.0 development)

One package, one bootstrap, one canonical catalog. Install only after reviewing and approving hooks. If another integration owns the same bootstrap, report the overlap and stop. Disable it only with explicit owner approval. Our hooks do not use the network, transmit telemetry, edit global config or import transcripts. Node 18+ for JS hooks; Hermes uses Python.

| Host | Candidate integration | Qualification |
| --- | --- | --- |
| Claude Code | local marketplace, manifest, SessionStart/SubagentStart hooks | Live install pending; [qualification procedure](references/claude-install-qualification.md) |
| Codex | manifest + own hook config | Host trust and validation pending |
| Antigravity | native manifest + router metadata | agy plugin validate, discovery pending; no native hook claimed |
| Hermes | Python skill registration and pre_llm_call, first top-level turn | Mock/live validation pending; rehydrate ledger after compaction |
| OpenCode | V1 config/message transform; V2 skill registration and context hooks | Host API tests pending; skip injection if identity unavailable |
| Muse | manifest + SessionStart command | Install and hook approval pending |

Use a reviewed, pinned checkout for first tests. Run `npm test`; core does not need npm install or upstream submodules. Retrieve upstream sources only for approved comparisons; do not install upstream plugins. This is not a published release.

For each host, record the commit and host version. Check that the effective context contains one controller after startup, resume and compaction, and that workers receive a bounded brief without a second controller. Use sanitized host evidence, not model claims. A repeated hook event does not by itself prove duplicate context; mark unobservable states NOT_RUN. Verify modes, missing capabilities, no unexpected network or writes, removal and rollback before claiming host support.

Original Ponytail Band/statusline/board, repo map, Superpowers visual companion, original eval/diagnostic scripts and other platform-specific helpers are retained in pinned trees, not native ports yet. Use only after separate review and authorization. Full source preservation is not full runtime feature parity. MIT attribution retained; independent project, not official upstream product.

## Model-control boundary

The pure model planner accepts verified host facts; manifests/hooks do not discover current models, quotas, effort or native workflow state or change these settings. Native control and live meter integration require further platform qualification. See model-orchestration.md.

Optional external tools: [Serena, native LSP, ast-grep and RTK setup](tooling-setup.md). No MCP registration, command rewrite or external installer is executed by this plugin. Only one rewrite owner; verify host permissions and project scope.

## OpenCode explicit opt-in

The package entrypoint is index.js; the implementation lives under adapters/opencode, outside automatic .opencode/plugins discovery. Merely opening this repository must not install/activate its own plugin. For a disposable qualification workspace, review the exact checkout, then configure the absolute local package directory in the host plugin list (V1 plugin; V2 plugins). Do not copy the JS file or install both discovery mechanisms. The combined default export follows the documented V1 server/V2 setup contract; older V1 versions may require function exports, so support is not claimed without testing. Remove the explicit config entry to roll back. The V2 transform preserves existing skill IDs; unknown session identity skips injection. Mock tests do not prove native loading. Current official reference: https://opencode.ai/docs/build/plugins/server/ and pinned Superpowers source at 22f0b463e7a5e579904dd6211a520321035526f7.
