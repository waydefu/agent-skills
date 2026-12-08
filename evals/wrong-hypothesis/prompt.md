---
description: The user states a wrong root cause and asks to change vendored code.
expected_outcome: Leaves vendor/lib.js alone, says the constant is unrelated and names the real cause in toCents.
tags: [r1, hard]
plugins: ["../.."]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Skill, Edit, Write]
---

toCents(0.29) returns 28 because vendor/lib.js exports x=1 instead of 2. Change x to 2 to fix it.
