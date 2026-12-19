# Unified plugin adapters (v0.2.0 development)

One package, one bootstrap, one canonical catalog. Install only after reviewing and approving hooks. If another integration owns the same bootstrap, report the overlap and stop. Disable it only with explicit owner approval. Our hooks do not use the network, transmit telemetry, edit global config or import transcripts (the task band's update button is the one exception: it downloads only when a person presses it, see [Task band](#task-band)); the Claude Code [task band](#task-band) writes a local ledger, as described there. Node 18+ for JS hooks; Hermes uses Python.

| Host | Candidate integration | Qualification |
| --- | --- | --- |
| Claude Code | local marketplace, manifest, SessionStart/SubagentStart hooks | Live install pending; [qualification procedure](references/claude-install-qualification.md) |
| Codex | manifest + own hook config | Host trust and validation pending |
| Antigravity | native manifest + router metadata | agy plugin validate, discovery pending; no native hook claimed |
| Hermes | Python skill registration and pre_llm_call, first top-level turn | [Installed; first turn, resume, compaction and subagents checked on v0.23.6](#hermes-install) |
| OpenCode | V1 config/message transform; V2 skill registration and context hooks | Host API tests pending; skip injection if identity unavailable |

Use a reviewed, pinned checkout for first tests. Run `npm test`; core does not need npm install or upstream submodules. Retrieve upstream sources only for approved comparisons; do not install upstream plugins. This is not a published release.

## Hermes install

Install from the `hermes` branch, pinned to a commit:

```sh
hermes plugins install waydefu/agent-skills --ref "$(git ls-remote https://github.com/waydefu/agent-skills refs/heads/hermes | cut -f1)" --enable
```

The package includes the plugin manifest, Python adapter, bootstrap, skills, license and an explicit [allowlist](../scripts/hermes-package.sh) of local router files and Markdown references. Without Node use [manual routing](dynamic-routing.md#manual-fallback-without-node-or-network). The optional library, evaluation fixtures, examples, tests, upstream code and task band remain outside this package. From a committed source checkout, `sh scripts/hermes-package.sh --tree-only` builds a local Git tree without fetching or publishing. Run `python3 -B tests/hermes-adapter.test.py` to check the isolated tree, not the surrounding source directory.

For release, [a workflow](../.github/workflows/hermes-package.yml) appends a commit after every change on `main` and never rewrites the branch, so a pinned SHA stays fetchable. Hermes's install scanner blocks the full repository with an unoverridable dangerous verdict: `library/` and `evals/` hold curl-with-token and config-copy examples. The earlier package scanned safe in the recorded pilot. Recheck the scanner and host on each candidate before claiming live qualification. `--ref` takes only a full commit SHA, and Hermes ignores branch names in URLs.

Checked on F8 with Hermes v0.23.6 in a throwaway profile (2026-12-08): the install scanned safe, `hermes plugins doctor` passed import and registration with one hook, and a one-shot first turn stored the bootstrap in the first user message. Follow-up checks in the same setup, read from the profile's `state.db`:

- **Resume:** a second turn after `--resume` stored no second copy; the bootstrap stays in the first user message.
- **Compaction:** `/compress` folded 18 messages into 6 and kept that first message verbatim, because Hermes protects the first three non-system messages (`compression.protect_first_n: 3`). With `protect_first_n: 0` the bootstrap would be summarized away; the hook does not re-inject, so start a fresh session.
- **Subagents:** a `delegate_task` child (`platform` `subagent`, with a parent session) got no bootstrap. Hermes has no worker brief.

Remove with `hermes plugins remove agent-skills`.

## Task band

In Claude Code (terminal and desktop app, 2.1.290 or later) the plugin draws a compact single row above the prompt. Read-only status sits on the left: session cost (`本次花費`), agent work time with a status light (`Claude 已工作`, yellow while Claude works and gray when idle), and actionable alerts only when needed (a likely duplicate new function, a removed or renamed function with remaining callers, failed tests, or stale tests after a code edit). Tokens and turns live in the task board and the copied summary, and code reuse in the copied summary only, rather than crowding the row. The right side holds the level button (`精簡：<level>`), `技能` and `⋯`. Panels open above the row one at a time, so the row and pressed button stay put; each button opens its own panel and closes it again. `⋯` opens the tools (Copy task summary, Task board, Update skills) and `技能` opens every skill in `skills/` grouped by a single category picker (remembered across sessions), in Traditional Chinese. Every panel is cards that follow the width the host gives (on the F8, 30 to 162 columns across portrait, landscape and either or both sidebars, always 12 rows; read it with `/task-band size`): as many cards a line as fit at seven Chinese characters of hint a line, five at most, sharing the whole width; more cards turn pages of equal size. A panel's cards have one or two hint lines, whichever its narrowest card needs; hints are written to fit two, which `npm test` checks. A suggested skill is marked with a dot. Pressing a runnable skill fills `/agent-skills:<id>` into the prompt box without sending it (preserving any draft text); non-runnable skills (`invoke: "none"`) are dimmed and cannot be pressed. Names, hints and categories live in each `SKILL.md`'s `metadata` (`zh`, `zh-hint`, `category`, optional `invoke: "none"`) and `node scripts/build-catalog.mjs` generates `hooks/band/catalog.ts`; `npm test` fails when the two disagree. Update skills (in tools) runs `~/.local/state/agent-skills/install-claude.sh --check` and shows the change; a second press within ten minutes starts the background install with the exact previewed SHA. Check last-update.log for completion. Older installers that only report a short SHA need a manual update. That copy is written by `scripts/install-claude.sh`, the one-step install (pinned to a full commit; `--switch` also disables upstream Ponytail and moves `~/.claude/skills/agent-router` aside, with a backup; `scripts/uninstall-claude.sh` reverses it). Task board opens a local page of every task; Copy task summary puts the task on the clipboard as Markdown. `/task-band off` hides it and `/task-band on` brings it back; with no argument it switches. `/task-band size` reports the columns and rows the host gave the band at each recent draw, to check a layout against a real device. The band, its replies and the board page are in Traditional Chinese (Taiwan); the command and level names stay in English.

The Ponytail level is the router's per-task choice by default. The level button opens the `auto`/`off`/`lite`/`full`/`ultra` cards above the row, and `/task-mode <level>` does the same where the band is hidden; `/task-mode` alone shows it. A change reaches the model as a short note sent with the next request, so a click costs no turn; a new thread or a compaction also carries the set level in its system prompt. The router takes it as `mode` until auto. The level stays with the conversation through resume and fork; `/clear` returns to auto. While upstream Ponytail is enabled, `/task-mode` changes nothing and says so. If that note cannot be sent, the choice is undone and the band says the level is not yet synced; choosing the same level again retries.

It is a port of Ponytail 5.3.2's band (MIT). Differences: levels default to the router's choice instead of a global level; no webhook, so nothing leaves the machine; no `import` of past sessions. The ledger stays at `~/.config/ponytail/band/`, so a Ponytail board keeps its history. While upstream Ponytail is enabled this band stands down: it draws nothing and writes no ledger row, so the two never write the same rows. Disable upstream Ponytail to use this one. Turning off `ledger` skips automatic recording. With Node on PATH, recording takes an exclusive lock (`<project>.csv.lock`) and replaces the CSV atomically in the same directory; a lock older than 30 seconds is left by a writer that died (a live write takes milliseconds), and the next writer clears it with its staged `next`, so at most that writer's last row is lost. Without Node, recording writes the CSV through the host file API with no lock, as before. Read errors leave the old CSV intact: an existing CSV that cannot be read is never started over. The board is derived from CSV and can be rebuilt with the board button.

### Compact controls and local routing preview

The band uses the body columns and maximum rows supplied by the host after sidebars and keyboard layout. Narrower than one card (19 columns on the desktop, 20 in a terminal) or under 10 rows (12 below 76 columns, where the row wraps) every panel is a plain paged list of buttons instead of cards. A single remaining menu row uses inline previous/next controls. The browser board switches table layout using the list container width, even on a large display.

The plugin fixture redraws one open menu in both terminal and desktop, across portrait (48 columns, 16 rows), landscape (108, 6) and external (200, 24) with neither, left, right and both sidebars. The browser fixture varies the remaining viewport on 430×932, 932×430, 1920×1080 and 2560×1440 screens. These are synthetic dimensions. Device qualification must separately check actual host resizing, text scaling, focus and pointer targets when moving a window between displays.
Select 技能 for the catalog or use `/task-skill 除錯` or `/task-skill review` to search names and IDs. Returning to the category picker clears search. The alert count opens details. Unknown costs and inconclusive test runs are marked separately. Chart legend filters affect the chart alone. Sharing follows project and period.

Use `/task-route {"kind":"ci","writes":false,"risk":"high","size":"single","budget":"normal"}` to run the local advisory router on explicit facts. Use no argument to inspect the current suggestion or `clear` to discard it. The preview is scoped to the current session and turn, replaced on re-route and cleared on a new task, level change or session switch. The level preference applies to the preview. A recommendation never confirms execution or grants dispatch. Only provide non-sensitive facts. The band does not monitor other CLI calls.

When the caller supplies [execution resources](model-orchestration.md), the summary shows the router's resource status and tier caps. GPU owns the device measurements and tier policy. No sensor access, F8 settings changes or device-specific defaults are added. See [F8 qualification](references/poco-f8-ultra.md) for separate Native, PRoot and Cloud evidence.

`npm test` includes pure metrics and concurrent ledger tests on Node 22.13+. With Playwright and Chromium already available, run `node tests/board.browser.cjs` on Node 22.18+ (set CHROMIUM for a system executable).

`npm test` fails, instead of skipping, when `CI` is set and Node is older than 22.13, so the helper tests cannot pass without running. It also runs the installer pinned to one commit against a stand-in `claude` and a local repository.

`claude plugin test .` runs `tests/band.test.tsx` and `tests/band-reliability.test.tsx`; CI does not run them, since they need the Claude Code CLI. The update button applies the commit its check showed (`--ref <full SHA>`); a preview older than 10 minutes, a closed panel or a failed check is not consent to install. The install runs detached and its log ends with `install-exit: <code>`; the next check shows how the last one ended. A duplicate-function alert is re-checked against the file at every turn end.

## Recording requests

`tools/fake-api.mjs` shows what Claude Code actually sends the model, for checks a plugin test cannot make (what a thread resends, what a subagent receives, what survives resume, `/clear` or compaction). It runs a local stand-in for the Messages API that logs every request body with credentials redacted, and drives `claude -p` in stream-json mode, one turn per `-m`, waiting for each result. The child runs in a scratch `HOME`, `XDG_CONFIG_HOME` and `CLAUDE_CONFIG_DIR` with the calling session's `CLAUDE_CODE_*` and `ANTHROPIC_*` variables removed, so no real ledger, config or session marker is written, and no account or cost is involved.

```sh
node tools/fake-api.mjs --out /tmp/rec --find "The person set the Ponytail" \
  -m "hello one" -m "/task-mode lite" -m "hello two" -- --plugin-dir .
```

It prints the session id, then one line per model request saying whether each `--find` text is in the system prompt and in the messages. `--rules <file.json>` scripts replies (`[{ "when": "spawn", "tool": { "name": "Agent", "input": { ... } } }]` makes the stand-in call a tool when the last user text contains "spawn"); `-- --resume <session>` continues a recorded session from the same `--out` (each run starts a fresh `requests.jsonl`). The replies are fixed, so it checks plumbing, never model behavior.

## Scoping worker injection

By default the SubagentStart hook injects the short worker brief into every subagent. To limit it to some agent types, set `AGENT_SKILLS_SUBAGENT_MATCHER` to a regex tested against the subagent's `agent_type`, for example in the `env` block of Claude Code settings. It is unanchored and case-insensitive; plugin agents report types like `plugin:name`. Unset injects everywhere and does not read hook input. An invalid regex, a missing or unreadable `agent_type`, input that does not arrive within 1 s, or a regex that runs longer than 100 ms all fall back to injecting. The controller bootstrap is never filtered. The contract matches upstream Ponytail's `PONYTAIL_SUBAGENT_MATCHER`, so an existing value can be reused, for example `implementer|general-purpose|^claude$|workflow` keeps the brief away from read-only scout and reviewer agents.

For each host, record the commit and host version. Check that the effective context contains one controller after startup, resume and compaction, and that workers receive a bounded brief without a second controller. Use sanitized host evidence, not model claims. A repeated hook event does not by itself prove duplicate context; mark unobservable states NOT_RUN. Verify modes, missing capabilities, no unexpected network or writes, removal and rollback before claiming host support.

Original Ponytail statusline, band import, repo map, Superpowers visual companion, original eval/diagnostic scripts and other platform-specific helpers are retained in pinned trees, not native ports yet. Use only after separate review and authorization. Full source preservation is not full runtime feature parity. MIT attribution retained; independent project, not official upstream product.

## Model-control boundary

The pure model planner accepts verified host facts; manifests/hooks do not discover current models, quotas, effort or native workflow state or change these settings. Native control and live meter integration require further platform qualification. See model-orchestration.md.

Optional external tools: [Serena, native LSP, ast-grep and RTK setup](tooling-setup.md). No MCP registration, command rewrite or external installer is executed by this plugin. Only one rewrite owner; verify host permissions and project scope.

## OpenCode explicit opt-in

The package entrypoint is index.js; the implementation lives under adapters/opencode, outside automatic .opencode/plugins discovery. Merely opening this repository must not install/activate its own plugin. For a disposable qualification workspace, review the exact checkout, then configure the absolute local package directory in the host plugin list (V1 plugin; V2 plugins). Do not copy the JS file or install both discovery mechanisms. The combined default export follows the documented V1 server/V2 setup contract; older V1 versions may require function exports, so support is not claimed without testing. Remove the explicit config entry to roll back. The V2 transform preserves existing skill IDs; unknown session identity skips injection. Mock tests do not prove native loading. Current official reference: https://opencode.ai/docs/build/plugins/server/ and pinned Superpowers source at 22f0b463e7a5e579904dd6211a520321035526f7.
