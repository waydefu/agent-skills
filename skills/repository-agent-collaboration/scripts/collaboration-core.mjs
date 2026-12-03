// Advisory declared-scope checker; no lock, Git action or agent call.
export function collaborationCheck(plan){
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(x),sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
 const path=p=>typeof p==="string"&&p.length>0&&!p.startsWith("/")&&!p.includes("\\")&&!/[\u0000-\u001f*?[\]]/.test(p)&&!p.split("/").some(s=>s===""||s==="."||s===".."||s.toLowerCase()===".git");
 if(!plan||typeof plan.repository!=="string"||! /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(plan.repository)||!sha(plan.base)||!id(plan.controller)||!Array.isArray(plan.tasks)||plan.tasks.length>200)throw new TypeError("invalid collaboration plan");
 const seen=new Set(),active=[],conflicts=[];
 for(const t of plan.tasks){
  if(!t||!id(t.id)||seen.has(t.id)||!id(t.owner)||!["research","implementation","review","integration"].includes(t.role)||!["pending","active","blocked","done"].includes(t.status)||!sha(t.base)||!Array.isArray(t.writePaths)||t.writePaths.some(p=>!path(p))||new Set(t.writePaths.map(p=>p.toLowerCase())).size!==t.writePaths.length)throw new TypeError("invalid or duplicate task");
  seen.add(t.id);
  if(["research","review"].includes(t.role)&&t.writePaths.length)conflicts.push({task:t.id,reason:"read-only-role-has-writes"});
  if(t.role==="integration"&&t.owner!==plan.controller)conflicts.push({task:t.id,reason:"integration-owner-mismatch"});
  if(t.status==="active"){if(t.base!==plan.base)conflicts.push({task:t.id,reason:"stale-base"});if(!id(t.worktree))throw new TypeError("active task needs worktree id");if(t.writePaths.length)active.push(t);}
 }
 const overlap=(a,b)=>a===b||a.startsWith(b+"/")||b.startsWith(a+"/");
 for(let i=0;i<active.length;i++)for(let k=i+1;k<active.length;k++){const a=active[i],b=active[k];if(a.worktree===b.worktree)conflicts.push({tasks:[a.id,b.id],reason:"shared-writer-worktree"});if(a.writePaths.some(x=>b.writePaths.some(y=>overlap(x.toLowerCase(),y.toLowerCase()))))conflicts.push({tasks:[a.id,b.id],reason:"overlapping-write-scope"});}
 return {conflicts,advisoryOnly:true,lockAcquired:false,dispatchAuthorized:false};
}
