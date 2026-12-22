# Portable skills

Load the matching SKILL.md only after deciding the task needs it. All five source instruction bodies are preserved from [GPU at 9376bc3](https://github.com/waydefu/GPU/tree/9376bc3da56e583efc2a06cb7dda2045c8a1b111/skills/portable). [MIT notice](LICENSE-GPU).

| Skill | Trigger |
| --- | --- |
| [safe-git-ci-discipline](safe-git-ci-discipline/SKILL.md) | Repository write, commit, PR, CI failure or shared worktree |
| [evidence-first-debugging](evidence-first-debugging/SKILL.md) | Bug, crash, regression, timeout or unresolved defect |
| [no-guess-search](no-guess-search/SKILL.md) | Uncertain external API/version or an unproven next step |
| [evidence-first-gate-test-design](evidence-first-gate-test-design/SKILL.md) | Gate, oracle, asynchronous ordering or fault-injection design |
| [verification-integrity](verification-integrity/SKILL.md) | CI, artifact, deployment, runtime or benchmark verdict |

See [routing](../docs/dynamic-routing.md) for portability and precedence. These are guidance files, not installed plugins. A source reference to a local memory or device is optional and must not be treated as available in another environment. Do not load all five automatically or duplicate equivalent Superpowers/Ponytail workflows.

## Integrated Superpowers adaptations

| Skill | Trigger |
| --- | --- |
| [design-and-plan](design-and-plan/SKILL.md) | Nontrivial design or implementation plan |
| [execute-plan](execute-plan/SKILL.md) | Authorized multi-step implementation |
| [review-work](review-work/SKILL.md) | Review coordination or feedback |
| [evaluate-skill](evaluate-skill/SKILL.md) | Skill authoring/evaluation |
| [diagnose-session](diagnose-session/SKILL.md) | Authorized session investigation |

These are local adaptations, not verbatim upstream skills. `design-and-plan` and `execute-plan` were rewritten as our own workflows on 2026-12-22 ([open comparison](../evals/README.md#open-comparison-planning-skills-2026-12-22)); upstream is credited for ideas only. [MIT notice](LICENSE-Superpowers). GPU remains primary for debugging/verification/Git. Ponytail is primary for technical review; review-work adds orchestration and spec checks without duplicating review.

## Provenance

| File | Original Git blob (before compatibility normalization) |
| --- | --- |
| evidence-first-gate-test-design/SKILL.md | `4d7046061180da9272e63269614962e2e94d81a1` |
| verification-integrity/SKILL.md | `db162a6f364642cf1bda4f0cac92c4c5a38a88fb` |
| safe-git-ci-discipline/SKILL.md | `45a52cf440c91b3fc9aee48fe33ef709e5b4e25a` |
| evidence-first-debugging/SKILL.md | `5be86b1ca6adb4a5ca394a763389e0f798f1ac69` |
| no-guess-search/SKILL.md | `17bd5b14f0d7c57bc5d7307d3d598c98df252059` |

## Unified plugin catalog

Four Ponytail command skills are local canonical entries; `ponytail-gain`, `ponytail-help` and `ponytail-band` were removed on 2026-12-15 after no session loaded them in a month (the task band shows usage itself). agent-router is the single bootstrap entry, not a task-route capability. ../router/upstream-map.json maps all 15 upstream Superpowers skills and both source pins. Upstream helpers remain references, not duplicate runtime registrations.

## Peer additions

- [variant-analysis](variant-analysis/SKILL.md): confirmed root cause, sibling defects.
- [safe-migration](safe-migration/SKILL.md): staged compatibility and rollback.
- Existing planning, execution and review skills now link to on-demand architecture, property-testing and deep-review references. No additional bootstrap.

## Exhaustive audit

- [exhaustive-audit](exhaustive-audit/SKILL.md): explicitly requested, read-only, coverage-tracked and resumable whole-repository audit (`exhaustiveAudit:true`). Reuses ponytail-audit criteria, deep review, variant-analysis and verification-integrity; ponytail-audit stays the quick path.

## Repository governance

- [repository-governance-bootstrap](repository-governance-bootstrap/SKILL.md): set up, audit, upgrade or simplify governance for a solo public or private repository. Portable SOP, public/private guide, issue guide, templates and non-destructive planners; administrative changes require separate approval.

- [markdown-governance](markdown-governance/SKILL.md): document authority, lifecycle, scoped rules and indexes.
- [repository-agent-collaboration](repository-agent-collaboration/SKILL.md): cross-model ownership, isolated writers, handoff and integration.

GPU frontmatter is normalized for the Agent Skills specification: version/author/platforms and related_skills become string metadata. Original pinned source paths, blob hashes and adaptation notes are in the registry. Instruction bodies are unchanged unless the registry adaptation note records a local revision. CI parses actual YAML and validates allowed keys, name, description and metadata types.

## Domain skills

- [web-design-engineering](web-design-engineering/SKILL.md): visual direction, UI/UX, motion and rendered acceptance.
- [fiction-prose-craft](fiction-prose-craft/SKILL.md): Chinese fiction expression, voice, continuity and optional pure text checks.
- [repository-scout](repository-scout/SKILL.md): read-only external repository evaluation.

No new hooks, launchers, browsers, network scans or dependencies. See [source pins](../research/domain-skills.md).
