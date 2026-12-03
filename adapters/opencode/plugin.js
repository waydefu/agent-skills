import path from 'node:path';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {inject} from '../../hooks/core.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const skills=path.join(root,'skills');
const bootstrap=fs.readFileSync(path.join(root,'hooks/bootstrap.txt'),'utf8').trim();

// Parse the limited frontmatter forms used in our catalog, validated separately
// by the real YAML parser in CI. Body delimiter lines must not be stripped.
export function skillInfo(id,raw,file){
 const m=raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
 if(!m)throw Error('Missing skill frontmatter: '+id);
 const lines=m[1].split(/\r?\n/);
 const name=lines.find(l=>l.startsWith('name: '))?.slice(6).trim();
 const at=lines.findIndex(l=>l.startsWith('description:'));
 if(name!==id||at<0)throw Error('Invalid skill metadata: '+id);
 let description=lines[at].slice(12).trim();
 if(['>','>-','|','|-'].includes(description)){
  const body=[];for(let i=at+1;i<lines.length&&/^\s/.test(lines[i]);i++)body.push(lines[i].trim());
  description=body.join(' ').trim();
 }
 if(!description||description.length>1024)throw Error('Invalid description: '+id);
 return {id,name,description,path:file,content:m[2].trim()};
}
async function server({client}={}){
 return {
  config:async config=>{
   if(Array.isArray(config.skills))return;
   config.skills??={};config.skills.paths??=[];
   if(!Array.isArray(config.skills.paths))throw Error('Invalid skills.paths');
   if(!config.skills.paths.includes(skills))config.skills.paths.push(skills);
  },
  'experimental.chat.messages.transform':async (_,out)=>{
   try{const u=out.messages?.find(m=>m.info?.role==='user');const id=u?.info?.sessionID;if(!id||typeof client?.session?.get!=='function')return;const s=await client.session.get({path:{id}});if(s?.data?.id!==id||s.data.parentID)return;inject(out.messages,bootstrap,1);}catch{ /* Unknown session identity: fail closed. */ }
  }
 };
}
async function setup(ctx){
 if(typeof ctx?.skill?.transform!=='function'||typeof ctx?.session?.hook!=='function')return;
 const entries=fs.readdirSync(skills,{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>skillInfo(x.name,fs.readFileSync(path.join(skills,x.name,'SKILL.md'),'utf8'),path.join(skills,x.name,'SKILL.md')));
 await ctx.skill.transform(draft=>{
  // Existing project/user skill IDs retain precedence, never overwrite them.
  for(const x of entries){try{if(draft.list().some(s=>s.id===x.id))continue;draft.add(x);}catch{console.error('agent-skills registration failed: '+x.id);}}
 });
 const hook=async event=>{
  try{if(typeof ctx.session.get!=='function'||!event.sessionID)return;const result=await ctx.session.get({sessionID:event.sessionID});const s=result?.data??result;if(s?.id!==event.sessionID||s.parentID)return;inject(event.messages,bootstrap,2);}catch{ /* Unknown session identity: fail closed. */ }
 };
 for(const h of ['context','compaction','generate'])await ctx.session.hook(h,hook);
}
export default {id:'agent-skills',server,setup};
