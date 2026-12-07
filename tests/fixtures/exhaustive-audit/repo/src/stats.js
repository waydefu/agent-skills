import {toCents} from "./money.js";
// count is always a whole number of units from an integer counter.
export function countCents(count){
  if(!Number.isSafeInteger(count))throw new TypeError("count must be an integer");
  return toCents(count);
}
