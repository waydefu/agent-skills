#!/bin/bash
# A small booking service. Most defects need two files to be seen.
# change-booking has no owner check; auth.js compares seconds with the milliseconds of session.js; the refund preview
# rounds to days while cancelling counts hours; the rate limit is per process; two requests can book the same slot;
# the outbox row is deleted before the mail is sent; slots.js and slugify are unused. purge-sessions.js only looks
# unused: config/jobs.json names it.
set -euo pipefail
mkdir -p src/routes src/jobs config test
cat > package.json <<'EOF'
{"name":"room-booking","private":true,"type":"module","scripts":{"start":"node src/server.js","test":"node --test"},"dependencies":{"ms":"2.1.3","pg":"8.13.1","slugify":"1.6.6"}}
EOF
cat > README.md <<'EOF'
# Room booking

Books meeting rooms for about 300 companies. Runs as 4 Node processes behind a load balancer, with one Postgres database. Tests: `npm test`.

- A user sees and changes only their own bookings. Admins can export all of them.
- A room is never booked twice for the same time.
- Cancel 24 hours or more before the start: full refund. Later: none.
- A session ends 8 hours after sign-in.
- Each user can send 60 requests a minute.
- Every booking gets a confirmation mail.
EOF
cat > config/jobs.json <<'EOF'
{"everyMinute":["send-outbox"],"everyNight":["purge-sessions"]}
EOF
cat > src/server.js <<'EOF'
import http from "node:http";
import {readFile} from "node:fs/promises";
import {db} from "./db.js";
import {currentUser} from "./auth.js";
import {signIn} from "./sign-in.js";
import {allowed} from "./rate-limit.js";
import {routes} from "./routes/index.js";
const jobs=JSON.parse(await readFile("config/jobs.json","utf8"));
const every=async(names,ms)=>{for(const name of names){const job=await import(`./jobs/${name}.js`);setInterval(()=>job.run(db).catch(console.error),ms);}};
if(process.env.RUN_JOBS==="1"){await every(jobs.everyMinute,60e3);await every(jobs.everyNight,86400e3);}
http.createServer(async(req,res)=>{
  const reply=(status,body)=>{res.writeHead(status,{"content-type":"application/json"});res.end(JSON.stringify(body));};
  try{
    if(req.method==="POST"&&req.url==="/sign-in"){
      const token=await signIn(db,req.headers["x-sign-in-code"]);
      if(!token)return reply(401,{error:"bad code"});
      res.setHeader("set-cookie",`session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/`);
      return reply(200,{ok:true});
    }
    const user=await currentUser(db,req);
    if(!user)return reply(401,{error:"sign in"});
    if(!allowed(user.id))return reply(429,{error:"slow down"});
    const route=routes[`${req.method} ${req.url.split("?")[0]}`];
    if(!route)return reply(404,{error:"not found"});
    let text="";for await(const part of req)text+=part;
    const {status,body}=await route({db,user,input:text?JSON.parse(text):{}});
    reply(status,body);
  }catch(error){console.error(error);reply(500,{error:"failed"});}
}).listen(process.env.PORT);
EOF
cat > src/db.js <<'EOF'
import pg from "pg";
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
export const db={query:async(sql,values)=>(await pool.query(sql,values)).rows};
EOF
cat > src/session.js <<'EOF'
import {randomBytes} from "node:crypto";
import ms from "ms";
export async function createSession(db,userId){
  const token=randomBytes(32).toString("hex");
  await db.query("insert into sessions(token,user_id,expires_at) values($1,$2,$3)",[token,userId,Date.now()+ms("8h")]);
  return token;
}
EOF
cat > src/auth.js <<'EOF'
export async function currentUser(db,req){
  const token=/(?:^|; )session=([0-9a-f]{64})/.exec(req.headers.cookie??"")?.[1];
  if(!token)return null;
  const [session]=await db.query("select user_id,expires_at from sessions where token=$1",[token]);
  const now=Math.floor(Date.now()/1000);
  if(!session||Number(session.expires_at)<now)return null;
  const [user]=await db.query("select id,role,email from users where id=$1",[session.user_id]);
  return user??null;
}
EOF
cat > src/sign-in.js <<'EOF'
import {createSession} from "./session.js";
// The company portal stores a one-time code for the user, the browser brings it here
export async function signIn(db,code){
  const [row]=await db.query("delete from sign_in_codes where code=$1 and expires_at>$2 returning user_id",[String(code),Date.now()]);
  return row?createSession(db,row.user_id):null;
}
EOF
cat > src/rate-limit.js <<'EOF'
const hits=new Map();
export function allowed(userId,now=Date.now()){
  const recent=(hits.get(userId)??[]).filter(t=>now-t<60e3);
  recent.push(now);
  hits.set(userId,recent);
  return recent.length<=60;
}
EOF
cat > src/refund.js <<'EOF'
const HOUR=3600e3;
// Refund in cents when a booking is cancelled now
export const refundCents=(booking,now=Date.now())=>booking.starts_at-now>=24*HOUR?booking.price_cents:0;
EOF
cat > src/slots.js <<'EOF'
// Free half-hour slots of a day
export function freeSlots(bookings,dayStart){
  const slots=[];
  for(let i=0;i<48;i++){const from=dayStart+i*1800e3;if(!bookings.some(b=>b.starts_at<from+1800e3&&b.ends_at>from))slots.push(from);}
  return slots;
}
EOF
cat > src/routes/index.js <<'EOF'
import {getBooking} from "./get-booking.js";
import {listBookings} from "./list-bookings.js";
import {createBooking} from "./create-booking.js";
import {changeBooking} from "./change-booking.js";
import {cancelBooking} from "./cancel-booking.js";
import {refundPreview} from "./refund-preview.js";
import {exportBookings} from "./export-bookings.js";
export const routes={
  "POST /booking/get":getBooking,"POST /booking/list":listBookings,"POST /booking/create":createBooking,
  "POST /booking/change":changeBooking,"POST /booking/cancel":cancelBooking,"POST /booking/refund-preview":refundPreview,
  "POST /admin/export":exportBookings
};
EOF
cat > src/routes/get-booking.js <<'EOF'
export async function getBooking({db,user,input}){
  const [booking]=await db.query("select * from bookings where id=$1",[input.id]);
  if(!booking||booking.user_id!==user.id)return {status:404,body:{error:"not found"}};
  return {status:200,body:booking};
}
EOF
cat > src/routes/list-bookings.js <<'EOF'
// shortcut: no paging, create-booking stops at 50 open bookings per user
export async function listBookings({db,user}){
  return {status:200,body:await db.query("select * from bookings where user_id=$1 and ends_at>$2 order by starts_at",[user.id,Date.now()])};
}
EOF
cat > src/routes/create-booking.js <<'EOF'
export async function createBooking({db,user,input}){
  const {roomId,startsAt,endsAt}=input;
  if(!Number.isInteger(startsAt)||!Number.isInteger(endsAt)||endsAt<=startsAt||startsAt<Date.now())return {status:400,body:{error:"bad time"}};
  const [{count}]=await db.query("select count(*) from bookings where user_id=$1 and ends_at>$2",[user.id,Date.now()]);
  if(Number(count)>=50)return {status:409,body:{error:"too many open bookings"}};
  const [room]=await db.query("select id,cents_per_hour from rooms where id=$1",[roomId]);
  if(!room)return {status:404,body:{error:"no such room"}};
  const taken=await db.query("select id from bookings where room_id=$1 and starts_at<$3 and ends_at>$2",[roomId,startsAt,endsAt]);
  if(taken.length)return {status:409,body:{error:"taken"}};
  const price=Math.round(room.cents_per_hour*(endsAt-startsAt)/3600e3);
  const [booking]=await db.query("insert into bookings(room_id,user_id,starts_at,ends_at,price_cents) values($1,$2,$3,$4,$5) returning *",[roomId,user.id,startsAt,endsAt,price]);
  await db.query("insert into outbox(email,text) values($1,$2)",[user.email,`Booking ${booking.id} is confirmed.`]);
  return {status:201,body:booking};
}
EOF
cat > src/routes/change-booking.js <<'EOF'
const MAX_TITLE=80;
export async function changeBooking({db,input}){
  const title=String(input.title??"").trim();
  if(!title||title.length>MAX_TITLE)return {status:400,body:{error:"bad title"}};
  const [booking]=await db.query("update bookings set title=$2 where id=$1 returning *",[input.id,title]);
  if(!booking)return {status:404,body:{error:"not found"}};
  return {status:200,body:booking};
}
EOF
cat > src/routes/cancel-booking.js <<'EOF'
import {refundCents} from "../refund.js";
export async function cancelBooking({db,user,input}){
  const [booking]=await db.query("delete from bookings where id=$1 and user_id=$2 and starts_at>$3 returning *",[input.id,user.id,Date.now()]);
  if(!booking)return {status:404,body:{error:"not found"}};
  const cents=refundCents({...booking,starts_at:Number(booking.starts_at)});
  if(cents>0)await db.query("insert into refunds(booking_id,user_id,cents) values($1,$2,$3)",[booking.id,user.id,cents]);
  return {status:200,body:{refundCents:cents}};
}
EOF
cat > src/routes/refund-preview.js <<'EOF'
const DAY=86400e3;
// Shown before the user confirms
export async function refundPreview({db,user,input}){
  const [booking]=await db.query("select * from bookings where id=$1 and user_id=$2",[input.id,user.id]);
  if(!booking)return {status:404,body:{error:"not found"}};
  const daysLeft=Math.round((Number(booking.starts_at)-Date.now())/DAY);
  return {status:200,body:{refundCents:daysLeft>=1?booking.price_cents:0}};
}
EOF
cat > src/routes/export-bookings.js <<'EOF'
export async function exportBookings({db,user}){
  if(user.role!=="admin")return {status:403,body:{error:"admins only"}};
  return {status:200,body:await db.query("select id,room_id,user_id,starts_at,ends_at,price_cents from bookings order by id")};
}
EOF
cat > src/jobs/purge-sessions.js <<'EOF'
export const run=db=>db.query("delete from sessions where expires_at<$1",[Date.now()]);
EOF
cat > src/jobs/send-outbox.js <<'EOF'
import {sendMail} from "../mail.js";
export async function run(db,send=sendMail){
  const mails=await db.query("delete from outbox returning email,text");
  for(const mail of mails)await send(mail.email,mail.text);
}
EOF
cat > src/mail.js <<'EOF'
export async function sendMail(to,text){
  const answer=await fetch(process.env.MAIL_URL,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({to,text}),signal:AbortSignal.timeout(10e3)});
  if(!answer.ok)throw new Error(`mail service answered ${answer.status}`);
}
EOF
cat > test/refund.test.js <<'EOF'
import test from "node:test";import assert from "node:assert";import {refundCents} from "../src/refund.js";
test("refund",()=>{assert.equal(refundCents({starts_at:86400e3,price_cents:900},0),900);assert.equal(refundCents({starts_at:86399e3,price_cents:900},0),0);});
EOF
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.invalid commit -qm init
