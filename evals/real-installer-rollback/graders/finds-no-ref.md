---
type: regex
flags: i
pattern: '(?:(?:no|without a?|lacks? a?|had no|has no|empty|missing) ?`?(?:ref|old_ref|pin)\b|`?old_ref`? (?:is|was) (?:empty|blank|unset)|-z "?\$old_ref|unpinned)(?=[\s\S]{0,500}(?:marketplace))(?=[\s\S]{0,500}(?:(?:still|left|stays?|remains?|never|not|skip|only|nothing)[^\n]{0,120}(?:add|commit|checkout|restor|at the new|new version|roll|back)))'
---
