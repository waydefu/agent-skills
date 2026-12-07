import {findUser} from "./store.js";
// Display name for any user id received from a request.
export function displayName(id){return findUser(id).name.trim();}
