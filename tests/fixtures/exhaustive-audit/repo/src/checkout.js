import {toCents} from "./money.js";
// Total of item prices, in cents.
export function totalCents(prices){return prices.reduce((sum,p)=>sum+toCents(p),0);}
