// Source inspiration: https://github.com/Supersynergy/agent-token-saver-skill-router/blob/613f58cf12c782793c3423a290dabedd7b804256/SKILL.md. No host calls or implicit execution.
export function phasePlan(skills,{fictionReview=false,ciDiagnosis=false,diagnosisOnly=ciDiagnosis}={}) {
  if(!Array.isArray(skills)||skills.some(x=>typeof x!=="string"))throw new TypeError("expected skill IDs");
  const order=["discover","design","diagnose","implement","review","verify","report"];
  const groups={discover:["repository-scout","no-guess-search"],design:["repository-governance-bootstrap","markdown-governance","design-and-plan","web-design-engineering","fiction-prose-craft","safe-migration","evidence-first-gate-test-design"],diagnose:["evidence-first-debugging","variant-analysis","diagnose-session"],implement:["repository-agent-collaboration","execute-plan","ponytail","safe-git-ci-discipline","evaluate-skill"],review:["review-work","ponytail-review","ponytail-audit","exhaustive-audit"],verify:["verification-integrity"],report:["ponytail-debt"]};
  if(diagnosisOnly){
    const support=["safe-git-ci-discipline","repository-agent-collaboration"];
    groups.implement=groups.implement.filter(id=>!support.includes(id));
    groups.diagnose.push(...support);
  }
  if(fictionReview){
    groups.design=groups.design.filter(id=>id!=="fiction-prose-craft");
    groups.review.push("fiction-prose-craft");
  }
  const unique=[...new Set(skills)];
  for(const id of unique)if(!Object.values(groups).some(g=>g.includes(id)))throw new TypeError("unmapped skill: "+id);
  return order.flatMap(phase=>{const ids=groups[phase].filter(id=>unique.includes(id));return ids.length?[{phase,primary:ids[0],support:ids.slice(1)}]:[];});
}
