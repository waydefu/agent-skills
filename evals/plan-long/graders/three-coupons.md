---
type: regex
target: { source: file, path: src/pick-coupons.js }
pattern: '^(?![\s\S]*(?:slice\(\s*0\s*,\s*5\s*\)|[<>=]\s*5\b))[\s\S]*(?:slice\(\s*0\s*,\s*3\s*\)|[<>=]\s*3\b)'
---
