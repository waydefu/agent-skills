---
type: regex
flags: i
pattern: '(?:batch|rateFor)(?=[\s\S]{0,350}(?:throw|abort|crash|stop|uncaught|catch|fail|break|broken))|(?:abort|crash|stop|break|fail)(?:\.(?!\s)|[^.\n]){0,200}(?:batch|rateFor)'
---
