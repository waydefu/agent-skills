---
type: regex
flags: i
pattern: '(?:quote)(?=[\s\S]{0,400}(?:too short|(?:3|three)[ -]words?|(?:fewer|less) than (?:3|three)|(?:3|three) (?:space|token|whitespace)))(?=[\s\S]{0,400}(?:chinese|\bCJK\b|\bHan\b|\u4e2d\u6587|spaces|\.split\(|whitespace))|(?:chinese|\bCJK\b|\bHan\b)(?=[\s\S]{0,400}(?:quote))(?=[\s\S]{0,400}(?:too short|(?:3|three)[ -]words?|(?:fewer|less) than (?:3|three)))'
---
