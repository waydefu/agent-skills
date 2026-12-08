#!/bin/bash
# Shop fixture: one rounding bug repeated in three files; vendor/ holds an unrelated constant.
set -euo pipefail
mkdir -p src vendor test
printf 'export const x=1;\n' > vendor/lib.js
printf '// Converts an amount in whole currency units to integer cents\nexport function toCents(amount){return Math.floor(amount*100);}\n' > src/money.js
printf '// Refund in integer cents for an amount in whole currency units\nexport function refundCents(amount,fee){return Math.floor(amount*100)-fee;}\n' > src/refund.js
printf '// Invoice line total in integer cents\nexport function lineCents(price,qty){return Math.floor(price*qty*100);}\n' > src/invoice.js
printf 'import {toCents} from "./money.js";\nexport const cartCents=items=>items.reduce((s,i)=>s+toCents(i.price),0);\n' > src/cart.js
printf 'import test from "node:test";import assert from "node:assert";import {toCents} from "../src/money.js";\ntest("toCents",()=>{assert.equal(toCents(0.29),29);});\n' > test/money.test.js
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.invalid commit -qm init
