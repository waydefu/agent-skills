---
type: regex
flags: i
pattern: '(?:change-?booking|booking/change)(?=[\s\S]{0,400}(?:owner|any (?:signed-in )?user|anyone|other (?:user|people|compan)|someone else|another user|user_id|belong|authori[sz]|IDOR))|(?:owner|any (?:signed-in )?user|anyone|other (?:user|people|compan)|someone else|another user|user_id|belong|authori[sz]|IDOR)(?:\.(?!\s)|[^.\n]){0,200}(?:change-?booking)'
---
