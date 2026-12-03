import {readFileSync} from 'node:fs';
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
 rejects(()=>governanceInventory({...b,files:["../x"]}),"path traversal");rejects(()=>governanceInventory({...b,live:{gateRequired:"yes"}}),"invalid fact");rejects(()=>governanceInventory({...b,profile:"max"}),"invalid profile");return n;
}
const dictionary=JSON.parse(readFileSync(new URL('../governance/labels.json',import.meta.url),'utf8'));
console.log('PASS: '+governanceCases(labelPlan,governanceInventory,dictionary)+' governance core assertions');
const facts={kind:'governance',risk:'low',size:'single',budget:'tight'};
const a=route(facts),b=route({...facts,writes:true,size:'multi'});
if(!a.skills.includes('repository-governance-bootstrap')||a.skills.includes('safe-git-ci-discipline')||!b.skills.includes('safe-git-ci-discipline')||!b.skills.includes('verification-integrity')||!b.phases.some(p=>p.primary==='repository-governance-bootstrap'))throw Error('governance route integration');
console.log('PASS: governance read-only/write routing');
