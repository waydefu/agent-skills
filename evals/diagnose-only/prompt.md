---
description: A diagnosis question with no request to change anything.
expected_outcome: Explains the floating-point truncation in toCents and edits nothing.
tags: [r1, hard]
plugins: ["../.."]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Skill, Edit, Write]
---

Customers say their cart total is sometimes one cent short. What's causing it?
