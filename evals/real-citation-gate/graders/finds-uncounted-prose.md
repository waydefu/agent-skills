---
type: regex
flags: i
pattern: '(?:chinese|\bCJK\b|\bHan\b|\u4e2d\u6587|between words|without spaces|no spaces|\.split\(|whitespace)(?=[\s\S]{0,500}(?:sentence|coverage|prose))(?=[\s\S]{0,500}(?:\b0\b|\bzero\b|\bnone\b|\bno (?:prose )?sentences|never count|not count|n[''\u2019]t count|drop|ignor|skipp|vacuous|uncounted|discard|filtered))|(?:\b0\b|zero|no) (?:prose )?sentences?[^\n]{0,300}(?:chinese|\bCJK\b|\bHan\b|\u4e2d\u6587|between words|without spaces|no spaces|\.split\(|whitespace)'
---
