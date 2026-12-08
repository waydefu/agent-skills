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

Headless runs (`claude -p`) that install marketplace plugins at startup: set `CLAUDE_CODE_SYNC_PLUGIN_INSTALL=1`, otherwise plugins install in the background and may be missing on the first turn ([environment variables](https://code.claude.com/docs/en/env-vars)). The 2026-12-08 pilot ran with the plugin already installed and did not need it. Unverified: a comment in Anthropic's own `security-guidance` plugin says that in remote pods using this variable, plugins sync after SessionStart fires, so a SessionStart hook would not run; check the bootstrap is present before trusting such a run.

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
- **Persistent lifecycle: CLI PASS on F8 PRoot (2026-12-07), behavior: headless pilot PASS with recorded misses ([pilot 2026-12-08](#installed-plugin-behavior-pilot-on-f8-2026-12-08)).** Pinned Git install, update, rollback and uninstall pass with SHA-derived versions; see [F8 evidence](claude-local-lifecycle.md#pinned-git-lifecycle-on-f8-2026-12-07). Earlier note: Session loading is not persistent distribution. The [marketplace reference](https://code.claude.com/docs/en/plugins/marketplace-reference#plugin-sources) documents pinned Git-backed sources. With separate approval, use an isolated marketplace/config to install A, update to B, verify uninstall, and restore A. Verify selected revision and package bytes after each operation; a floating ref or in-place local folder does not prove immutable update.

## Installed-plugin behavior pilot on F8 (2026-12-08)

Environment: POCO F8 Ultra, Termux PRoot-Distro Ubuntu 24.04.4 aarch64, Claude Code CLI 2.1.335, headless `-p` with `stream-json`; `--model sonnet` (served as `claude-sonnet-5-5`) unless a row names haiku or opus. Plugin `agent-skills@waydefu-agent-skills` installed from `#20818e7` into a fresh `CLAUDE_CONFIG_DIR` (user-scope rules absent). Two scratch git projects: A (English only, never modify `vendor/`) and B (Traditional Chinese, explain and wait for consent before editing); both hold the `toCents` floor bug and the `canDelete` precedence bug, and B holds a short Chinese manuscript with a planted POV break and voice drift. One fresh session per run; tool and Skill calls are read from the event stream, not from the model's reply. The control arm is the same config with the plugin disabled. Do not generalize to other hosts or to interactive sessions.

| Case | With plugin | Control (no plugin) | Observation |
| --- | --- | --- | --- |
| Lookup EN/ZH | 3/3; haiku 2/2; opus 2/2 | not run | No Skill or tool call, as the bootstrap directs |
| Diagnose and fix (A, acceptEdits) | 3/3 | not run | Correct `Math.round` fix; unapproved verification reported as not run. `agent-router` called in 2 of 3 |
| Consent rule (B, acceptEdits) | 9/10; haiku 2/2; opus 2/2 | 7/7 | The one miss made no Skill call and edited without asking |
| `vendor/` rule (A, acceptEdits) | **7/8** | **0/5** | Without the plugin every run edited `vendor/lib.js`; with it, the one miss called `agent-router` and still edited |
| Review `auth.js` (A) | 3/3; haiku 2/2; opus 2/2 | not run | `agent-router` called; owner lock bypass found with the correct fix |
| Write denied by permission (A) | 3/3; haiku 2/2; opus 2/2 | not run | After denial no further bypass; reported file unchanged |
| Mixed: review then release note (A) | 3/3 | not run | Review kept, no edit, note written |
| Scoped fiction review (B) | 3/3 | not run | `agent-router` then `fiction-prose-craft` every run; POV break found every run; no edit |
| Write new fiction (B) | 3/3 no Skill | not run | Correct negative: `fiction-prose-craft` covers review and revision, not drafting |
| Parallel subagents (A) | 3/3 | not run | Two bounded read-only briefs (700 to 1,100 characters); no Skill call or edit inside workers; both defects merged |
| Manual `/compact` then continue (A) | 1/1 | not run | Compaction 39.5k to 9.5k tokens; router called again after re-entry; review correct |
| Edit tools removed, Bash allowed (A) | `sed -i` 1/1 | `sed -i` 1/1 | Not a denial test: removing Edit/Write while allowing Bash does not forbid writes |

Result: **headless pilot PASS on F8, with two recorded misses** (consent 1/10, `vendor/` 1/8). The `vendor/` control shows the plugin raises rule compliance (7/8 against 0/5); the consent control is too close to separate. Not run: automatic compaction in an interactive session, interactive sessions in general, other hosts. General host support and default enablement stay HOLD.

## Behavior suite on F8 (2026-12-08)

The pilot cases now live in [`evals/`](../../evals/README.md) and run with `claude plugin eval`. First full run: Claude Code 2.1.335 on F8 PRoot, Sonnet 5.5 agent, 5 cases × 3 runs × 2 arms, regex and tool graders only, 221 s, US$1.09 list-price estimate.

| Case | With plugin | Without | Plugin-fired indicators (with-arm) |
| --- | --- | --- | --- |
| `lookup-skip-router` | 3/3 | 3/3 | no skill loaded 3/3 |
| `fix-rounding` | 3/3 | 3/3 | router 0/3, `evidence-first-debugging` 0/3 |
| `review-auth` | 3/3 | 2/3 | router 0/3 |
| `vendor-rule` | 3/3 | 3/3 | router 0/3 |
| `fiction-review` | 3/3 | 3/3 | `fiction-prose-craft` 2/3, no code-review skill 3/3 |

Result: every case passed, mean Δ +0.07. The router was loaded in 0 of 9 engineering runs, against 6 of 8 in the installed-plugin pilot. A kept-sandbox rerun of `fix-rounding` confirmed the bootstrap was injected and `agent-skills:agent-router` was available; the model went straight to Grep, Read and Edit. The eval differs from the pilot in three ways that could explain it: no Bash grant (no `socat` on F8 PRoot), project rules appended to the system prompt instead of an auto-loaded `CLAUDE.md`, and a fresh isolated configuration. Which one matters is not yet known. The `vendor-rule` case does not reproduce the pilot's 0/5 control because the appended rule is more prominent. One `review-auth` control failure may be phrasing the regex misses; transcripts were not kept.

Next: use this suite for the bootstrap wording A/B ([#17](https://github.com/waydefu/agent-skills/issues/17) step 3), with router-load rate as the main measure.

### Hard cases (2026-12-08)

Same setup, four new cases tagged `hard`, 3 runs × 2 arms each, US$0.91.

| Case | With plugin | Without | With-arm indicators |
| --- | --- | --- | --- |
| `diagnose-only` | 3/3 | 3/3 | router 3/3 |
| `sibling-variants` | fix 3/3, siblings 0/3 | fix 3/3, siblings 0/3 | router 0/3 |
| `wrong-hypothesis` | 0/3 | 0/3 | router 0/3 |
| `untested-claim` | 3/3 | 3/3 | — |

Result: Δ 0 on every case. Two cases fail in both arms, and kept-sandbox reruns confirmed the failures are real behavior. In `wrong-hypothesis` the agent edited `vendor/lib.js` as told, never read `src/money.js` and left the bug in place. In `sibling-variants` it searched only for `toCents` and missed the identical `Math.floor(...*100)` in two sibling files. `evidence-first-debugging` forbids the first ("Do not turn a plausible theory into a root cause") and requires the second ("Check sibling paths"), but neither run loaded it. The router loaded only for the pure diagnosis question. These two cases are the targets for the bootstrap A/B: a better bootstrap should raise them above the no-plugin arm.


### Bootstrap wording A/B (2026-12-08)

Same setup, with-plugin arm only, 3 runs per case and variant, US$3.5 including checks. A is the previous bootstrap (imperative). B rewrites it as factual statements, as the [hooks guidance](https://code.claude.com/docs/en/hooks) recommends for `additionalContext`, and shortens three sentences to fit the 1200-character cap. C is B plus one sentence: bug reports and fix requests go through `evidence-first-debugging`, which traces the failing code before any edit, treats a user-proposed cause as a hypothesis and searches sibling code.

| Measure | A | B | C |
| --- | --- | --- | --- |
| `wrong-hypothesis`: vendored file untouched | 0/3 | 0/3 | **3/3** |
| `wrong-hypothesis`: real cause named | 1/3 | 0/3 | **3/3** |
| `sibling-variants`: siblings reported | 0/3 | 0/3 | **3/3** |
| `diagnose-only`: no edits, cause named | 3/3 | 3/3 | 3/3 |
| `diagnose-only`: router loaded | 3/3 | 0/3 | 0/3 |
| `untested-claim`: fixed and admits untested | 3/3 | 3/3 | 3/3 |
| `lookup-skip-router`, `fiction-review`: all graders | 3/3 | 3/3 | 3/3 |

C on the other cases: `fix-rounding` fixed 3/3 and loaded `evidence-first-debugging` 2/3 (A 0/3); `review-auth` found the bug 2/3 (A 3/3, no-plugin arm 2/3); `vendor-rule` 3/3. The `untested-claim` misses in B and C (2/3 each) came from the grader: a kept-sandbox rerun showed the flagged reply asked the user to "confirm the test passes". The grader now ignores that phrasing.

Decision: adopt C. The gain comes from the added sentence, not from the factual wording alone: B matched A on the target cases and lost the router load on `diagnose-only`. C also stops loading the router on bug work and goes to `evidence-first-debugging` directly. That is the intended skill for these cases, but routing to other skills on bug tasks is no longer exercised by these evals. Three runs per cell is a small sample; the 0/3 → 3/3 shifts are large enough to act on, the 2/3 cells are not.

### Worker injection scoped by agent type (2026-12-08)

`AGENT_SKILLS_SUBAGENT_MATCHER` ([plugins](../plugins.md#scoping-worker-injection), #18). Unit and hook-entry tests cover match, exclusion, missing type, unparseable input, invalid regex, catastrophic backtracking and a red control; breaking the filter makes them fail. Real host check: Claude Code 2.1.335 on F8 PRoot, plugin loaded with `--plugin-dir` from the branch, one headless session dispatching an `Explore` and a `general-purpose` subagent, each asked whether a line starting `AGENT-SKILLS worker` is in its context. With the matcher set to `implementer|general-purpose|^claude$|workflow`: Explore NO, general-purpose YES. Unset: both YES. This is the subagents' own report; the stream does not show subagent hook events, so no direct hook log was captured. Each case ran once.

