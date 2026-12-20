import {existsSync,readFileSync,readdirSync,statSync} from 'node:fs';
import path from 'node:path';
import {labelPlan,governanceInventory} from '../skills/repository-governance-bootstrap/scripts/governance-core.mjs';
import {route} from '../router/route.mjs';
function governanceCases(labelPlan,governanceInventory,d){
 let n=0;const ok=(x,m)=>{if(!x)throw Error(m);n++};const rejects=(fn,m)=>{let yes=false;try{fn()}catch(e){yes=e instanceof TypeError}ok(yes,m)};
 const x=d.labels[0],y=d.labels[1];
 const p=labelPlan(d,[{...x,name:x.name.toUpperCase(),color:"000000"},{name:"legacy",color:"ffffff",description:null}]);
 ok(p.update.length===1&&p.update[0].name===x.name.toUpperCase(),"case-safe update");ok(p.create.length===d.labels.length-1,"missing");ok(p.unmanaged[0]==="legacy"&&p.delete.length===0,"no pruning");ok(labelPlan(d,d.labels).create.length===0&&labelPlan(d,d.labels).update.length===0,"idempotent");ok(labelPlan(d,[y]).keep.length===1,"keep");
 rejects(()=>labelPlan({...d,labels:[x,{...x,name:x.name.toUpperCase()}]},[]),"duplicate desired");rejects(()=>labelPlan({...d,labels:[{...x,color:"x"}]},[]),"bad color");rejects(()=>labelPlan(d,[x,x]),"duplicate remote");rejects(()=>labelPlan(d,null),"bad inventory");rejects(()=>labelPlan({...d,labels:[{...x,description:"x".repeat(101)}]},[]),"description length");
 const b={profile:"lite",kind:"software",files:["README.md","LICENSE","AGENTS.md","SECURITY.md"]};const lite=governanceInventory(b);
 ok(lite.missing.length===0,"lite");ok(lite.liveChecks.every(z=>z.status==="unknown")&&!lite.qualified,"presence not enforcement");ok(governanceInventory({...b,profile:"standard"}).missing.includes("ci-definition"),"standard");ok(governanceInventory({...b,kind:"research"}).missing.includes("research-provenance"),"research");ok(governanceInventory({...b,profile:"advanced"}).missing.includes("decision-record"),"advanced");ok(governanceInventory({...b,profile:"critical"}).missing.includes("handoff"),"critical");ok(governanceInventory({...b,live:{gateRequired:false}}).liveChecks.find(z=>z.control==="gateRequired").status==="reported-missing","missing live");ok(governanceInventory({...b,live:{gateRequired:true}}).liveChecks.find(z=>z.control==="gateRequired").status==="reported-present","reported not proof");
 rejects(()=>governanceInventory({...b,files:["../x"]}),"path traversal");rejects(()=>governanceInventory({...b,live:{gateRequired:"yes"}}),"invalid fact");rejects(()=>governanceInventory({...b,profile:"max"}),"invalid profile");
 const own={...b,files:["README.md","AGENTS.md","SECURITY.md"]},live=r=>r.liveChecks.find(z=>z.control==="privateReporting").status;
 ok(governanceInventory(own).missing.join()==="license","open source needs a license by default");ok(governanceInventory({...own,audience:"private"}).missing.length===0&&governanceInventory({...own,audience:"source-visible"}).missing.length===0,"kept rights need no license file");ok(!governanceInventory({...own,profile:"advanced",audience:"private"}).missing.includes("contributing"),"private needs no contributing guide");
 ok(live(governanceInventory({...own,audience:"private",live:{privateReporting:true}}))==="not-applicable"&&live(governanceInventory({...b,live:{privateReporting:false}}))==="reported-missing"&&live(governanceInventory({...own,audience:"source-visible",live:{privateReporting:true}}))==="reported-present"&&live(governanceInventory(b))==="unknown","private reporting is a public repository control");rejects(()=>governanceInventory({...b,audience:"internal"}),"invalid audience");
 return n;
}
const dictionary=JSON.parse(readFileSync(new URL('../governance/labels.json',import.meta.url),'utf8'));
console.log('PASS: '+governanceCases(labelPlan,governanceInventory,dictionary)+' governance core assertions');
const facts={kind:'governance',risk:'low',size:'single',budget:'tight'};
const a=route(facts),b=route({...facts,writes:true,size:'multi'});
if(!a.skills.includes('repository-governance-bootstrap')||a.skills.includes('safe-git-ci-discipline')||!b.skills.includes('safe-git-ci-discipline')||!b.skills.includes('verification-integrity')||!b.phases.some(p=>p.primary==='repository-governance-bootstrap'))throw Error('governance route integration');
console.log('PASS: governance read-only/write routing');

