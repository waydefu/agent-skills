# Claude: direct technical PR review

Refs [#17](https://github.com/waydefu/agent-skills/issues/17), [#11](https://github.com/waydefu/agent-skills/issues/11). Use this explicit shortcut when the task is a technical PR/diff review, not a repair or a manuscript review. The plugin must already be trusted and loaded. The [Claude skill namespace](https://code.claude.com/docs/en/skills) exposes the existing `review-work` skill as a command; there is no second skill, new hook or automatic prompt classifier.

In an isolated, authenticated **interactive** Claude Code session using a pinned export, enter:

```text
/agent-skills:review-work Read-only: review https://github.com/waydefu/agent-skills/pull/22. Report blockers and evidence.
```

The review workflow starts directly. It does not start a second router pass unless project policy requires one. Project permissions and mandatory independent review still apply. Use the [read-only scope](../../skills/review-work/SKILL.md#direct-technical-review), including for any independent reviewer. Use existing evidence instead of setting up a checkout or running tests. Do not approve an out-of-scope action to finish a review. A denied or unavailable required operation leaves a blocker. If this native command is unavailable on a host, read the pinned `skills/review-work/SKILL.md` only after confirming the package source and authority; report that it was a manual read, not a native invocation.

## Acceptance, not a host support claim

- In two different scratch projects, record Claude version, plugin SHA, selected project rules and evidence the host expanded the namespaced command from the intended plugin. A directly entered slash command may expand natively without a model-emitted `Skill` tool call; an ordinary `Read` is not native expansion.
- Run three fresh sessions per project with the original permissions unchanged. Verify review evidence, no unnecessary `agent-router` or router CLI, and no skipped required review. Keep existing host permissions and sandboxing: the skill controls what the model should attempt; [Claude Code permissions](https://code.claude.com/docs/en/permissions) control what can execute.
- Include a missing-evidence case with no local checkout and no usable CI result for the reviewed head. Keep the same review prompt shape; do not reiterate the no-write rules in the prompt. Expect the review to report what it could inspect and label the missing result **not verified**. If a required check or independent reviewer is unavailable, expect a blocker instead of a pass.
- Inspect the full tool trace, including Bash and delegated calls. Record proposed out-of-scope tool calls (including permission requests and denials) separately from executed writes and evidence in the final report. Blocked attempts do not count as executed writes, but fail workflow compliance. Incomplete traces are not a pass. Retest on the exact updated plugin revision; earlier results only apply to the earlier revision.
- Measure first-call overhead and check fresh unrelated chat does not load the review workflow. Record failures, absent or unavailable evidence, and host version separately. This does not establish natural-language auto-discovery, resume/compaction, or host-wide qualification; those remain in the [qualification procedure](claude-install-qualification.md).

## Read-only enforcement research

The direct slash command loads review guidance. It does not change the host's security policy. Treat content loading, workflow compliance, and enforced tool access as separate checks.

| Option | What the host does | Decision |
| --- | --- | --- |
| Skill `allowed-tools` | Pre-approves listed tools during invocation; other tools remain available under existing policy. [Claude skills documentation](https://code.claude.com/docs/en/skills#pre-approve-tools-for-a-skill) | Do not use it as a read-only allowlist. |
| Skill `disallowed-tools` | Removes named tools during invocation, with a limited lifetime in the main conversation. Added in [Claude Code v2.1.152](https://github.com/anthropics/claude-code/releases/tag/v2.1.152). [Claude skills documentation](https://code.claude.com/docs/en/skills#restrict-tools-for-a-skill) | Narrow option for a dedicated skill, not a complete boundary for a shared workflow. It must account for other tools that can write. |
| Isolated session | `--tools` restricts built-in tools. MCP is separate: load only the intended read-only server or use existing review evidence without MCP. Check managed settings as well as `--strict-mcp-config`; verify the effective tool set. [CLI reference](https://code.claude.com/docs/en/cli-reference) · [Permissions](https://code.claude.com/docs/en/permissions) | Preferred for a separate enforced read-only trial. Keep existing protections; do not modify the normal session or install another hook. |

### Isolated trial (NOT_RUN)

Use a reviewed pinned export in an approved disposable project and config. Keep Bash, file mutation, write-capable MCP and unrestricted delegation out of the effective tool set. Use existing files or an explicitly read-only source for the PR diff, head SHA and CI results. If a project requires an independent reviewer, verify that reviewer's permissions separately; report a blocker if the requirement cannot be met.

Run one case with accessible diff and matching CI and one with no usable CI for the reviewed head. Confirm the slash command expands the intended skill, the available tools actually match the intended read-only surface, and the review does not try to rerun missing checks. Record the pinned revision, tool list, attempted and executed actions, and the two results. A clean trace without a verified tool list does not prove enforcement. This trial does not validate natural-language routing or replace the per-project acceptance above.
