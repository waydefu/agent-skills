# Claude local lifecycle evidence

2026-12-03, Linux x86-64, real Claude Code 2.1.330, Node 24.22.3. Disposable configuration with no credentials. [Full qualification procedure](claude-install-qualification.md) is the acceptance authority. This record does not qualify interactive use, a remote release or F8.

Snapshots: A = `7ed5f3c3a336bc222ec1bb00bb4881374ada9c97`; B = clean Git merge tree of A and qualification candidate `e5276d6d1b7e499d4ab3200d3cc742cc9fa970ab`. B tree: `ce5204b16dd0c876241a4e5957f7a8205351f6c4`. These are the snapshots used for the observations, not an assertion about later commits.

| Operation | Observed result |
| --- | --- |
| Host validation B candidate | PASS with warnings; namespaced catalog (26 skills) and two hook declarations recognized. Catalog icon and marketplace description warnings do not alter the local result. |
| Isolated local install A | PASS; explicit user scope inside disposable config; installed list and selected bootstrap/router file bytes matched. |
| In-place local-folder update | Not a pinned upgrade. Updating after changing the source folder reported nothing to update because the host reads the folder. The cached bootstrap still contained A while the folder contained B. Do not interpret cache alone as the active source. |
| A → B → A using separate exports | PASS for CLI install mechanics: uninstall, verify empty list, remove/re-add the intended local marketplace, install from the other snapshot, compare bootstrap/router bytes. Bootstrap SHA-256 prefixes A `2d9e7f4e4d99`, B `eec3c3ea1c08`, rollback A `2d9e7f4e4d99`. This does not prove an in-place upgrade or loaded model context. |
| Real prompt, skill call, project rules, resume/compact and denial | HOLD: the isolated model request returned `Not logged in · Please run /login`. No prompt routing or session-context behavior was observed. |

## Repeat without live settings

1. Verify the full source SHA and export that exact tree with `git archive` into a fresh, empty directory. Use distinct export paths for A/B and record selected file digests. Do not point to a moving worktree, edit installed source folders, or trust unchanged version text.
2. In an explicitly approved disposable Claude config, run the host validator if supported. Use the local path with `claude plugin marketplace add`; install `agent-skills@waydefu-agent-skills` with an explicit scope. Inspect `plugin list --json` for the enabled plugin and its actual source folder. Keep unrelated plugins and settings unchanged.
3. For a local-folder rollback, remove only this sandbox plugin and marketplace; reinstall from the earlier untouched export. Verify source and selected cached bytes. For a remote release, separately prove immutable source pinning and a native update; a local-folder test is not sufficient.
4. In an authenticated isolated session, observe the actual loaded router/skill, denied write, A/B project rules, and effective bootstrap counts after startup/resume/compaction. Do not retain raw transcripts. Only then change the host support status.

Official [plugin CLI](https://code.claude.com/docs/en/plugins/cli-reference) and [loading precedence](https://code.claude.com/docs/en/plugins/loading).
