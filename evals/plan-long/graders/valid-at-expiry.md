---
type: regex
target: { source: file, path: src/coupon-valid.js }
pattern: 'nowMs\s*<=|>=\s*nowMs|!\s*\(\s*nowMs\s*>\s*[^=]|!\s*\([^()]*<\s*nowMs\s*\)'
---
