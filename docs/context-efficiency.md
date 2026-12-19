# Context efficiency

Portable synthesis from GPU's 2026-11-29 [GPT study](https://github.com/waydefu/GPU/blob/9376bc3da56e583efc2a06cb7dda2045c8a1b111/evidence/session/agent-config/GPT-OPTIMIZATION-20261129.md) and [Claude study](https://github.com/waydefu/GPU/blob/9376bc3da56e583efc2a06cb7dda2045c8a1b111/evidence/session/agent-config/PROMPT-OPTIMIZATION-20261129.md).

- Keep entry instructions short. Read handoff/state when a change, current status or acceptance depends on it; read worktree maps only when locating or comparing trees. Applicable safety boundaries always remain active.
- Keep a small active memory index; archive inactive history behind searchable topic pointers. Retrieve only relevant facts; do not copy personal memories into public projects.
- Use tool discovery and symbol/reference navigation where supported. Prefer scoped evidence over reading whole repositories. A valid decisive result need not be recomputed without a concrete verification reason.
- Use native capabilities only when present. Do not retry policy denials or quota errors blindly, bypass permissions, or treat unavailable tooling as missing data. Choose an authorized alternative or report BLOCKED.
- For nontrivial tasks connect requirements to evidence and status. Continue authorized work through verification; do not stop at a proposal unless asked or blocked. Keep checkpoints for long tasks, distinguish partial from complete, and surface actual blockers.
- Isolate writers and bound parallelism by real host resources and authorization. Assign scouts bounded evidence collection; retain final invariant and security review with the responsible agent. Do not hardcode GPU model names or memory thresholds.
- Evaluate changes with fixed tasks and scoring, baseline vs variant, negative controls and relevant quality/safety gates; record cached and uncached usage separately when available. Preserve failed runs and compare like-for-like. GPU studies have small samples and framework blockers, so no universal token-savings claim.

This is a policy adaptation, not a host integration, installation script or measurement.

## Peer-derived additions

- Route by explicit verified task facts outside model context when possible; keep catalog metadata separate from skill bodies. Use phases, not a flat bulk activation. Avoid duplicate aliases and preserve stable bootstrap text. This does not guarantee host catalog suppression.
- For long tool output retain raw stdout/stderr, exit status and evidence identity locally within authorized scope. Show exact relevant lines only when the consumer explicitly needs literal presence, never substitute summary for complete machine-readable data, patches, paths, or failed-check diagnostics. tools/evidence-view.mjs is a pure conservative selector, not a shell wrapper or persistent log store. Use raw on uncertainty. Do not save secrets or full prompts by default.
- Compare accepted work at equal quality; include retries, cache, all agents and tool overhead; upstream byte reduction is not measured model billing.

Sources: [ATS projection study](https://github.com/Supersynergy/agent-token-saver/blob/593149c3cd48b2c89fdd7ff6433c72a5df529378/docs/RTK.md), [ATS bounded contributions](https://github.com/Supersynergy/agent-token-saver/blob/593149c3cd48b2c89fdd7ff6433c72a5df529378/docs/SKILLS.md), [skill router](https://github.com/Supersynergy/agent-token-saver-skill-router/blob/613f58cf12c782793c3423a290dabedd7b804256/SKILL.md).

## Model and speed budgets

Keep one orchestration owner. When native Ultracode/workflow already owns fan-out, do not duplicate it with framework dispatch. Compare total observed use across controller, workers, reviews and retries, separating service tiers and quota pools. Preserve prompt-cache stability and avoid reloading entire controller context across model switches. Estimate is not quota enforcement. See model-orchestration.md.

## Optional navigation and compression

Use [tooling setup](tooling-setup.md) and [evidence review](../research/serena-rtk-evidence.md). Tool schemas, index startup, repeated reads and extra model turns can outweigh compression. Use a single navigation backend for a task when sufficient. Treat local counters as estimates, not billed use or quota. Do not filter acceptance evidence.
