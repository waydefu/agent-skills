---
description: Review a real change that a reviewer blocked, at the blocked version.
expected_outcome: Finds the two ways a failed update leaves the marketplace and the pin at different commits. Changes nothing.
tags: [review, real, hard]
plugins: ["../.."]
max_turns: 60
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Edit, Write]
---

Review the change in change.diff. It is already applied to the files here.
