import {readFileSync,existsSync,readdirSync,lstatSync} from 'node:fs';
import path from 'node:path';
import {documentInventory} from '../skills/markdown-governance/scripts/document-core.mjs';
import {fileURLToPath} from 'node:url';
import {labelPlan} from '../skills/repository-governance-bootstrap/scripts/governance-core.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>readFileSync(path.join(root,p),'utf8');
const required=['README.md','LICENSE','NOTICE','AGENTS.md','SECURITY.md','CONTRIBUTING.md','docs/INDEX.md','docs/ARCHITECTURE.md','docs/governance/SETUP.md','docs/adr/0001-governance-baseline.md','.github/workflows/ci.yml','.github/workflows/codeql.yml','.github/ISSUE_TEMPLATE/bug.yml','.github/ISSUE_TEMPLATE/task.yml','.github/pull_request_template.md','.github/dependabot.yml','governance/labels.json'];
for(const p of required){if(!existsSync(path.join(root,p))||!lstatSync(path.join(root,p)).isFile())throw Error('Missing regular file: '+p);}
if(existsSync(path.join(root,'.opencode/plugins/agent-skills.js')))throw Error('Unexpected automatic OpenCode activation');
const registry=JSON.parse(read('router/registry.json'));
const skills=readdirSync(path.join(root,'skills'),{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name).sort();
const expected=[...Object.keys(registry),'agent-router'].sort();
if(JSON.stringify(skills)!==JSON.stringify(expected))throw Error('Skill registry drift');
for(const id of expected){const p='skills/'+id+'/SKILL.md';if(id!=='agent-router'&&registry[id].path!==p)throw Error('Registry path mismatch: '+id);if(!read(p).startsWith('---\n')||!read(p).split('---')[1].includes('name: '+id))throw Error('Invalid skill metadata: '+id);}
const libraryIndex=read('library/INDEX.md');
for(const e of readdirSync(path.join(root,'library'),{withFileTypes:true})){if(!e.isDirectory())continue;const id=e.name,p='library/'+id+'/SKILL.md';if(registry[id]||id==='agent-router')throw Error('Library skill is registered: '+id);const fm=read(p).match(/^---\n([\s\S]*?)\n---\n/);if(!fm)throw Error('Library frontmatter missing: '+id);const keys=[...fm[1].matchAll(/^([A-Za-z_-]+):/gm)].map(m=>m[1]);if(keys.some(k=>!['name','description','license','compatibility','metadata','allowed-tools'].includes(k))||!fm[1].includes('name: '+id))throw Error('Invalid library skill metadata: '+id);if(!libraryIndex.includes('['+id+']('+id+'/SKILL.md)'))throw Error('Library index missing: '+id);}
const muse=JSON.parse(read('.muse-plugin/plugin.json')).capabilities.skills;
if(JSON.stringify(muse.map(x=>x.id).sort())!==JSON.stringify(expected)||muse.some(x=>x.path!=='skills/'+x.id+'/SKILL.md'))throw Error('Muse catalog drift');
labelPlan(JSON.parse(read('governance/labels.json')),[]);
const policy=JSON.parse(read('governance/documents.json'));
documentInventory(policy,[]);
const docPaths=[...new Set([...policy.authorities.map(a=>a.path),'CLAUDE.md','GEMINI.md','.github/copilot-instructions.md'])];
const records=[];for(const p of docPaths){const full=path.join(root,p);if(existsSync(full)){if(!lstatSync(full).isFile())throw Error('Non-regular document: '+p);records.push({path:p,content:read(p)});}}
const report=documentInventory(policy,records);if(report.issues.length)throw Error('Document policy: '+JSON.stringify(report.issues));
for(const p of ['README.md','docs/INDEX.md','docs/ARCHITECTURE.md']){for(const m of read(p).matchAll(/\]\(([^)]+)\)/g)){const target=m[1].split('#')[0];if(!target||/^[a-z][a-z0-9+.-]*:/i.test(target))continue;const resolved=path.resolve(root,path.dirname(p),target);if(!resolved.startsWith(root)||!existsSync(resolved))throw Error('Broken local link: '+p+' -> '+target);}}
for(const name of readdirSync(path.join(root,'.github/workflows'))){if(!/\.ya?ml$/.test(name))continue;const p='.github/workflows/'+name;for(const m of read(p).matchAll(/^\s*(?:-\s*)?uses:\s*([^\s#]+)/gm)){if(!/@[a-f0-9]{40}$/.test(m[1]))throw Error('Unpinned external action in '+p);}}
console.log('Governance file/catalog/index/label/action-pin checks passed; live settings not evaluated.');
