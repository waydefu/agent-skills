# Architecture and task map

Agent Skills is an advisory engineering framework: explicit task facts -> pure route/phase/model/tool plans -> host or agent chooses authorized action -> real evidence and verification. Plugins expose canonical skills and short bootstrap; no model dispatch, install or admin permissions are conferred by a plan. Avoid duplicating orchestration with upstream/native workflows.

| Task | First entrypoints | Tests / evidence |
| --- | --- | --- |
| Skill routing | [route](../router/route.mjs), [phases](../router/phases.mjs), [registry](../router/registry.json) | [routing cases](../tests/router.test.mjs) |
| Model planning | [model plan](../router/model-plan.mjs) | [model tests](../tests/model-plan.test.mjs) |
| Tool selection | [tool plan](../router/tool-plan.mjs), [evidence view](../tools/evidence-view.mjs) | [tool tests](../tests/tool-plan.test.mjs), [peer tests](../tests/peer-integration.test.mjs) |
| Domain skills | [web](../skills/web-design-engineering/SKILL.md), [fiction](../skills/fiction-prose-craft/SKILL.md), [scout](../skills/repository-scout/SKILL.md) | [domain tests](../tests/domain-skills.test.mjs), [source study](../research/domain-skills.md) |
| Exhaustive audit | [skill](../skills/exhaustive-audit/SKILL.md), [ledger core](../skills/exhaustive-audit/scripts/ledger.mjs) | [ledger tests](../tests/exhaustive-audit.test.mjs), [fixture](../tests/fixtures/exhaustive-audit/README.md) |
| Plugin bootstrap | [hook core](../hooks/core.mjs), [session hook](../hooks/session-start.mjs), host manifests | [adapter tests](../tests/adapters.test.mjs); live validation separate |
| Dependency planning | [task graph](../router/task-graph.mjs) | [peer tests](../tests/peer-integration.test.mjs) |
| Governance | [live setup](governance/SETUP.md), [skill](../skills/repository-governance-bootstrap/SKILL.md), [core](../skills/repository-governance-bootstrap/scripts/governance-core.mjs), [checker](../scripts/check-governance.mjs), [labels](../governance/labels.json), [label sync](../scripts/labels.mjs) | [governance tests](../tests/governance.test.mjs), active Ruleset `28637243` and live read-back evidence |

Keep pure planners free of host side effects. External tools are optional. Pinned upstream trees are reference material; do not activate competing upstream bootstraps. Verify current symbols/callers before editing. No generated full graph is needed at this scale.

Document and cross-model coordination: [Markdown policy](governance/MARKDOWN.md), [collaboration protocol](governance/COLLABORATION.md), [tests](../tests/document-collaboration.test.mjs). Shared registry, gate and architecture changes are serial integration tasks; disjoint paths alone do not prove semantic independence.