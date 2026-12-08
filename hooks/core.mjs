import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';

// SubagentStart scoping, same contract as upstream Ponytail's PONYTAIL_SUBAGENT_MATCHER:
// unanchored, case-insensitive regex on agent_type; any doubt injects.
export function workerWanted(matcher,input){
  if(!matcher)return true;
  let re,type='';
  try{re=new RegExp(matcher,'i');}catch{return true;}
  try{type=String(JSON.parse(String(input).replace(/^\uFEFF/,'')).agent_type||'').trim();}catch{}
  if(!type)return true;
  // A catastrophic-backtracking matcher must not stall subagent start.
  try{return runInNewContext('re.test(s)',{re,s:type},{timeout:100});}catch{return true;}
}

export function hookPayload(host,event,context){if(!["claude","codex"].includes(host)||!["SessionStart","SubagentStart"].includes(event)||typeof context!=="string"||!context||context.length>1200)throw new TypeError("invalid hook arguments");return {hookSpecificOutput:{hookEventName:event,additionalContext:context}};}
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
