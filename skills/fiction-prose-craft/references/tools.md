# Optional local prose analysis

No dependency or executable installation. Node >=18. Use pure modules with bundled trusted rulebook:

```js
import {readFileSync} from 'node:fs';
import {buildRules, analyzeText} from './skills/fiction-prose-craft/scripts/deai.mjs';
import {fingerprint} from './skills/fiction-prose-craft/scripts/fingerprint.mjs';
const book=JSON.parse(readFileSync('./skills/fiction-prose-craft/data/rules.json','utf8'));
const report=analyzeText(text,buildRules(book,{allow:[]}),book);
const style=fingerprint([text]);
```

Supply explicitly authorized text, not a directory or live project config. No filesystem in pure modules. Use bundled trusted rule data only; no project-supplied regex. Analyzer caps input at 200000 UTF-16 units. Original rule severity/index/grade are inherited heuristics, not AI-origin or quality proof. For small samples numbers can be unstable. Matching uses a bounded one-code-unit alias map on a shadow view, preserves original excerpts and 1-based UTF-16 line columns. Some aliases conflate meanings and some Traditional variants are missing; confirm each candidate manually. Fingerprint measures original prose; no normalization of author's style. Use explicit approved rule IDs/category exemptions, not broad silent suppression. No automatic writing or gate enforcement.

MIT-derived pure modules and rulebook from Renwei; local modifications and original source in [research](../../../research/domain-skills.md). Source license in this skill folder.
