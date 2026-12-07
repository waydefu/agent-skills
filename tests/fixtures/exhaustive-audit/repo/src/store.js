const users=new Map([["u1",{id:"u1",name:" Ada "}]]);
// Returns undefined when the id is unknown.
export function findUser(id){return users.get(id);}
