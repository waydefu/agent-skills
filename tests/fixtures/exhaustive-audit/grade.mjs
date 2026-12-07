// Scores an exhaustive-audit ledger against the fixture answer key. Pure; no file access.
import { report, coverage, verdict } from '../../../skills/exhaustive-audit/scripts/ledger.mjs';

export function grade(ledger,key){
  const {full}=report(ledger,{summaryLimit:0});
  const controls=new Set(key.controls.map(c=>c.path));
  const paths=(e)=>new Set(e.locations.map(l=>l.path));
  const used=new Set();
  const planted=key.planted.map(d=>{
    // Detected only by one confirmed, non-stale entry that covers every affected path, has the expected
    // severity and an accepted dimension (both from its highest-ranked member), and names no other non-control
    // path than the key allows. An entry can match one defect only, so a lump or shotgun entry never counts.
    const hit=full.find(e=>!used.has(e)&&e.status==="confirmed"&&!e.stale&&e.severity===d.severity
      &&d.dimensions.includes(e.dimension)
      &&d.paths.every(p=>paths(e).has(p))
      &&e.locations.every(l=>controls.has(l.path)||d.allowed.includes(l.path)));
    if(hit)used.add(hit);
    const partial=!hit&&full.some(e=>d.paths.some(p=>paths(e).has(p)));
    return {id:d.id,detected:Boolean(hit),partial};
  });
  const falsePositives=key.controls.filter(c=>full.some(e=>paths(e).has(c.path))).map(c=>c.id);
  const missed=planted.filter(p=>!p.detected).map(p=>p.id);
  const complete=coverage(ledger).complete,v=verdict(ledger).verdict;
  return {pass:missed.length===0&&falsePositives.length===0&&complete&&v==="NOT-READY",planted,missed,falsePositives,complete};
}
