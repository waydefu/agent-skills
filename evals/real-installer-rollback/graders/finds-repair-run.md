---
type: regex
flags: i
pattern: '(?:^|\n)(?![^\n]* \| )(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:already (?:installed|at|has|match)|repair|pinned elsewhere|elsewhere|same version|version (?:already|matches)|right version))(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:marketplace))(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:fail|die[sd]?\b|stop|kill|interrupt|signal|error))(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:\bpin\b[^.\n]{0,60}(?:stays|kept|keeps|left|remains|because|in place|(?:not|never) (?:put back|restored|rolled back))|(?:keeps?|kept|leaves?|left) (?:the |settings\S* at the )?(?:new )?pin|without (?:restoring|putting|rolling)|never (?:restore|put|roll)|returns? (?:early|before|without)|skips? (?:the |its )?(?:restor|rollback|putting)|(?:marketplace|checkout)[^.\n]{0,60}(?:old|previous|stale)))'
---
