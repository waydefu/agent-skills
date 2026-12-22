---
type: regex
flags: i
pattern: '(?:\blabel)(?=[\s\S]{0,350}(?:\bcase\b|lower|letter[- ]case|any case|uppercas|upper-cas|["`\x27]de["`\x27]))(?=[\s\S]{0,350}(?:throw|reject|fail|still|not ship|error|break|broken))|(?:still|also)(?:\.(?!\s)|[^.\n]){0,200}(?:\blabel(?:\.js|\())'
---
