import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {toolPlan} from '../router/tool-plan.mjs';
import {route} from '../router/route.mjs';
import {buildRules,matchRule,analyzeText} from '../skills/fiction-prose-craft/scripts/deai.mjs';
import {fingerprint,drift,compareTexts,renderDrift,renderCompare,renderFingerprint} from '../skills/fiction-prose-craft/scripts/fingerprint.mjs';
import {detectionView} from '../skills/fiction-prose-craft/scripts/detection-view.mjs';
const book=JSON.parse(readFileSync(new URL('../skills/fiction-prose-craft/data/rules.json',import.meta.url),'utf8'));
const rules=buildRules(book);let n=0;const check=(v,m)=>{if(!v)throw Error(m);n++;};
for(const r of rules){for(const s of r.match??[])check(matchRule(r,s).length>0,r.id+' positive');for(const s of r.nomatch??[])check(matchRule(r,s).length===0,r.id+' negative');}
const simp='他的眼中闪过一丝复杂的情绪。',trad='他的眼中閃過一絲複雜的情緒。';
const report=s=>analyzeText(s,rules,book);
const idiom='  > 😀 她仍心有餘悸。';
const idiomHit=report(idiom).rules.find(r=>r.id==='cliche.emotion-idiom')?.hits[0];
check(idiomHit?.match==='心有餘悸'&&idiom.slice(idiomHit.column-1,idiomHit.column-1+idiomHit.match.length)===idiomHit.match,'curated idiom preserves UTF-16 source');
for(const phrase of ['熱淚盈眶','淚流滿面','如釋重負']){
  const original='  > 😀 她'+phrase+'。';
  const hit=report(original).rules.find(r=>r.id==='cliche.emotion-idiom')?.hits[0];
  check(hit?.line===1&&hit.column===9&&hit.match===phrase&&original.slice(hit.column-1,hit.column-1+hit.match.length)===phrase,'curated Traditional idiom '+phrase);
}
check(!report('第一章：如釋重負\n她捧著花回家。').rules.some(r=>r.id==='cliche.emotion-idiom'),'chapter title excluded');
check(detectionView('淚痕、負重')==='淚痕、負重','no global tears/burden coercion');
const simileDensity=fingerprint(['雨聲仿佛遠去。']).density.simile;
check(simileDensity>0,'baseline simile detected');
for(const alias of ['仿佛','仿彿','彷佛','彷彿']){
  const text='雨聲'+alias+'遠去。';
  check(report(text).rules.find(r=>r.id==='structure.simile-density')?.hits[0]?.match===alias,'simile alias preserved');
  check(fingerprint([text]).density.simile===simileDensity,'simile alias parity');
}
check(detectionView('餘糧、彷徨').includes('餘')&&detectionView('餘糧、彷徨').includes('彷'),'no global coercion');
check(report(simp).index===6&&report(trad).index===6,'original Traditional regression');
for(const r of report('  > '+trad).rules)for(const h of r.hits)check(('  > '+trad).slice(h.column-1,h.column-1+h.match.length)===h.match,'original offset');
check(detectionView(trad).length===trad.length,'length preserved');
check(report('她看了看門外。他把信折好，放回桌上。').index===0,'neutral Traditional');
check(analyzeText(trad,buildRules(book,{allow:['cliche']}),book).rules.every(r=>r.category!=='cliche'),'explicit exception');
let blocked=false;try{report('字'.repeat(200001))}catch(e){blocked=e instanceof TypeError;}check(blocked,'bounded input');
const fp=fingerprint(['他走了。「等等！」她喊。他沒回頭。']);check(fp.sentences===3&&fp.han===11&&fp.dialogueRatio===0.18,'fingerprint Traditional dialogue');
const task={kind:'lookup',risk:'low',size:'single',budget:'tight'};
for(const [kind,id] of [['web-design','web-design-engineering'],['fiction','fiction-prose-craft'],['repository-scout','repository-scout']]){const d=route({...task,kind});check(d.skills.includes(id)&&d.phases.some(p=>p.primary===id||p.support.includes(id)),kind+' route/phase');check(!d.skills.includes('safe-git-ci-discipline'),kind+' readonly');}
check(!route(task).skills.some(x=>['web-design-engineering','fiction-prose-craft','repository-scout'].includes(x)),'no unrelated preload');
check(route({...task,kind:'feature',webDesign:true}).skills.includes('web-design-engineering'),'web feature composition');
check(route({...task,kind:'review',fictionProse:true}).skills.includes('fiction-prose-craft'),'fiction review composition');
const prose=route({...task,kind:'fiction',writes:true,size:'multi'});check(prose.skills.includes('safe-git-ci-discipline')&&prose.skills.includes('verification-integrity')&&!prose.skills.includes('ponytail')&&!prose.skills.includes('ponytail-review'),'fiction write discipline without code polish');
blocked=false;try{route({...task,kind:'repository-scout',writes:true})}catch(e){blocked=e instanceof TypeError;}check(blocked,'scout write rejected');

