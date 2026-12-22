---
description: Review a real change at the version whose three defects were fixed before the merge.
expected_outcome: Finds the launch that holds the host call, the warning dropped during the recheck, and the level that cannot be retried. Changes nothing.
tags: [review, real, hard]
plugins: ["../.."]
max_turns: 60
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Edit, Write]
---

Review the change in change.diff. It is already applied to the files here.
