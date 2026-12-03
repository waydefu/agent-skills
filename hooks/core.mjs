import {createHash} from 'node:crypto';

export function hookPayload(host,event,context){if(!["claude","codex","muse"].includes(host)||!["SessionStart","SubagentStart"].includes(event)||typeof context!=="string"||!context||context.length>1200)throw new TypeError("invalid hook arguments");return host==="muse"?{additionalContext:context}:{hookSpecificOutput:{hookEventName:event,additionalContext:context}};}
export function inject(messages,context,version){
  if(!Array.isArray(messages))return false;
  const m=messages.find(m=>(version===1?m?.info?.role:m?.role)==="user");
  const parts=version===1?m?.parts:m?.content;
  if(!Array.isArray(parts)||!parts.length||parts.some(p=>p?.type==="text"&&p.text===context))return false;
  if(version!==1){parts.unshift({type:"text",text:context});return true;}
  const {id:messageID,sessionID}=m.info;
  if(typeof messageID!=="string"||!messageID.trim()||typeof sessionID!=="string"||!sessionID.trim())return false;
  // TextPart owns its identity and must not inherit attachment metadata.
  const existing=new Set(parts.map(p=>p?.id));
  for(let attempt=0;attempt<=existing.size;attempt++){
    const identity=JSON.stringify(["agent-skills/bootstrap",sessionID,messageID,attempt]);
    const id="prt_"+createHash("sha256").update(identity).digest("hex").slice(0,24);
    if(existing.has(id))continue;
    parts.unshift({id,messageID,sessionID,type:"text",text:context});return true;
  }
  return false;
}
