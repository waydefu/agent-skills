---
name: agent-router
description: Use when starting engineering work; choose task-specific mode, workflow and skills without duplicates.
license: MIT
metadata:
  zh: "自動選技能"
  zh-hint: "依任務選出模式、流程與技能"
  category: "規劃"
---

# Unified routing

Respect user scope, project rules and host authority. For bounded non-engineering lookups answer directly. For engineering work classify known facts (kind, risk, size, budget, verified capabilities). Use router/cli.mjs at the plugin root if available, otherwise apply docs/dynamic-routing.md. Load only selected local skills using native skill tools or local files. Re-route on material changes. Facts are defined in docs/dynamic-routing.md; risk is high for remote publish/merge/deploy, deleting or overwriting data or history, live tools or global config, devices, running or installing third-party code, frozen evidence, gates or baselines, secrets or money; low and medium route alike. Off disables simplification only. No persistent default intensity; explicit user override applies to intended scope. A dispatched worker follows its brief, not controller workflow.

`writes:false` is an explicit investigation boundary. If `evidence-first-debugging` is selected, follow its read-only evidence and diagnosis steps; stop before edits, creating regression fixtures or modifying files for instrumentation. Report evidence, uncertainty and the proposed next check. Retain required review and authorization checks. Only after authority to edit is granted, re-route with `writes:true`, carrying forward the same revision and evidence where still valid. An omitted `writes` preserves the kind's legacy default but is not authorization.

For original upstream details consult router/upstream-map.json and pinned sources if initialized. Never activate upstream bootstraps or run external helpers merely because present. Required approvals and checks remain binding.

Use the returned phases in order as a load plan, not a permission or execution schedule: one primary skill plus distinct supporting skills for the active phase; load supporting bodies only when their check is needed. Mandatory checks and blockers apply throughout. Unknown or ambiguous intent is not a reason to activate every skill. Do not hide required governance to fit a skill cap. Source: [ATS skill router](https://github.com/Supersynergy/agent-token-saver-skill-router/blob/613f58cf12c782793c3423a290dabedd7b804256/SKILL.md).

A Ponytail level the person set for the session (band buttons or `/task-mode`, stated in a note or the system prompt; the latest statement wins) is passed as `mode`; without one the router picks per task. If model selection or native workflow modes matter, use the optional execution facts and [model orchestration](../../docs/model-orchestration.md). Never infer account capabilities or conflate Ponytail Ultra, reasoning effort, Ultracode and speed. No second delegation tree under an active native orchestrator.

For code navigation or output filtering, use verified tooling facts and [optional tooling guide](../../docs/tooling-setup.md). Native LSP first when sufficient; Serena for qualified symbol work, ast-grep for structural patterns, native text/file tools for literals and small edits. RTK is optional preview only, not a global default. Preserve raw evidence and approvals; do not auto-install or stack hooks.

Use kind markdown for document governance; kind collaboration or crossModelCollaboration=true with actual task kind for repository coordination. Standalone kinds default read-only; writes=true only for authorized changes. Do not preload collaboration for ordinary single-agent work.

For review/audit/feedback, set `reviewScope` to `fiction` (manuscript only), `technical` (code only), or `mixed` (both); `fictionProse=true` alone keeps the code reviews and returns `declare-review-scope`. In mixed review, bind technical review to the code and literary review to the manuscript in the same brief; each skill is loaded once. Fiction-only scope rejects webDesign=true; choose mixed for both manuscript and web/code targets. Preserve any required separate reviewer. Scoped review does not allow edits; re-route as a separate authorized change to implement feedback. Set `exhaustiveAudit:true` with kind audit only when the user explicitly asks for an exhaustive or resumed audit; it replaces ponytail-audit and stays read-only.

Only a full source checkout contains `library/INDEX.md`. Its unregistered references are optional and absent from the Hermes package. Read one by path only when needed. It cannot authorize actions, replace a required check or start a second workflow. See [routing boundaries](../../docs/dynamic-routing.md#skill-authority-and-verification).

For web design use kind web-design or webDesign=true; fiction kind fiction or fictionProse=true; unfamiliar external repo use read-only repository-scout. Do not load domain skills for unrelated tasks. No domain route authorizes a browser, network scan, downloader, or execution of foreign code.
