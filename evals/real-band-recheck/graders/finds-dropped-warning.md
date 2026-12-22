---
type: regex
flags: i
pattern: '(?:^|\n)(?![^\n]* \| )(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:dupe|duplicate|warning))(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:\b(?:new|added|adds|appears?|arriv\w+|recorded|raised|another|appended|written)\b[^\n]{0,200}(?:thrown|throws|drop|\blos[et]|remov|delet|disappear|discard|vanish|filter|wip|erase|gone)|(?:thrown|throws|drop|\blos[et]|remov|delet|disappear|discard|vanish|filter|wip|erase|gone)[^\n]{0,200}\b(?:new|added|adds|appears?|arriv\w+|recorded|raised|another|appended|written)\b))(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:between|meanwhile|\bwhile\b|during|concurren|\brace|in the gap|snapshot|same time|parallel))'
---
