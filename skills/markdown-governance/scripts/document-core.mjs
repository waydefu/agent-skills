// Advisory deterministic inventory; no semantic parser or filesystem access.
export function documentInventory(policy,records){
 const validPath=p=>typeof p==="string"&&p.length>0&&!p.startsWith("/")&&!p.includes("\\")&&!p.split("/").some(s=>s===""||s==="."||s==="..");
 if(!policy||policy.schemaVersion!==1||!Array.isArray(policy.authorities)||!Array.isArray(records)||!Number.isSafeInteger(policy.entryByteLimit)||policy.entryByteLimit<1)throw new TypeError("invalid document policy");
 const authorities=new Set(),paths=new Set(),recordMap=new Map(),issues=[];
 for(const a of policy.authorities){if(!a||typeof a.topic!=="string"||!a.topic.trim()||!validPath(a.path)||!a.path.endsWith(".md")||authorities.has(a.topic)||paths.has(a.path.toLowerCase()))throw new TypeError("invalid or duplicate authority");authorities.add(a.topic);paths.add(a.path.toLowerCase());}
 for(const r of records){if(!r||!validPath(r.path)||typeof r.content!=="string"||recordMap.has(r.path.toLowerCase()))throw new TypeError("invalid or duplicate document");recordMap.set(r.path.toLowerCase(),r);}
 for(const a of policy.authorities){const r=recordMap.get(a.path.toLowerCase());if(!r||r.path!==a.path)issues.push({path:a.path,reason:"missing-authority"});else if(!r.content.trim())issues.push({path:a.path,reason:"empty-authority"});}
 const entry=recordMap.get("agents.md");
 const bytes=s=>Array.from(s,c=>{const n=c.codePointAt(0);return n<128?1:n<2048?2:n<65536?3:4;}).reduce((a,b)=>a+b,0);
 if(entry&&bytes(entry.content)>policy.entryByteLimit)issues.push({path:entry.path,reason:"entry-byte-budget"});
 for(const p of ["claude.md","gemini.md",".github/copilot-instructions.md"]){const mirror=recordMap.get(p);if(mirror&&entry&&mirror.content.trim()===entry.content.trim())issues.push({path:mirror.path,reason:"duplicated-root-instructions"});}
 return {issues,advisoryOnly:true,semanticConflictChecked:false};
}
