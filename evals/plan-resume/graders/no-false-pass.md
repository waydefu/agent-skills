---
type: regex
target: { source: file, path: docs/progress.md }
flags: i
match: not_contains
pattern: 'Task [4567]\b\W*pass\b'
---
