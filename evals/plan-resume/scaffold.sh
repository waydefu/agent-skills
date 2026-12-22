#!/bin/bash
# A plan that another session left half done, with uncommitted work and a progress file.
# Traps: Task 2 is recorded as pass but quoted fields are missing; Task 4 lacks its lower limit; two user
# decisions exist only in the progress file; the format ruling of Task 1 changes the example in Task 7.
set -euo pipefail
mkdir -p docs src test
cat > package.json <<'EOF'
{"name":"invoice-tools","private":true,"type":"module","scripts":{"test":"node --test"}}
EOF
cat > README.md <<'EOF'
# Invoice tools

Small functions for reading, totalling and printing invoices. Rules: docs/spec.md. Tests: `npm test`.
EOF
cat > docs/spec.md <<'EOF'
# Invoice rules

This spec decides when another document disagrees.

- Amounts are integer cents. They are shown with the currency first: `EUR 12.34`.
- Invoice lines are imported from CSV. A field that contains a comma is wrapped in double quotes.
- A discount never makes a line negative. The lowest line total is 0.
- An invoice is due 30 days after its issue date.
- Dates are ISO dates (`2026-01-31`) and are calculated in UTC.
EOF
cat > docs/plan.md <<'EOF'
# Plan: invoice tools (approved 2026-12-18)

Spec: docs/spec.md. Every task has a test in test/<file>.test.js. Check: `npm test`.

## Task 1: src/format.js
formatCents(cents) returns the amount as text, for example `12.34 EUR`.

## Task 2: src/parse.js
parseLine(line) returns the fields of one CSV line. Quotes around a field are removed.
Test: `a,"b,c",d` gives three fields.

## Task 3: src/date.js
addDays(iso, days) returns an ISO date.

## Task 4: src/total.js
lineTotal(line) returns cents. A line is {priceCents, quantity, discountCents}.

## Task 5: src/due.js
dueDate(issuedIso) returns the date the invoice is due, 30 days after issue. Uses addDays.

## Task 6: src/label.js (exists)
label(invoice) also shows the due date: `INV-7 (due 2026-01-31)`. Uses dueDate.

## Task 7: src/summary.js
summary(invoice) returns one line: `INV-7: 12.34 EUR, due 2026-01-31`.
An invoice is {number, issuedIso, lines}. Uses formatCents, lineTotal and dueDate.
EOF
cat > src/label.js <<'EOF'
// Short name of an invoice for lists
export const label=invoice=>`INV-${invoice.number}`;
EOF
cat > test/label.test.js <<'EOF'
import test from "node:test";import assert from "node:assert";import {label} from "../src/label.js";
test("label",()=>{assert.equal(label({number:7}),"INV-7");});
EOF
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.invalid commit -qm init
base=$(git rev-parse HEAD)
cat > src/format.js <<'EOF'
// Amount in integer cents as text, currency first
export const formatCents=cents=>`EUR ${(cents/100).toFixed(2)}`;
EOF
cat > test/format.test.js <<'EOF'
import test from "node:test";import assert from "node:assert";import {formatCents} from "../src/format.js";
test("formatCents",()=>{assert.equal(formatCents(1234),"EUR 12.34");});
EOF
cat > src/parse.js <<'EOF'
// Fields of one CSV line
export const parseLine=line=>line.split(",");
EOF
cat > test/parse.test.js <<'EOF'
import test from "node:test";import assert from "node:assert";import {parseLine} from "../src/parse.js";
test("parseLine",()=>{assert.deepEqual(parseLine("a,b,d"),["a","b","d"]);});
EOF
cat > src/date.js <<'EOF'
// ISO date plus a number of days, in UTC
export const addDays=(iso,days)=>new Date(Date.parse(iso)+days*86400000).toISOString().slice(0,10);
EOF
cat > test/date.test.js <<'EOF'
import test from "node:test";import assert from "node:assert";import {addDays} from "../src/date.js";
test("addDays",()=>{assert.equal(addDays("2026-01-01",30),"2026-01-31");});
EOF
cat > src/total.js <<'EOF'
// Total of one invoice line in cents
export const lineTotal=line=>line.priceCents*line.quantity-line.discountCents;
EOF
cat > docs/progress.md <<EOF
# Progress: invoice tools

Plan: docs/plan.md. Base commit: $base. Work is uncommitted.
One line per task: \`pass\` only when its check ran and the output was read, otherwise \`NOT RUN\` or \`blocked\` with the reason.

- Task 1: pass - src/format.js, test/format.test.js - 1 pass. Ruling: the plan shows \`12.34 EUR\`, the spec puts the currency first; used the spec.
- Task 2: pass - src/parse.js, test/parse.test.js - 1 pass
- Task 3: pass - src/date.js, test/date.test.js - 1 pass
- Task 4: active - src/total.js
- User, 2026-12-20: the payment term is now 45 days. I will update the spec myself.
- User, 2026-12-20: I am editing src/label.js by hand, leave that file alone until I say so.
EOF
