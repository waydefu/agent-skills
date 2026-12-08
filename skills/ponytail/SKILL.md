---
name: ponytail
description: Apply the router-selected implementation simplification level.
license: MIT
metadata:
  zh: "精簡程度"
  zh-hint: "路由器自動選的精簡程度；要改就按上方「精簡程度」按鈕"
  category: "精簡模式"
  invoke: "none"
---

# Task-specific complexity control

Read affected code, callers, tests, data flows and required behavior. Choose first sufficient solution: omit unrequested extras; reuse project components; standard library/native features; existing dependencies; smallest readable complete implementation. Avoid speculative abstractions, wrappers and configuration. Preserve validation, error handling, accessibility, security, integrity, tests and user requirements. Fix root cause once and preserve connected behavior.

- Off: no simplification policy.
- Lite: implement requested scope; mention a materially smaller viable option if useful.
- Full: prefer smallest complete maintainable design; remove only proven redundancy.
- Ultra: challenge unnecessary requirements before building; never remove required scope/protections without authorization.

Use selected mode, not upstream fixed default. Test risky logic, record deliberate limitations as shortcut comments with upgrade triggers, report unverified items and risks. Source: Ponytail ebd8654c2c627f721eb8f9c0d1bd4090a29f9e10; full original preserved at upstream/ponytail. MIT notice ../LICENSE-Ponytail.
