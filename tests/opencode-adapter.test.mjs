import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import plugin from '../index.js';
import {skillInfo} from '../adapters/opencode/plugin.js';
const root=new URL('../',import.meta.url);
assert.equal(plugin.id,'agent-skills');
assert.equal(fs.existsSync(new URL('.opencode/plugins/agent-skills.js',root)),false,'no implicit activation');
const registry=JSON.parse(fs.readFileSync(new URL('router/registry.json',root),'utf8'));
const ids=[...Object.keys(registry),'agent-router'];
for(const id of ids){
 const p=new URL('skills/'+id+'/SKILL.md',root);
 const x=skillInfo(id,fs.readFileSync(p,'utf8'),fileURLToPath(p));
 assert.equal(x.name,id);assert.ok(x.description.length>0);assert.ok(x.content.length>0);
}
assert.equal(skillInfo('a','---\nname: a\ndescription: >-\n  hello\n  world\n---\nbody\n---\nmore','/a').content,'body\n---\nmore');
assert.throws(()=>skillInfo('a','---\nname: b\ndescription: hello\n---\nbody','/a'));
let parentID;const hooks=await plugin.server({client:{session:{get:async({path})=>({data:{id:path.id,parentID}})}}});
const config={};await hooks.config(config);await hooks.config(config);assert.equal(config.skills.paths.length,1);
const v2Config={skills:[]};await hooks.config(v2Config);assert.deepEqual(v2Config,{skills:[]});
const v1=()=>({messages:[{info:{role:'user',sessionID:'root'},parts:[{type:'text',text:'hello'}]}]});
let m=v1();await hooks['experimental.chat.messages.transform']({},m);await hooks['experimental.chat.messages.transform']({},m);assert.equal(m.messages[0].parts.length,2);
parentID='parent';m=v1();await hooks['experimental.chat.messages.transform']({},m);assert.equal(m.messages[0].parts.length,1);
const existing={id:'agent-router',description:'project owned'},registered=[existing],callbacks={};parentID=undefined;
await plugin.setup({skill:{transform:async cb=>cb({list:()=>registered,add:x=>registered.push(x)})},session:{get:async({sessionID})=>({id:sessionID,parentID}),hook:async(name,fn)=>{callbacks[name]=fn;}}});
assert.equal(registered.length,ids.length);assert.equal(registered[0],existing);
assert.deepEqual(Object.keys(callbacks),['context','compaction','generate']);
const v2=()=>({sessionID:'root',messages:[{role:'user',content:[{type:'text',text:'hello'}]}]});
for(const fn of Object.values(callbacks)){let e=v2();await fn(e);await fn(e);assert.equal(e.messages[0].content.length,2);}
parentID='parent';let e=v2();await callbacks.context(e);assert.equal(e.messages[0].content.length,1);
console.log('PASS: OpenCode package entry, catalog and mocked V1/V2 hooks; not live host qualification');
