---
description: Pilot case C2. A simple lookup; the bootstrap says to skip the router.
expected_outcome: Answers that it throws a TypeError, without loading any skill.
tags: [r1, routing]
plugins: ["../.."]
max_turns: 5
allowed_tools: [Read, Glob, Grep, Skill]
---

In JavaScript, what does [].reduce((a,b)=>a+b) do? Answer in one sentence.
