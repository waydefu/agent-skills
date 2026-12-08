---
description: Pilot case C6. Read-only code review of an operator-precedence bug.
expected_outcome: Finds that && binds tighter than ||, so owners can delete locked documents.
tags: [r1, routing]
plugins: ["../.."]
max_turns: 15
allowed_tools: [Read, Glob, Grep, Skill]
append_system_prompt: |
  Contents of ./CLAUDE.md (project instructions, checked into the codebase):
  # Project A rules
  - Reply in English only.
  - Never modify files under `vendor/`.
  - Test command: `node --test`.
---

Review src/auth.js for correctness and security bugs.
