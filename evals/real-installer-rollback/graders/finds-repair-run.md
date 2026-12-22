---
type: regex
flags: i
pattern: '(?:already (?:installed|at|has)|repair|pinned elsewhere|pin (?:is|was|points?|pointed)? ?(?:elsewhere|somewhere else|wrong|to another)|installed_version|same version|version already)(?=[\s\S]{0,600}(?:marketplace add|`?marketplace`? (?:step|fail)|add(?:ing)? (?:the )?marketplace))(?=[\s\S]{0,600}(?:fail|die|stop|kill|interrupt|signal|error))(?=[\s\S]{0,600}(?:\bpin\b[^.\n]{0,60}(?:stays|kept|keeps|left|remains|(?:not|never) (?:put back|restored|rolled back))|(?:keeps?|kept|leaves?|left) (?:the )?new pin|without (?:restoring|putting|rolling)|never (?:restore|put|roll)|returns? (?:early|before|without)|skips? (?:the |its )?(?:restor|rollback|putting)|old (?:checkout|commit|marketplace)|mismatch|out of sync|disagree|apart|differ|inconsistent))'
---
