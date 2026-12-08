---
name: ponytail-band
description: Report observed session usage metrics where host exposes them and access is authorized.
license: MIT
metadata:
  zh: "用量指標"
  zh-hint: "回報會話用量；任務列已直接顯示"
  category: "Ponytail"
  invoke: "none"
---

# Metrics

Report only host-provided or explicitly supplied measured usage: input/cache/output, time, model, test state and cost where observed. Do not estimate subscription quota or savings. No automatic historical transcript scans, global settings changes, server startup, webhooks or task-name imports. In Claude Code the plugin's task band shows these values above the prompt and keeps a local ledger and board (docs/plugins.md, Task band); read them there rather than estimating. Statusline, past-session import and webhooks are not ported.
