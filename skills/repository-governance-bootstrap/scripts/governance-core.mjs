// Pure governance inventory and non-destructive label reconciliation.
export function labelPlan(dictionary,existing){
 if(!dictionary||dictionary.schemaVersion!==1||!Array.isArray(dictionary.labels)||!dictionary.labels.length||!Array.isArray(existing))throw new TypeError("invalid label inventory");
 const wanted=new Map(),seen=new Map();
 for(const x of dictionary.labels){if(!x||typeof x.name!=="string"||!x.name.trim()||x.name!==x.name.trim()||x.name.length>50||!/^[a-f0-9]{6}$/i.test(x.color)||typeof x.description!=="string"||x.description.length>100)throw new TypeError("invalid desired label");const k=x.name.toLowerCase();if(wanted.has(k))throw new TypeError("duplicate desired label");wanted.set(k,x);}
 for(const x of existing){if(!x||typeof x.name!=="string"||!x.name.trim()||typeof x.color!=="string"||!/^[a-f0-9]{6}$/i.test(x.color)||!(x.description===null||typeof x.description==="string"))throw new TypeError("invalid existing label");const k=x.name.toLowerCase();if(seen.has(k))throw new TypeError("duplicate existing label");seen.set(k,x);}
 const create=[],update=[],keep=[],unmanaged=[];
 for(const [k,x] of wanted){const y=seen.get(k);if(!y)create.push(x);else if(y.color.toLowerCase()!==x.color.toLowerCase()||(y.description??"")!==x.description)update.push({name:y.name,color:x.color,description:x.description});else keep.push(y.name);}
 for(const [k,x] of seen)if(!wanted.has(k))unmanaged.push(x.name);
 return {create,update,keep,unmanaged,delete:[]};
}
// audience: open-source needs a license file; source-visible and private keep their rights. Private vulnerability reporting exists on public repositories only.
export function governanceInventory({profile,kind,files,live={},audience="open-source"}){
 const profiles=["lite","standard","advanced","critical"],kinds=["software","research","content","prototype"],audiences=["open-source","source-visible","private"];
 if(!profiles.includes(profile)||!kinds.includes(kind)||!audiences.includes(audience)||!Array.isArray(files)||files.some(p=>typeof p!=="string"||!p||p.startsWith("/")||p.split("/").includes(".."))||!live||typeof live!=="object"||Array.isArray(live))throw new TypeError("invalid governance inventory");
 for(const k of Object.keys(live))if(!["prRequired","forcePushBlocked","deletionBlocked","gateRequired","gateObserved","readOnlyActions","securityReviewed","labelsSynced","privateReporting"].includes(k)||typeof live[k]!=="boolean")throw new TypeError("invalid live fact");
 const paths=new Set(files),hasAny=a=>a.some(p=>paths.has(p)),hasPrefix=p=>files.some(x=>x.startsWith(p));
 const controls=[["entry",hasAny(["README.md","README.rst"])],["license",hasAny(["LICENSE","LICENSE.md","COPYING"])],["agent-rules",hasAny(["AGENTS.md"])],["security-policy",hasAny(["SECURITY.md",".github/SECURITY.md"])],["architecture-index",hasAny(["docs/ARCHITECTURE.md","docs/architecture/README.md","ARCHITECTURE.md","docs/INDEX.md"])],["doc-index",hasAny(["docs/INDEX.md","docs/README.md"])],["ci-definition",hasPrefix(".github/workflows/")],["issue-template",hasPrefix(".github/ISSUE_TEMPLATE/")],["pr-template",hasAny([".github/pull_request_template.md",".github/PULL_REQUEST_TEMPLATE.md","PULL_REQUEST_TEMPLATE.md"])],["label-dictionary",hasAny(["governance/labels.json","governance/labels.yml","governance/labels.yaml"])],["contributing",hasAny(["CONTRIBUTING.md",".github/CONTRIBUTING.md"])],["decision-record",hasPrefix("docs/adr/")],["handoff",hasAny(["docs/HANDOFF.md","HANDOFF.md","CONTINUATION.md","docs/ledger-template.md"])],["research-provenance",hasPrefix("research/")||hasPrefix("docs/research/")]];
 const required=new Set(["entry","license","agent-rules","security-policy"]);
 if(profile!=="lite"){for(const x of ["architecture-index","doc-index","ci-definition","issue-template","pr-template","label-dictionary"])required.add(x);}
 if(profile==="advanced"||profile==="critical"){for(const x of ["contributing","decision-record","handoff"])required.add(x);}
 if(kind==="research")required.add("research-provenance");
 if(audience!=="open-source"){required.delete("license");required.delete("contributing");}
 const fileChecks=controls.map(([control,present])=>({control,status:present?"present":required.has(control)?"missing":"optional"}));
 const liveNames=["prRequired","forcePushBlocked","deletionBlocked","gateRequired","gateObserved","readOnlyActions","securityReviewed","labelsSynced","privateReporting"];
 const liveChecks=liveNames.map(control=>({control,status:control==="privateReporting"&&audience==="private"?"not-applicable":Object.hasOwn(live,control)?(live[control]?"reported-present":"reported-missing"):"unknown"}));
 return {profile,kind,audience,fileChecks,liveChecks,missing:fileChecks.filter(x=>x.status==="missing").map(x=>x.control),advisoryOnly:true,authorityGranted:false,qualified:false};
}
