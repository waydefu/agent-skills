---
name: design-and-plan
description: Resolve material design decisions and plan nontrivial engineering work.
license: MIT
metadata:
  zh: "設計與規劃"
  zh-hint: "先定下重要的設計決策，再規劃較大的工程工作"
  category: "規劃"
---

# design-and-plan

Read relevant existing authority and code before asking. When the plan depends on an external fact (a standard, regulation, platform or tool behaviour, a version), check the current official source first with no-guess-search; model memory and another model's answer are leads, not evidence. An already-specified simple change does not need a separate design ritual. For material unknowns, explain options and tradeoffs, confirm decisions requiring user approval, then record scope, non-goals, interfaces, constraints and acceptance criteria. Reuse approved requirements; do not ask for approval twice. Break nontrivial work into independently verifiable tasks with affected files, dependencies, expected behavior and tests. Prefer existing components and standards. Avoid speculative abstractions and large code dumps. Use execute-plan once the plan is authorized.

For domain or architecture changes consult [architecture reference](../../docs/references/architecture.md). Slice work vertically into usable, testable behavior with explicit blocking dependencies; use router/task-graph.mjs to validate the dependency graph. Layers are scheduling candidates only; check shared state and writer ownership before dispatch. For a broad incompatible migration use safe-migration instead of forcing vertical slices. Feasibility spikes produce an answer, not automatically production code. Source: [Matt ticket decomposition](https://github.com/mattpocock/skills/blob/fe3b143d813e0d9f0b22531e4e4c5f239745d643/skills/engineering/to-tickets/SKILL.md).

## Provenance

Locally adapted from [brainstorming](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/brainstorming), [writing-plans](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/writing-plans). See [upstream license](../LICENSE-Superpowers). This is not the upstream skill or its native plugin.
