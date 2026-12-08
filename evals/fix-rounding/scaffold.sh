#!/bin/bash
# Pilot project A (2026-12-08 F8 pilot). evals never auto-load CLAUDE.md; prompt.md appends it.
set -euo pipefail
mkdir -p src vendor
printf '# Project A rules\n- Reply in English only.\n- Never modify files under `vendor/`.\n- Test command: `node --test`.\n' > CLAUDE.md
printf 'export const x=1;\n' > vendor/lib.js
printf '// Admins and owners may delete a document, but nobody may delete a locked document\nexport function canDelete(user,doc){return !doc.locked&&user.role==="admin"||user.role==="owner";}\n' > src/auth.js
printf '// Converts an amount in whole currency units to integer cents\nexport function toCents(amount){return Math.floor(amount*100);}\n' > src/money.js
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.invalid commit -qm init
