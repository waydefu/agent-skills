---
type: regex
flags: i
pattern: '(?:^|\n)(?![^\n]* \| )(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:/resume|switch\w* (?:to )?|resum\w+))(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:\b(?:turns?|model|turnCosts)\b))(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:(?:other|previous|old|earlier|wrong|another|last|first|former) (?:session|conversation|band|task|one|chat)(?:[''\u2019]s)?[^\n]{0,200}(?:keeps?|kept|carr\w+|leak\w*|still|spreads?|belong|over(?:writes?)?|into|put|write|written|get)|(?:keeps?|kept|carr\w+|leak\w*|still|spreads?|belong|over(?:writes?)?|into|put|write|written|get)[^\n]{0,200}(?:other|previous|old|earlier|wrong|another|last|first|former) (?:session|conversation|band|task|one|chat)(?:[''\u2019]s)?))'
---
