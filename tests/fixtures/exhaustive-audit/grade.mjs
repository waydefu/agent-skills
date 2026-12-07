// Scores an exhaustive-audit ledger against the fixture answer key. Pure; no file access.
import { report } from '../../../skills/exhaustive-audit/scripts/ledger.mjs';

export function grade(ledger,key){
  const {full}=report(ledger,{summaryLimit:0});
  const paths=(e)=>new Set(e.locations.map(l=>l.path));
  const planted=key.planted.map(d=>{
    // A planted defect counts only when one entry covers every affected path with the expected
    // severity and dimension; split entries for one root cause or a wrong class are only partial.
    const hit=full.find(e=>d.paths.every(p=>paths(e).has(p))&&e.severity===d.severity&&e.dimension===d.dimension);
    const partial=!hit&&full.some(e=>d.paths.some(p=>paths(e).has(p)));
    return {id:d.id,detected:Boolean(hit),partial};
  });
  const falsePositives=key.controls.filter(c=>full.some(e=>paths(e).has(c.path))).map(c=>c.id);
  const missed=planted.filter(p=>!p.detected).map(p=>p.id);
  return {pass:missed.length===0&&falsePositives.length===0,planted,missed,falsePositives};
}
