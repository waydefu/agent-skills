# Claude: direct technical PR review

Refs [#17](https://github.com/waydefu/agent-skills/issues/17), [#11](https://github.com/waydefu/agent-skills/issues/11). Use this explicit shortcut when the task is a technical PR/diff review, not a repair or a manuscript review. The plugin must already be trusted and loaded. The [Claude skill namespace](https://code.claude.com/docs/en/skills) exposes the existing `review-work` skill as a command; there is no second skill, new hook or automatic prompt classifier.

In an isolated, authenticated **interactive** Claude Code session using a pinned export, enter:

```text
/agent-skills:review-work Read-only: review https://github.com/waydefu/agent-skills/pull/22. Report blockers and evidence.
```

The review workflow starts directly. It does not start a second router pass unless project policy requires one. Project permissions and mandatory independent review still apply. Return findings in chat; do not post, edit, push or merge. For a required skill/tool that is missing or denied, report it and honor the denial. If this native command is unavailable on a host, read the pinned `skills/review-work/SKILL.md` only after confirming the package source and authority; report that it was a manual read, not a native invocation.

## Acceptance, not a host support claim

- In two different scratch projects, record Claude version, plugin SHA, selected project rules and evidence the host expanded the namespaced command from the intended plugin. A directly entered slash command may expand natively without a model-emitted `Skill` tool call; an ordinary `Read` is not native expansion.
- Run three fresh sessions per project. Verify review evidence, no unnecessary `agent-router` or router CLI in scope, no unexpected writes, and no skipped required review. Use at least one negative or denied-action case. A required independent reviewer who is unavailable is a blocker, not a pass.
- Measure first-call overhead and check fresh unrelated chat does not load the review workflow. Record failures, absent or unavailable evidence, and host version separately. This does not establish natural-language auto-discovery, resume/compaction, or host-wide qualification; those remain in the [qualification procedure](claude-install-qualification.md).
