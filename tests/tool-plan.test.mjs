import {toolPlan} from '../router/tool-plan.mjs';
import {route} from '../router/route.mjs';
function test(toolPlan){
 let n=0;const c=(x,m)=>{if(!x)throw Error(m);n++};
 const t={kind:"edit",risk:"low"},b={operation:"references",nativeLsp:"verified",serena:"verified",textSearch:"verified",projectVerified:true,languageVerified:true,worktreeIsolated:true};
 c(toolPlan(t,b).navigation==="native-lsp","prefer native");
 c(toolPlan(t,{...b,nativeLsp:"unavailable"}).navigation==="serena","serena fallback");
 c(toolPlan(t,{...b,worktreeIsolated:false}).navigation==="text-search","wrong worktree");
 c(toolPlan(t,{...b,projectVerified:false}).navigation==="text-search","wrong project");
 c(toolPlan(t,{...b,languageVerified:false}).navigation==="text-search","bad language");
 c(toolPlan(t,{...b,operation:"rename"}).checks.length===2,"rename gates");
 c(toolPlan(t,{...b,operation:"literal"}).navigation==="text-search","literal");
 c(toolPlan(t,{...b,operation:"local-edit"}).navigation==="native-file-tools","local edit");
 c(toolPlan(t,{...b,operation:"structure",astGrep:"verified"}).navigation==="ast-grep","ast");
 c(toolPlan(t,{...b,operation:"structure",astGrep:"verified",languageVerified:false}).navigation==="text-search","ast unavailable grammar");
 const logs={operation:"logs",rtk:"verified",qualifiedRtk:true,rawRetained:true,outputContract:"summary"};
 c(toolPlan(t,logs).output==="rtk-preview","preview");
 for(const o of [{failure:true},{rawRetained:false},{qualifiedRtk:false},{existingRewriteHook:true},{outputContract:"complete"},{outputContract:"machine"},{outputContract:"security"},{outputContract:"gate"},{rtk:"unknown"}])c(toolPlan(t,{...logs,...o}).output==="raw","raw fallback "+JSON.stringify(o));
 for(const kind of ["gate","release","audit","ci","migration"])c(toolPlan({...t,kind},logs).output==="raw","protected "+kind);
 c(toolPlan({...t,risk:"high"},logs).output==="raw","high risk");
 c(toolPlan({...t,verificationClaim:true},logs).output==="raw","verification");
 c(!toolPlan(t,logs).installAuthorized&&!toolPlan(t,logs).dispatchAuthorized,"no permission");
 for(const x of [null,{operation:"invalid"},{operation:"logs",rtk:true},{operation:"logs",rawRetained:"yes"},{operation:"logs",unknown:true}]){let bad=false;try{toolPlan(t,x)}catch(e){bad=e instanceof TypeError}c(bad,"invalid input")}
 return n;
}
console.log('PASS: '+test(toolPlan)+' tool planner assertions');
const p=route({kind:'edit',risk:'low',size:'single',budget:'tight',tooling:{operation:'rename',nativeLsp:'verified',projectVerified:true,languageVerified:true,worktreeIsolated:true}});
if(p.tooling.navigation!=='native-lsp'||!p.checks.includes('verify-all-callers-and-build')||!p.checks.includes('claim-bound-evidence'))throw Error('tool integration');
console.log('PASS: tool route integration');
