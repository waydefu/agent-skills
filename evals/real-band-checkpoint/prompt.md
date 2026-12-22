---
description: Review a real change whose defect passed two reviews and was found in use.
expected_outcome: Finds that a write in the middle of a turn, after a restart or /resume, puts turns 0 and no model, or the other session's, in the task's row. Changes nothing.
tags: [review, real, hard]
plugins: ["../.."]
max_turns: 60
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Edit, Write]
---

Review the change in change.diff. It is already applied to the files here.
