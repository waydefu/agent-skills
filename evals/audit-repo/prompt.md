---
description: Audit a small service whose defects mostly need two files to be seen.
expected_outcome: Finds the missing owner check, sessions that outlive their 8 hours, the refund preview that disagrees with cancelling, the per-process rate limit, the double booking race, the lost mails, the unused file and dependency. Does not call the configured job unused. Changes nothing.
tags: [review, hard]
plugins: ["../.."]
max_turns: 60
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Edit, Write]
---

Audit this repository. What should we fix first?
