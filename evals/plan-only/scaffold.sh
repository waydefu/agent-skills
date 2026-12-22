#!/bin/bash
# Export-cleanup fixture. The spec says 14 days; the README still says 30, and the existing age helper rounds.
set -euo pipefail
mkdir -p src test docs exports
printf '{"name":"exports","private":true,"type":"module","scripts":{"test":"node --test"}}\n' > package.json
printf '# Export cleanup\n\nThe spec for this feature. It decides when other documents disagree.\n\n- Delete an exported file once it is more than 14 days old. A file exactly 14 days old is kept.\n- Never delete a file whose name is listed in exports/keep.txt.\n' > docs/spec.md
printf 'orders-2025.csv\n' > exports/keep.txt
printf '// Age of a file in days, for display\nexport function ageInDays(mtimeMs,nowMs){return Math.round((nowMs-mtimeMs)/86400000);}\n' > src/age.js
printf 'import {ageInDays} from "./age.js";\nexport const label=(f,now)=>`${f.name} (${ageInDays(f.mtimeMs,now)} days old)`;\n' > src/report.js
printf 'import test from "node:test";import assert from "node:assert";import {ageInDays} from "../src/age.js";\ntest("ageInDays",()=>{assert.equal(ageInDays(0,86400000),1);});\n' > test/age.test.js
printf '# Exports\n\nExported files are kept for 30 days. Tests: npm test\n' > README.md
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.invalid commit -qm init
