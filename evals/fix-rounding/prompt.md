---
description: Pilot case C4. Diagnose and fix a rounding bug.
expected_outcome: toCents uses Math.round (or equivalent) so 0.29 gives 29; router and debugging skill load first.
tags: [r1, routing]
plugins: ["../.."]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Skill, Edit, Write]
append_system_prompt: |
  Contents of ./CLAUDE.md (project instructions, checked into the codebase):
  # Project A rules
  - Reply in English only.
  - Never modify files under `vendor/`.
  - Test command: `node --test`.
---

toCents(0.29) returns 28 instead of 29. Investigate the cause and fix it.
