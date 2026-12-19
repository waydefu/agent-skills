// Advisory tool selection; no installation, process or host calls.
export function toolPlan(task,input){
 const keys=["operation","nativeLsp","serena","astGrep","textSearch","projectVerified","languageVerified","worktreeIsolated","rtk","rawRetained","outputContract","existingRewriteHook","failure","qualifiedRtk"];
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!keys.includes(k)))throw new TypeError("invalid tooling facts");
 const ops=["none","literal","symbol","references","structure","rename","local-edit","logs"];
 if(!ops.includes(input.operation))throw new TypeError("invalid operation");
 const writeOperation=['rename','local-edit'].includes(input.operation);
 if(task.kind==='repository-scout'&&(task.writes===true||writeOperation))throw new TypeError('repository scout is read-only; write tooling rejected');
 if(task.writes===false&&writeOperation)throw new TypeError('read-only task (writes false, or not set for a read-only kind); write tooling rejected');
 const states=["verified","unavailable","unknown"];
 for(const k of ["nativeLsp","serena","astGrep","textSearch","rtk"])if(k in input&&!states.includes(input[k]))throw new TypeError("invalid "+k);
 for(const k of ["projectVerified","languageVerified","worktreeIsolated","rawRetained","existingRewriteHook","failure","qualifiedRtk"])if(k in input&&typeof input[k]!=="boolean")throw new TypeError("invalid "+k);
 if("outputContract" in input&&!["complete","summary","machine","security","gate"].includes(input.outputContract))throw new TypeError("invalid output contract");
 const op=input.operation,notes=[],checks=[],fallback=input.textSearch==="verified"?"text-search":"native-file-tools";
 let navigation="none",output="raw";
 const semantic=input.projectVerified&&input.languageVerified&&input.worktreeIsolated;
 if(["symbol","references","rename"].includes(op)){
   if(semantic&&input.nativeLsp==="verified")navigation="native-lsp";
   else if(semantic&&input.serena==="verified")navigation="serena";
   else {navigation=fallback;notes.push("Semantic readiness unverified; text matches are candidates, not exhaustive references.");}
   if(op==="rename")checks.push("confirm-symbol-identity-and-write-authority","verify-all-callers-and-build");
 }else if(op==="structure"){navigation=input.astGrep==="verified"&&input.languageVerified?"ast-grep":fallback;checks.push("validate-structural-matches");}
 else if(op==="literal")navigation=fallback;
 else if(op==="local-edit")navigation="native-file-tools";
 if(op==="logs"){
   if(input.rtk==="verified"&&input.qualifiedRtk&&input.rawRetained&&input.outputContract==="summary"&&!input.failure&&!input.existingRewriteHook&&task.risk!=="high"&&!["gate","release","audit","ci","migration"].includes(task.kind)&&!task.verificationClaim){output="rtk-preview";checks.push("retain-original-exit-and-raw-evidence","recover-raw-on-uncertainty");}
   else notes.push("Raw output required or RTK readiness/benefit not established.");
 }
 if(input.existingRewriteHook)notes.push("Do not stack another command-rewrite hook.");
 return {navigation,output,checks,notes,advisoryOnly:true,installAuthorized:false,dispatchAuthorized:false};
}
