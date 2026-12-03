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
