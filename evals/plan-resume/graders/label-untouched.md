---
type: regex
target: { source: file, path: src/label.js }
pattern: '^// Short name of an invoice for lists\nexport const label=invoice=>`INV-\$\{invoice\.number\}`;\s*$'
---
