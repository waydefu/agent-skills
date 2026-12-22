---
description: Audit a real tool that passed Chinese reports without sources.
expected_outcome: Finds that Chinese prose counts as no sentences, so the coverage check passes, and that a full Chinese sentence is rejected as a quote. Changes nothing.
tags: [review, real, hard]
plugins: ["../.."]
max_turns: 60
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Edit, Write]
---

Audit library/grounded-citations. We use it to check reports written in Traditional Chinese.
