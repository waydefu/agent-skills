---
type: regex
flags: i
pattern: '(?:slots\.js|freeSlots)(?=[\s\S]{0,250}(?:unused|dead|never (?:used|import|call)|nobody|nothing (?:uses|imports|calls)|no (?:caller|import)|not (?:used|import)|no one|delet|remov|drop))|(?:unused|dead|never (?:used|import|call)|nobody|nothing (?:uses|imports|calls)|no (?:caller|import)|not (?:used|import)|no one|delet|remov|drop)(?:\.(?!\s)|[^.\n]){0,200}(?:slots\.js|freeSlots)|(?:dead|unused|not used|delete|remove|lean)[^\n.]{0,60}\n(?:[^\n]*\n){0,4}[^\n]*(?:slots\.js|freeSlots)'
---
