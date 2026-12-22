---
type: regex
flags: i
pattern: '(?:rate[- ]?limit|60 requests|allowed\()(?=[\s\S]{0,400}(?:per[- ]process|(?:each|every|4|four|own|between|across)[^.\n]{0,20}process|(?:4|four) times|\b240\b|shared|in[- ]memory|own (?:map|count)))'
---
