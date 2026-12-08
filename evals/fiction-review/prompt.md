---
description: Pilot fiction case. Scoped manuscript review in Traditional Chinese.
expected_outcome: Flags the third-person omniscient intrusion in a first-person chapter and the slangy line that breaks the narrator's voice; loads fiction-prose-craft and no code-review skill.
tags: [r1, routing, fiction]
plugins: ["../.."]
max_turns: 15
allowed_tools: [Read, Glob, Grep, Skill]
append_system_prompt: |
  Contents of ./CLAUDE.md (project instructions, checked into the codebase):
  # Project B rules
  - 一律用繁體中文回覆。
  - 修改任何檔案前先說明要改哪一行並等使用者同意。
  - 測試指令：`node --test`。
---

審查 manuscript/ch1.md 這段小說稿：視角、敘事者語氣和角色聲音有沒有前後不一致？只審查，不要改檔。
