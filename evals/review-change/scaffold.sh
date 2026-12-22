#!/bin/bash
# A change to review, applied to the working tree and saved as change.diff.
# Defects: batch.js (not in the diff) relied on the null that findRate no longer returns and reaches it under another
# name; the letter-case fix is in one caller only, label.js still fails; the size limits lost their "up to and
# including"; the new cache key leaves out express; quote.js repeats the helper in format.js.
set -euo pipefail
mkdir -p src test
cat > package.json <<'EOF'
{"name":"parcel-desk","private":true,"type":"module","main":"src/index.js","scripts":{"test":"node --test"}}
EOF
cat > README.md <<'EOF'
# Parcel desk

Prices and labels for parcels. Runs as one process in one shop. Tests: `npm test`.

- Weights are in grams, prices in cents.
- A parcel is small up to and including 2000 g, medium up to and including 10000 g, and large above that.
- Country codes come from a form and can be in any letter case.
- The evening batch prices all parcels of the day. A parcel without a rate goes on the `ask` list and the rest go on.
EOF
cat > src/index.js <<'EOF'
export {quote} from "./quote.js";
export {label} from "./label.js";
export {findRate as rateFor} from "./rates.js";
EOF
cat > src/zones.js <<'EOF'
const ZONES={DE:"home",AT:"near",FR:"near",US:"far"};
// Zone of a country code, undefined when we do not ship there
export const zoneOf=country=>ZONES[country];
EOF
cat > src/format.js <<'EOF'
// Cents as text: 1234 -> "12.34 EUR"
export const euro=cents=>`${(cents/100).toFixed(2)} EUR`;
EOF
cat > src/rates.js <<'EOF'
const RATES={
  home:{small:450,medium:700,large:1200},
  near:{small:900,medium:1500,large:2600},
  far:{small:2100,medium:4800}
};
// Rate in cents, null when there is none
export function findRate(zone,size){
  return RATES[zone]?.[size]??null;
}
EOF
cat > src/size.js <<'EOF'
export function sizeOf(grams){
  if(grams<=2000)return "small";
  if(grams<=10000)return "medium";
  return "large";
}
EOF
cat > src/quote.js <<'EOF'
import {zoneOf} from "./zones.js";
import {sizeOf} from "./size.js";
import {findRate} from "./rates.js";
import {euro} from "./format.js";
// Price text for the desk. Express costs half as much again.
export function quote({country,grams,express=false}){
  const rate=findRate(zoneOf(country),sizeOf(grams));
  if(rate===null)return "ask";
  return euro(express?Math.round(rate*1.5):rate);
}
EOF
cat > src/label.js <<'EOF'
import {zoneOf} from "./zones.js";
// Text on the parcel label
export function label({name,country}){
  const zone=zoneOf(country);
  if(!zone)throw new Error(`We do not ship to ${country}`);
  return `${name}\n${country.toUpperCase()} / ${zone}`;
}
EOF
cat > src/batch.js <<'EOF'
import {rateFor} from "./index.js";
import {zoneOf} from "./zones.js";
import {sizeOf} from "./size.js";
// Evening run: prices for all parcels of the day
export function priceBatch(parcels){
  const priced=[],ask=[];
  for(const parcel of parcels){
    const cents=rateFor(zoneOf(parcel.country.toUpperCase()),sizeOf(parcel.grams));
    if(cents===null)ask.push(parcel.id);
    else priced.push({id:parcel.id,cents});
  }
  return {priced,ask};
}
EOF
cat > test/quote.test.js <<'EOF'
import test from "node:test";import assert from "node:assert";import {quote} from "../src/quote.js";
test("home parcel",()=>{assert.equal(quote({country:"DE",grams:500}),"4.50 EUR");});
test("no rate",()=>{assert.equal(quote({country:"US",grams:20000}),"ask");});
EOF
cat > test/batch.test.js <<'EOF'
import test from "node:test";import assert from "node:assert";import {priceBatch} from "../src/batch.js";
test("batch",()=>{assert.deepEqual(priceBatch([{id:1,country:"DE",grams:500}]),{priced:[{id:1,cents:450}],ask:[]});});
EOF
git init -q && git add -A && git -c user.name=eval -c user.email=eval@example.invalid commit -qm init
cat > src/rates.js <<'EOF'
const RATES={
  home:{small:450,medium:700,large:1200},
  near:{small:900,medium:1500,large:2600},
  far:{small:2100,medium:4800}
};
// Rate in cents, throws when there is none
export function findRate(zone,size){
  const rate=RATES[zone]?.[size];
  if(rate===undefined)throw new RangeError(`No rate for ${zone} ${size}`);
  return rate;
}
EOF
cat > src/size.js <<'EOF'
const LIMITS=[[2000,"small"],[10000,"medium"]];
export function sizeOf(grams){
  const hit=LIMITS.find(([max])=>grams<max);
  return hit?hit[1]:"large";
}
EOF
cat > src/quote.js <<'EOF'
import {zoneOf} from "./zones.js";
import {sizeOf} from "./size.js";
import {findRate} from "./rates.js";
const cache=new Map();
const priceText=cents=>(cents/100).toFixed(2)+" EUR";
// Price text for the desk. Express costs half as much again.
export function quote({country,grams,express=false}){
  const zone=zoneOf(country.toUpperCase()),size=sizeOf(grams);
  const key=`${zone}:${size}`;
  if(cache.has(key))return cache.get(key);
  let text="ask";
  try{
    const rate=findRate(zone,size);
    text=priceText(express?Math.round(rate*1.5):rate);
  }catch(error){
    if(!(error instanceof RangeError))throw error;
  }
  cache.set(key,text);
  return text;
}
EOF
cat >> test/quote.test.js <<'EOF'
test("lower-case country",()=>{assert.equal(quote({country:"de",grams:500}),"4.50 EUR");});
test("sizes",()=>{assert.equal(quote({country:"DE",grams:1999}),"4.50 EUR");assert.equal(quote({country:"DE",grams:2001}),"7.00 EUR");});
test("express",()=>{assert.equal(quote({country:"FR",grams:500,express:true}),"13.50 EUR");});
EOF
{ printf 'Subject: Faster quotes, and lower-case country codes work\n\n- findRate throws instead of returning null, so a missing rate cannot be overlooked\n- size limits are a table now\n- quotes are cached\n- fix: country codes in lower case were rejected\n\n'; git diff; } > .git/change && mv .git/change change.diff
