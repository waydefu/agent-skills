import {readFileSync} from 'node:fs';
import {route} from '../router/route.mjs';
import {buildRules,matchRule,analyzeText} from '../skills/fiction-prose-craft/scripts/deai.mjs';
import {fingerprint} from '../skills/fiction-prose-craft/scripts/fingerprint.mjs';
import {detectionView} from '../skills/fiction-prose-craft/scripts/detection-view.mjs';
const book=JSON.parse(readFileSync(new URL('../skills/fiction-prose-craft/data/rules.json',import.meta.url),'utf8'));
const rules=buildRules(book);let n=0;const check=(v,m)=>{if(!v)throw Error(m);n++;};
for(const r of rules){for(const s of r.match??[])check(matchRule(r,s).length>0,r.id+' positive');for(const s of r.nomatch??[])check(matchRule(r,s).length===0,r.id+' negative');}
const simp='他的眼中闪过一丝复杂的情绪。',trad='他的眼中閃過一絲複雜的情緒。';
const report=s=>analyzeText(s,rules,book);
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
console.log('PASS: '+n+' domain rule, Traditional, fingerprint and routing assertions');
