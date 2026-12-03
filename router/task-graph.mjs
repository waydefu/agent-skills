// Dependency-aware planning inspired by https://github.com/mattpocock/skills/blob/fe3b143d813e0d9f0b22531e4e4c5f239745d643/skills/engineering/to-tickets/SKILL.md. Layers are candidates, not permission to parallelize.
export function taskGraph(tasks) {
  if(!Array.isArray(tasks)||tasks.length>1000)throw new TypeError("expected at most 1000 tasks");
  const graph=new Map();
  for(const t of tasks){if(!t||typeof t.id!=="string"||!t.id.trim()||graph.has(t.id)||!Array.isArray(t.blockedBy)||t.blockedBy.some(x=>typeof x!=="string")||new Set(t.blockedBy).size!==t.blockedBy.length)throw new TypeError("invalid or duplicate task");graph.set(t.id,t.blockedBy);}
  for(const [id,deps] of graph)for(const d of deps)if(d===id||!graph.has(d))throw new TypeError("invalid dependency: "+id+" -> "+d);
  const remaining=new Set(graph.keys()),done=new Set(),layers=[];
  while(remaining.size){const ready=[...remaining].filter(id=>graph.get(id).every(d=>done.has(d)));if(!ready.length)throw new TypeError("dependency cycle");layers.push(ready);for(const id of ready){remaining.delete(id);done.add(id);}}
  return layers;
}
