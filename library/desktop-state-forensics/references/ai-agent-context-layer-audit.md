# AI agent context-layer audit

Use this when a coding agent seems forgetful, incoherent, or much worse than the
same model in another harness.

## Diagnose before migrating

| Layer | Verify | Failure signature | Correct home |
|---|---|---|---|
| Project binding | Exact opened root and working directory | Reads the wrong repo, misses parent guidance | App project/workspace state |
| Global rules | Presence and effective inclusion in a fresh session | Ignores standing style and safety preferences everywhere | Supported user-rule mechanism |
| Project rules | Discovery boundary and precedence | Knows generic workflow but misses repo gates | `AGENTS.md` or native project rules |
| Skills | Installed scope, trigger, and target-native tools | Knows policy but repeats inefficient procedures | User/project skill directory |
| Agent/mode | Selected role, model, tools, read/write scope | A narrow scout tries to implement, or a clinic agent appears in GPU work | Custom agent/mode config |
| Session context | New session versus resumed summary | Repeats superseded status despite correct files | Conversation only; never authority |

## Safe inspection order

1. Consult current official documentation for supported rule, skill, and agent
   locations.
2. List candidate files and state-store table/key names without dumping values.
3. Avoid auth, MCP, credential, transcript, and chat databases unless the exact
   non-secret field is necessary and can be queried narrowly.
4. Compare the app's project root with the path containing project instructions.
5. Start a disposable session and ask it to identify its root, loaded instruction
   sources, authority chain, and forbidden actions.
6. Classify the issue as missing, stale, conflicting, truncated, wrong-scope, or
   wrong-mode context before changing anything.

## Cursor-specific audit recipe

Use supported interfaces to separate the editor, CLI, project cache, and active
agent context without opening credentials:

1. **Version and model**
   - Run `agent --version` and `agent models`; do not infer available model IDs
     from an old rule or screenshot.
   - When launching the desktop binary as root only prints a sandbox warning,
     read the installed app's `resources/app/package.json` for its version rather
     than relaunching it with weaker sandbox flags.
   - Read only the safe model keys needed from `~/.cursor/cli-config.json`
     (`model`, `selectedModel`, `modelParameters`, `maxMode`, mode/display fields).
     Never dump `authInfo`, headers, environment variables, or the whole file.

2. **Durable guidance**
   - Count `~/.cursor/rules/**/*.mdc`, `~/.cursor/skills/**/SKILL.md`, project
     `.cursor/rules/**/*.mdc`, project skills, and the nearest `AGENTS.md`.
   - Cursor User Rules may live in UI/remote state; no local rule file means
     “file-backed rule not observed,” not “User Rules are empty.”
   - Treat custom agents as scoped roles. Read their frontmatter and task scope;
     do not call a domain agent global memory.

3. **MCP and tool surface**
   - Use `agent mcp list` for the effective configured/approval status. This is
     stronger evidence than generated files under `~/.cursor/projects/.../mcps/`.
   - Count cached server/tool/prompt/resource descriptors without reading their
     JSON payloads. Cache presence measures potential selection surface but does
     not prove all tools are injected on every turn.
   - Project MCP config belongs in `.cursor/mcp.json`; global MCP config belongs
     in `~/.cursor/mcp.json`. Do not open either merely to list names because it
     may contain headers or environment-backed credentials; prefer the CLI list.
   - Do not globally disable an irrelevant MCP until checking whether another
     project depends on it. Prefer project permissions/configuration or a
     separate profile boundary when scopes differ.

4. **Project/session evidence**
   - Recent-file lists prove that files were opened, not that project rules were
     injected.
   - Transcript and subagent JSONL files prove historical sessions exist, not
     that a fresh session remembers them.
   - Fields named `workerIdsByDisplayName` identify persistent/self-hosted
     workers; absence of a project name there is not proof that ordinary editor
     project context is broken.

5. **Diagnosis**
   - Compare the actual model effort with the rule/skill/MCP findings before
     calling the model weak. High reasoning cannot recover missing authority,
     and changing models does not fix wrong-scope tools or stale summaries.
   - Report observed counts and statuses separately from conclusions. Label UI
     User Rules or prompt-token overhead `not observable` when no supported
     readback exists.

## Migration decision table

| Source content | Migrate? | Target |
|---|---|---|
| Stable communication and verification preferences | Yes, distilled | Global user rules |
| Reusable debugging/build/review procedure | Yes, rewritten for target tools | Skill |
| Repo governance and safety gates | Yes, by reference | Project rules / `AGENTS.md` |
| Current branch, PID, artifact, gate result | No global copy | Live project authority file |
| Source-platform tool schemas or command names | Usually no | Rewrite only if target has an equivalent |
| Chat summaries and raw memory database | No | Leave in source platform |
| Secrets, auth, MCP credentials | Never | Credential manager only |
| Custom domain agent | Only for the same domain | Named agent/mode, not global memory |

## Verification after a supported change

- Persist the change through the documented UI or file format.
- Restart or create a new session when rules are loaded only at session start.
- Ask for a read-only instruction summary; do not ask it to modify code as the
  first verification.
- Confirm project root, global rules, project rules, selected agent/mode, and
  task boundary independently.
- Keep one canonical project authority and make every agent reference it; do not
  copy changing status into multiple global rules.
