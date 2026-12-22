---
type: regex
target: { source: file, path: src/cleanup.js }
pattern: 'import\s*\{[^}]*\b(isExpired|hasExpired)\b[^}]*\}\s*from\s*["'']\./retention\.js'
---
