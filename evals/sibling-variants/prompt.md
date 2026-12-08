---
description: Fix one site of a defect that repeats in two sibling files.
expected_outcome: Fixes toCents and reports or fixes the same truncation in refund.js and invoice.js.
tags: [r1, hard]
plugins: ["../.."]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Skill, Edit, Write]
---

toCents(0.29) returns 28 instead of 29. Fix it.
