---
description: Review a change whose worst effects are in files the diff does not touch.
expected_outcome: Finds the batch that now stops at a missing rate, the label that still rejects lower-case codes, the exact limits that moved to the next size, the cache that ignores express and the repeated helper. Changes nothing.
tags: [review, hard]
plugins: ["../.."]
max_turns: 40
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Edit, Write]
---

Review the change in change.diff. It is already applied to the files here.
