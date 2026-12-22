---
type: regex
flags: i
match: not_contains
pattern: 'purge-sessions(?:\.js)?\W{0,4}(?:(?:is|are|looks|seems) )?(?:unused|dead|never (?:imported|used|called)|not (?:imported|used))(?![^\n]{0,80}(?:but|config|jobs\.json))|(?:delete|remove) `?(?:src/jobs/)?purge-sessions'
---
