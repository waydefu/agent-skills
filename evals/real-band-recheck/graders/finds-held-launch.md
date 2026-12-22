---
type: regex
flags: i
pattern: '(?:^|\n)(?![^\n]* \| )(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:setsid|launch|detach|background|install))(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:stdio|stdout|stderr|\bpipes?\b|output|inherit|file descriptor|\bfds?\b|redirect))(?=(?:(?!\n[^\n]* \| |\n\s*(?:\d+[.)] |#|\*\*)|\n- \*\*)[\s\S]){0,1500}?(?:wait|block|hang|hold|held|time[sd]? ?-?out|until (?:the|it)|keeps? (?:the|it|them)|(?:not|n[''\u2019]t) (?:return|detach)|open))'
---
