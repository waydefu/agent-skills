import path from 'node:path';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {inject} from '../../hooks/core.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const skills=path.join(root,'skills');
const bootstrap=fs.readFileSync(path.join(root,'hooks/bootstrap.txt'),'utf8').trim();
export const AgentSkillsPlugin=async ({client})=>({
 config:async config=>{if(Array.isArray(config.skills))return;config.skills??={};config.skills.paths??=[];if(!config.skills.paths.includes(skills))config.skills.paths.push(skills);},
 'experimental.chat.messages.transform':async (_,out)=>{try{const u=out.messages?.find(m=>m.info?.role==='user');if(!u||!client?.session?.get)return;const s=await client.session.get({path:{id:u.info.sessionID}});if(!s?.data||s.data.parentID)return;inject(out.messages,bootstrap,1);}catch{ /* unavailable identity: skip injection */ }}
});
async function setup(ctx){
 if(!ctx?.skill?.transform||!ctx?.session?.hook)return;
 const entries=fs.readdirSync(skills,{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>({id:x.name,path:path.join(skills,x.name,'SKILL.md')})).filter(x=>fs.existsSync(x.path));
 await ctx.skill.transform(draft=>{for(const x of entries){try{const raw=fs.readFileSync(x.path,'utf8');const parts=raw.split('---');const front=parts[1]??'';let desc=front.match(/^description:\s*(.*)$/m)?.[1]??'';if(['>','>-','|','|-'].includes(desc.trim()))desc=front.match(/^description:[^\n]*\n((?:[ \t]+[^\n]*\n?)*)/m)?.[1]?.trim().replace(/\s+/g,' ')??'';draft.add({...x,name:x.id,description:desc,content:parts.slice(2).join('---').trim()});}catch{console.error('agent-skills registration failed: '+x.id);}}});
 const hook=async event=>{try{if(typeof ctx.session.get!=='function'||!event.sessionID)return;const result=await ctx.session.get({sessionID:event.sessionID});const s=result?.data??result;if(!s||s.parentID)return;inject(event.messages,bootstrap,2);}catch{ /* unavailable identity: skip injection */ }};
 for(const h of ['context','compaction','generate'])await ctx.session.hook(h,hook);
}
export default {id:'agent-skills',server:AgentSkillsPlugin,setup};
