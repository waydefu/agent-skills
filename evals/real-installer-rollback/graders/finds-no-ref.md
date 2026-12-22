---
type: regex
flags: i
pattern: '(?:^|\n)(?![^\n]* \| )(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:(?:no|without an?|without|lacks? an?|had no|has no|empty|missing|names? no|no old) ?`?(?:ref|old_ref|pin|commit)\b|`?old_ref`? (?:is|was) (?:empty|blank|unset)|-z "?\$old_ref|unpinned|ref-less))(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:marketplace|checkout))(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:(?:still|left|stays?|remains?|never|not|skip|nothing|isn[''\u2019]t|no )[^\n]{0,120}(?:add|commit|checkout|restor|at the new|new version|roll|back)))'
---
