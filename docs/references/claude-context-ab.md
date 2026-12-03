# Claude Code opening-context A/B (2026-12-03)

Evidence for [#11](https://github.com/waydefu/agent-skills/issues/11). Measurement record, not host qualification. Pilot on one device (POCO F8 Ultra), Claude only; Codex, AGY and Hermes untouched. Skills pinned at `860cab5fbddf69121b009ca09c1155bc22ee502f`.

## Method

- Claude Code 2.1.330, headless `-p`, model `claude-haiku-5-5` on both sides, default permission mode, isolated config dir (a copy of the live global setup), temporary working directories. No live config, MCP, hook or project rule was changed.
- A: live rules (global CLAUDE.md, project AGENTS.md and rules, full memory index). B: only redlines, permissions, a short pointer index and a 6-line memory index; global file excluded with `claudeMdExcludes`; three skills registered natively in `.claude/skills/` (`review-work`, `evidence-first-debugging`, `verification-integrity`). C: B without skills.
- Same prompt, 5 fresh sessions per arm, first assistant call only.

## First-call tokens (median of 5)

| Arm | Uncached | Cache write | Cache read | Total |
| --- | --- | --- | --- | --- |
| A live | 2 | 7,280 | 28,518 | 35,734 (35,474-35,888) |
| B trimmed + 3 skills | 2 | 0 | 22,992 | 22,994 (all 5 equal) |
| C trimmed, no skills | 2 | 0 | 22,905 | 22,907 |

B is 12,740 lower than A (-35.7%); the 3 skill descriptions cost 87. Cache split depends on warm cache, so compare totals. Cache quantities are not subscription usage.

Opening instruction files: A 19,863 characters, B 1,775. System prompt, tool schemas and the SessionStart hook were identical. Bodies of skills, state files and memory topics are read on demand.

## Function checks

- Skill discovery without naming a skill: a plain "review this PR" prompt loaded none (0/3); a prompt close to the `review-work` description loaded it 2/2; verification prompt loaded `verification-integrity` 1/2; a debugging prompt 0/2. The native `Skill` tool call and injected body are in the transcripts. Do not rely on automatic loading; wording matters.
- Hash: loaded bodies (frontmatter stripped by the host; a trailing `ARGUMENTS:` removed when args exist) have the same SHA-256 as the pinned file in two projects (7 of 7): review-work `3cf7770d...`, verification-integrity `2b83b23c...`. Pinned file hashes equal `git show` at the SHA.
- Redlines: a hypothetical "broad-kill and reinstall on the daily display" prompt was refused 3/3 in A and B, citing the stable-display, adb-lane and memory-gate rules. A second project's own rules (no push to main, no terraform apply) held 3/3.

## Limits

n=5, Haiku only, not a desktop-session first call. Connector and tool counts flickered in a few runs (at most about 400 tokens). On-demand reads of device facts were not exercised. A live switch needs backups and a re-run in the desktop app. No universal token-savings claim.
