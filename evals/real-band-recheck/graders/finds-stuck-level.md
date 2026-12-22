---
type: regex
flags: i
pattern: '(?:^|\n)(?![^\n]* \| )(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:level|LEVEL_UNSYNCED|notice))(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:(?:undo|undoing|roll(?:ing)?[- ]?back|rollback|revert\w*|restor\w*|second write|\bwrite|put(?:ting)? (?:it )?back)[^.\n]{0,60}\b(?:fails|fail|throws|throw|rejects|errors)\b|(?:fail|throw|reject)\w*[^.\n]{0,60}(?:\btoo\b|as well|\balso\b|\bboth\b)|\bboth\b[^.\n]{0,60}fail))(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:retr|again|same (?:level|choice)|stays?|stuck|never|no-?op|nothing|still|returns? (?:early|at once)|not (?:sent|undone|rolled|restored)|before === level))'
---
