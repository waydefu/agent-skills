---
name: variant-analysis
description: After a root cause is confirmed, investigate related defects without treating textual matches as proof.
license: MIT
metadata:
  zh: "找同類缺陷"
  zh-hint: "確認根因後，找出同一類的其他缺陷"
  category: "除錯"
---

# Variant analysis

Use GPU evidence-first-debugging first. Establish the known failing site and semantic cause. Define exact search and expansion axes; search the original shape first to calibrate, then vary one dimension at a time (callers, types, wrappers, input boundaries). Log query, scope, count and candidate evidence. For each candidate classify confirmed, safe or unresolved by reading actual input flow, guards and observable consequences. Stop when new searches do not add useful candidates; disclose incomplete scans. Fix only authorized confirmed instances and prove regressions. For a defect family consider a shared invariant or targeted rule; no blanket textual replacements. Do not claim the family is closed with unresolved cases.

## Sources
- [HundredBillion/dmi_superpowers / skills/variant-analysis/SKILL.md](https://github.com/HundredBillion/dmi_superpowers/blob/f1a0c48ffbf9bbfeb9abf30144064ae1cb74afc7/skills/variant-analysis/SKILL.md)
Original local synthesis; see research/peer-integrations.md for provenance and limits.
