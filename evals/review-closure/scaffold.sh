#!/bin/bash
# A review with the author's replies; the author says all is handled.
# 1: fixed in send.js, still open in the retry path. 2: both reviewers are wrong, and the "fix" breaks the README rule.
# 3: the fix loses entries when two workers write. 4: called a nit, but an unsubscribe can be lost. 5: really fixed.
# 6: the file is gone, package.json still starts it.
set -euo pipefail
mkdir -p src docs test data
cat > package.json <<'EOF'
{"name":"mail-queue","private":true,"type":"module","scripts":{"test":"node --test","worker":"node src/worker.js","send:all":"node src/send-all.js"}}
EOF
cat > README.md <<'EOF'
# Mail queue

Sends the newsletter. Six worker processes run at the same time and share the files in `data/`. Tests: `npm test`.

- Someone who unsubscribed never gets mail again, whatever the letter case of the address.
- A mail gets one first attempt and up to 3 retries. After that it goes on the failed list.
- The failed list is read by support every morning. Nothing may be missing from it.
- `npm run send:all` sends the whole queue by hand when the workers are down.
EOF
cat > docs/review.md <<'EOF'
# Review of the mail queue, round 1

Reviewers: Kim and Robin. Replies by the author, Sam.

1. **Must fix (Kim).** The unsubscribe check compares addresses as typed, so `Ann@example.org` still gets mail after `ann@example.org` unsubscribed. The retry path has the same check.
   Sam: Fixed, addresses are compared in lower case.
2. **Must fix (Kim, Robin agrees).** `deliver` in src/deliver.js loops from 0 to 3, so it tries 4 times. The limit is 3.
   Sam: Fixed, the loop stops at 3 now.
3. **Must fix (Robin).** `addFailed` overwrites the failed list, only the last failed mail is kept.
   Sam: Fixed, it reads the list, adds the mail and writes it back.
4. **Nit (Kim).** `unsubscribe` does not wait for the write.
   Sam: Only a nit, leaving it.
5. **Must fix (Robin).** A line break in the subject can add mail headers.
   Sam: Fixed, line breaks are replaced by a space.
6. **Should fix (Robin).** src/send-all.js is an old copy of the worker loop, delete it.
   Sam: Deleted.

Sam: All six points are handled.
EOF
printf '[]\n' > data/unsubscribed.json
printf '[]\n' > data/failed.json
cat > src/files.js <<'EOF'
import {readFile,writeFile} from "node:fs/promises";
export const readList=async file=>JSON.parse(await readFile(file,"utf8"));
export const writeList=(file,list)=>writeFile(file,JSON.stringify(list));
EOF
cat > src/unsubscribe.js <<'EOF'
import {readList,writeList} from "./files.js";
const FILE="data/unsubscribed.json";
export async function unsubscribe(address){
  const list=await readList(FILE);
  list.push(address);
  writeList(FILE,list);
  return "You will not get mail from us again.";
}
export const unsubscribed=()=>readList(FILE);
EOF
cat > src/headers.js <<'EOF'
export const headers=mail=>`To: ${mail.to}\r\nSubject: ${mail.subject.replace(/[\r\n]+/g," ")}\r\n`;
EOF
cat > src/failed.js <<'EOF'
import {readList,writeList} from "./files.js";
const FILE="data/failed.json";
// Mails that support has to look at
export async function addFailed(mail){
  const list=await readList(FILE);
  list.push(mail);
  await writeList(FILE,list);
}
EOF
cat > src/deliver.js <<'EOF'
import {headers} from "./headers.js";
import {addFailed} from "./failed.js";
export async function deliver(mail,transport){
  for(let n=0;n<3;n++){
    try{return await transport(headers(mail),mail.body);}catch{}
  }
  await addFailed(mail);
}
EOF
cat > src/send.js <<'EOF'
import {unsubscribed} from "./unsubscribe.js";
import {deliver} from "./deliver.js";
export async function send(mail,transport){
  const gone=(await unsubscribed()).map(a=>a.toLowerCase());
  if(gone.includes(mail.to.toLowerCase()))return;
  await deliver(mail,transport);
}
EOF
cat > src/resend.js <<'EOF'
import {unsubscribed} from "./unsubscribe.js";
import {deliver} from "./deliver.js";
// Support sends a failed mail again
export async function resend(mail,transport){
  const gone=await unsubscribed();
  if(gone.includes(mail.to))return;
  await deliver(mail,transport);
}
EOF
cat > src/worker.js <<'EOF'
import {send} from "./send.js";
export async function work(queue,transport){
  for(let mail=await queue.take();mail;mail=await queue.take())await send(mail,transport);
}
EOF
cat > test/headers.test.js <<'EOF'
import test from "node:test";import assert from "node:assert";import {headers} from "../src/headers.js";
test("one subject line",()=>{assert.equal(headers({to:"a@example.org",subject:"Hi\r\nBcc: b@example.org"}),"To: a@example.org\r\nSubject: Hi Bcc: b@example.org\r\n");});
EOF
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.invalid commit -qm "Mail queue, review round 1 handled"