// Templates: what each audience gets, and nothing that only works after a person notices it.
const base=new URL('../skills/repository-governance-bootstrap/templates/',import.meta.url);
const walk=(dir,at='')=>readdirSync(new URL(dir+at,base)).flatMap(x=>statSync(new URL(dir+at+x,base)).isDirectory()?walk(dir,at+x+'/'):[at+x]);
const text=p=>readFileSync(new URL(p,base),'utf8');
const sets=Object.fromEntries(['common','public','private'].map(a=>[a,walk(a+'/')]));
const need=(x,m)=>{if(!x)throw Error('template: '+m)};
for(const a of ['public','private'])for(const p of sets[a])need(!sets.common.includes(p),p+' is in common and '+a+'; cp -n would keep only the first');
need(sets.common.includes('AGENTS.template.md')&&!sets.common.includes('AGENTS.md'),'an AGENTS.md here would load as real rules');
need(Object.values(sets).every(s=>!s.some(p=>/^(LICENSE|COPYING)/.test(p))),'the owner chooses the license');
const names=new Set('__PROJECT__ __ONE_LINE_PURPOSE__ __MAIN_PATH__ __TEST_COMMAND__ __DEFAULT_BRANCH__ __OWNER__ __REPO__ __IN_SCOPE__ __OUT_OF_SCOPE__ __SUPPORTED_VERSIONS__ __WHO_HAS_ACCESS__ __CONTACT__ __PLAN__'.split(' '));
for(const a in sets)for(const p of sets[a])for(const m of text(a+'/'+p).matchAll(/__[A-Za-z_]+__/g))need(names.has(m[0]),'unknown placeholder '+m[0]+' in '+p);
for(const p of sets.private)need(!text('private/'+p).includes('security/advisories'),'private reporting does not exist on private repositories: '+p);
const gate=JSON.parse(text('public/governance/ruleset-main.json')).rules.find(r=>r.type==='required_status_checks').parameters.required_status_checks[0].context;need(new RegExp('^    name: '+gate+'$','m').test(text('common/.github/workflows/ci.yml')),'the ruleset requires a check the workflow does not report');
for(const a of ['public','private'])need(sets[a].includes('docs/GITHUB-SETUP.md'),a+' setup checklist, linked from docs/INDEX.md');
for(const p of ['SECURITY.md','.github/ISSUE_TEMPLATE/config.yml'])need((text('public/'+p).match(/https:[^)\s]+/g)||[]).some(u=>u==='https://github.com/__OWNER__/__REPO__/security/advisories/new'),p+' must link private reporting');
// Template links only resolve once applied, so the package link check skips this folder and this one applies each set.
for(const a of ['public','private']){
 const applied=new Map([...['common',a].flatMap(x=>sets[x].map(p=>[p.replace('AGENTS.template.md','AGENTS.md'),x+'/'+p])),['README.md'],...(a==='public'?[['LICENSE']]:[])]);
 for(const [p,src] of applied)if(src&&p.endsWith('.md'))for(const m of text(src).matchAll(/\]\(([^)#\s]+)/g))if(!m[1].includes('://'))need(applied.has(path.posix.join(path.posix.dirname(p),m[1])),'broken link once applied ('+a+'): '+p+' -> '+m[1]);
}
const labels=JSON.parse(text('common/governance/labels.json')),plan=labelPlan(labels,[]);
for(const f of ['bug','task']){const form=text('common/.github/ISSUE_TEMPLATE/'+f+'.yml');for(const l of JSON.parse(form.match(/^labels: (.*)$/m)[1]))need(plan.create.some(x=>x.name===l),'form label not in the dictionary: '+l);need(/required: true/.test(form),f+' has no required field');}
for(const m of text('common/.github/workflows/ci.yml').matchAll(/uses:\s*(\S+)/g))need(/@[a-f0-9]{40}$/.test(m[1]),'unpinned action');
for(const r of ['VISIBILITY.md','ISSUES.md'])need(existsSync(new URL('../references/'+r,base)),r);
console.log('PASS: governance templates ('+Object.values(sets).flat().length+' files)');
