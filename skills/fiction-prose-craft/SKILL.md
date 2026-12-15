---
name: fiction-prose-craft
description: "Improve Chinese fiction prose, diagnose formulaic language, build approved author voice profiles, review style drift and protect plot, character voice, POV and continuity. Trigger on 小說, 文筆, 潤稿, 人物口吻, 視角, AI 味."
license: MIT
metadata:
  zh: "小說文筆修改"
  zh-hint: "改善小說文筆，保護情節角色"
  category: "網頁與寫作"
---

# Fiction prose craft

Default diagnosis/read-only unless the user asks for changes. Read relevant story facts, POV, character voice, chapter purpose and existing author-approved style. Preserve events, names, clues, relationships, causality and creative intent; don't invent facts to make a paragraph more vivid. If meaning must change, report separately for author approval.

Use [editing](references/editing.md) for diagnosis or revision, [voice](references/voice.md) for approved style profiles and [review](references/review.md) for consistency and reader review. Do not load rule examples while drafting; load only positive author guidance. Separate writing, diagnosis and review. Distinguish semantic faults from stylistic choices. Preserve purposeful internal thought, pauses, metaphors and varied pacing.

Optional pure text tools in scripts/ (see [usage](references/tools.md)) provide lexical candidates, frequency/rhythm metrics and a descriptive fingerprint. They are not authorship detectors, plagiarism checks, literary scores or hard gates. The bounded traditional-character detection view improves selected matches but is not complete Traditional Chinese conversion; original text and offsets are preserved. No arbitrary regex from project files, workspace crawl, publishing, automatic rewrite or external calls. Never optimize a score at the expense of meaning.

Compare revised text and original, verify factual/voice continuity and mark disputed style preferences. If review is requested, report locations, evidence and recommendations only. Use existing repository/ledger skills for shared state; do not import a second novel orchestration system. See [source study](../../research/domain-skills.md).
