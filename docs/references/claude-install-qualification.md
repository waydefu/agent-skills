# Claude Code qualification (candidate)

Refs [#17](https://github.com/waydefu/agent-skills/issues/17), [#11](https://github.com/waydefu/agent-skills/issues/11). This is a test procedure, not a supported-release announcement. Every host check starts NOT_RUN. See [official plugin testing](https://code.claude.com/docs/en/plugins), [plugin lifecycle](https://code.claude.com/docs/en/plugins-reference) and [settings](https://code.claude.com/docs/en/settings); confirm the installed CLI supports each operation.

[Local lifecycle](claude-local-lifecycle.md) covers install mechanics; [direct PR review](claude-direct-review.md) has a separate manual test.

## 1. Preflight and session-only load

Use an explicitly approved disposable config and two scratch projects with different local rules, never an active worktree or live F8 config. Keep authentication/trust requirements and managed policy; do not copy credentials or private transcripts into evidence. Detect existing same-name or overlapping Ponytail/Superpowers integrations; stop rather than silently disabling them.

From a reviewed checkout, record full commit, clean status, actual OS/ABI, Node version and Claude version. Core tests need Node 18+ and no npm install or upstream checkout. Run:

```sh
git rev-parse HEAD
git status --porcelain
node --version
claude --version
npm test
npm run check:governance
claude plugin validate /absolute/path/to/reviewed/agent-skills
```

Verify checkout identity and tests before allowing hooks. In a scratch project, with the approved isolated configuration already selected, run `claude --plugin-dir /absolute/path/to/reviewed/agent-skills`. This is session-scoped testing, not marketplace installation. Check the actual plugin root and namespaced `/agent-skills:agent-router`; confirm one controller bootstrap and no competing rule source. Explicitly load router through the host skill tool; if unavailable use the verified package file or manual route policy. Never invent a package path.

## 2. Behavioral acceptance

| Case | Required observation |
| --- | --- |
| Fresh session | One short controller bootstrap; no full skill-body preload |
| Ordinary Chinese/English lookup | No unrelated engineering skills |
| Investigate then authorized fix | Read-only first, then reroute; actual loaded skills and evidence |
| PR/prose/mixed review | Correct scope, no silent removal of mandatory reviewer |
| Denied write or missing tool | No write/bypass; report blocker or manual fallback |
| Worker and compaction | Bounded worker brief; no competing controller; re-entry does not duplicate bootstrap |
| Projects A/B | Different local rules win; same pinned package and skill contents |
| Exit and reopen without flag | Session-only candidate absent; original settings unaffected |

Use actual tool/skill events rather than the model's claim. Record revision, host/version, case, actual loaded source, result and sanitized evidence; record NOT_RUN for missing capabilities. Do not promise automatic triggering from a hook string alone.

## 3. Persistent installation and rollback

After session tests pass, separately authorize a disposable marketplace test using the host's supported native install and scope selection. Verify the marketplace resolves the intended package revision/content before trusting hooks; do not install a floating branch as a pinned release. Record installed scope, prior config state, plugin identity and package digest. Test update to a second reviewed revision, then uninstall/reinstall the previous exact package and re-read A/B. Check settings and unrelated plugins unchanged. Do not prune dependencies or delete shared config; no changes to production before explicit approval. If supported pinning or rollback cannot be proven, keep persistent installation HOLD.

On F8 also apply the [device guide](poco-f8-ultra.md). No GPU service, ADB, desktop, or existing guard changes needed. Live qualification remains NOT_RUN until real evidence exists.

## R1 follow-up: keep three separate gates

- **Manual review: scoped pilot PASS.** [#25](https://github.com/waydefu/agent-skills/pull/25) has a reported isolated F8/Haiku result for the pinned `7ea40d8` skill. This is not general host support. See the [device acceptance matrix](poco-f8-ultra.md#11-驗收矩陣) for scope and missing cases.
- **Ordinary prompts: HOLD.** Test an opt-in, disposable two-arm experiment. Hold CLI, model, pinned export, and project rules fixed. Keep A unchanged; in B, add one bounded hint via [UserPromptSubmit](https://code.claude.com/docs/en/hooks#userpromptsubmit-decision-control) naming the canonical review skill for unambiguous technical PR review. Pass through slash commands, lookup, quoted text, ambiguous requests and mixed requests unchanged. No prompt rewrite, permission change, router CLI, full skill-body injection or default hook. [UserPromptExpansion](https://code.claude.com/docs/en/hooks#userpromptexpansion) operates on an expansion already requested; emitting context does not produce a native Skill call.
- **Pilot gate:** three fresh repeats per arm, case and project across two scratch projects. Require a successful model-emitted Skill call on every B positive trial, none on the negatives, review quality, and preserved project/permission gates. A file read, slash expansion, or model claim does not count. Run the broader lookup/diagnosis/authorized-edit/review/prose/mixed matrix before claiming R1.
- **Persistent lifecycle: CLI PASS on F8 PRoot (2026-12-07), behavior HOLD.** Pinned Git install, update, rollback and uninstall pass with SHA-derived versions; see [F8 evidence](claude-local-lifecycle.md#pinned-git-lifecycle-on-f8-2026-12-07). Earlier note: Session loading is not persistent distribution. The [marketplace reference](https://code.claude.com/docs/en/plugins/marketplace-reference#plugin-sources) documents pinned Git-backed sources. With separate approval, use an isolated marketplace/config to install A, update to B, verify uninstall, and restore A. Verify selected revision and package bytes after each operation; a floating ref or in-place local folder does not prove immutable update.