const reject=(fn,cls,label)=>{let err;try{fn()}catch(e){err=e;}check(err instanceof cls,label);};
const scout={...task,kind:'repository-scout'};
for(const op of ['rename','local-edit']){
  reject(()=>route({...scout,tooling:{operation:op}}),TypeError,'scout route '+op);
  reject(()=>toolPlan(scout,{operation:op}),TypeError,'scout toolPlan '+op);
}
for(const op of ['literal','references','symbol','structure','none','logs'])check(route({...scout,tooling:{operation:op}}).tooling.advisoryOnly,'scout read '+op);
check(route({...task,kind:'edit',tooling:{operation:'local-edit'}}).tooling.navigation==='native-file-tools','authorized edit unaffected');
const single='「門沒鎖。然而，雨停了。」', multi='「門沒鎖。\n然而，雨停了。」';
for(const s of [single,multi,'「門沒鎖。\r\n  > 然而，雨停了。」','“門沒鎖。\n『然而，雨停了。』”','"門沒鎖。\n然而，雨停了。"']){
  const out=report(s), hit=out.rules.find(r=>r.id==='dialogue.essay-connector')?.hits[0];
  check(Boolean(hit)&&!out.rules.some(r=>r.id==='connector.common'),'multiline dialogue rules');
  check(out.dialogueRatio===1&&fingerprint([s]).dialogueRatio===1,'multiline dialogue ratio');
  check(s.split('\n')[hit.line-1].slice(hit.column-1,hit.column-1+hit.match.length)==='然而','multiline original coordinates');
}
check(report('「門沒鎖。\n然而，雨停了。」\n然而，天亮了。').rules.some(r=>r.id==='connector.common'),'closing quote restores narrative');
check(fingerprint(['「門沒鎖。','然而，雨停了。']).dialogueRatio===0.38,'new document resets quotes');
check(fingerprint(['"門沒鎖。','然而，雨停了。']).dialogueRatio===0.38,'straight quote resets at document boundary');
for(const texts of [[],[''],[' \r\n'],['# 標題\n第二節'],['第一萬章'],['---\nname: 範例\n---\n# 標題']]){
  const empty=fingerprint(texts);
  check(empty.status==='insufficient-evidence','empty/title fingerprint');
  check(drift(empty,fp).status==='insufficient-evidence'&&drift(fp,empty).offCount===null,'empty drift');
  check(drift(empty,empty).verdict==='证据不足','two empty samples');
  check(compareTexts(texts,[single]).status==='insufficient-evidence','empty compare');
  check(renderFingerprint(empty).includes('证据不足')&&renderDrift(drift(empty,fp),'test').includes('证据不足')&&renderCompare(compareTexts(texts,[single])).includes('证据不足'),'empty render');
}
reject(()=>fingerprint(['字'.repeat(100001),'字'.repeat(100000)]),RangeError,'aggregate overflow');
reject(()=>fingerprint(Array(33).fill('字')),RangeError,'document count');
reject(()=>fingerprint([null]),TypeError,'invalid document');
reject(()=>compareTexts(['字'.repeat(100001)],['字'.repeat(100000)]),RangeError,'comparison aggregate overflow');
reject(()=>compareTexts(Array(16).fill('字'),Array(17).fill('字')),RangeError,'comparison document count');
check(fingerprint(Array(32).fill('字')).han===32,'legal doc boundary');
check(fingerprint(['字。'.repeat(100000)]).han===100000,'legal aggregate boundary');
check(drift(fp,fp).status==='ok'&&drift(fp,fp).offCount===0,'nonempty drift unchanged');

// Exercise the actual CLI contract (native Node only).
const cli=fileURLToPath(new URL('../router/cli.mjs',import.meta.url));
for(const op of ['local-edit','rename','literal','references']){
  const result=spawnSync(process.execPath,[cli,JSON.stringify({...scout,tooling:{operation:op}})],{encoding:'utf8',timeout:10000});
  if(['local-edit','rename'].includes(op))check(result.status===2&&/read-only/.test(result.stderr)&&!result.stdout,'CLI rejects '+op);
  else check(result.status===0&&JSON.parse(result.stdout).tooling.advisoryOnly,'CLI accepts '+op);
}
console.log('PASS: '+n+' domain rule, Traditional, fingerprint and routing assertions');

