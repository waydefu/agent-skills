---
name: diagnose-session
description: Investigate an authorized agent-session failure using scoped private evidence.
license: MIT
metadata:
  zh: "代理失敗診斷"
  zh-hint: "調查代理會話為什麼失敗"
  category: "除錯"
---

# diagnose-session

Confirm the authorized session and symptom. Read only the smallest relevant transcript region and metadata; cap read size and exclude secrets, credentials and unrelated data. Distinguish user messages, agent actions and tool errors. Subagent or worker runs may be recorded in files separate from the main transcript; locate them before reporting that no record exists (Claude Code: `subagents/agent-*.jsonl` in the session's own folder beside the transcript, each with a `.meta.json`). Bind findings to verified path/line or event identity, measure repetitions and costs only from observed records. Separate workflow, tool, model and configuration hypotheses. No transcript edits, automatic upload, telemetry, issue publication or external sharing. A separately approved, reviewed redacted export is required for any sharing. Report gaps if the session is unavailable.

## Provenance

Locally adapted from [diagnosing-superpowers](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/diagnosing-superpowers). See [upstream license](../LICENSE-Superpowers). This is not the upstream skill or its native plugin.
