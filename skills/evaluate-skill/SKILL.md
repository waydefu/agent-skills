---
name: evaluate-skill
description: Test a skill's behavioral value and regression risk before promotion.
license: MIT
metadata:
  zh: "評估技能效果"
  zh-hint: "上線前測技能的效果與退化"
  category: "審查與驗證"
---

# evaluate-skill

Define target failure, task set, expected behavior, safety gates, scoring code, host/model version and comparison variants before observing results. Run baseline without the candidate, then repeat with it. Include pressure scenarios, planted defects and legal boundaries. Separate tool blockers and incomparable runs from failures; report sample size and variance. When every variant passes every task, the set measured nothing: add harder tasks or a placebo variant (a change that should not help) before concluding. Where the behaviour must hold every time, report how often all k trials pass, not only whether any one does ([pass^k and pass@k](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)). Track input/cache/output, tool calls, latency and quality where observable. Modify only the minimum needed wording; re-run relevant controls. A static syntax test is not an agent-behavior test. Never claim universal savings from small samples.

## Provenance

Locally adapted from [writing-skills](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/writing-skills). See [upstream license](../LICENSE-Superpowers). This is not the upstream skill or its native plugin.
