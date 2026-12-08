import {readFileSync} from 'node:fs';
import {hookPayload,workerWanted} from './core.mjs';
const [host,event]=process.argv.slice(2);
function emit(){try {const body=readFileSync(new URL(event==='SubagentStart'?'./worker.txt':'./bootstrap.txt',import.meta.url),'utf8').trim();process.stdout.write(JSON.stringify(hookPayload(host,event,body))+'\n');}catch(err){console.error('agent-skills hook: '+err.message);process.exitCode=1;}}
const matcher=process.env.AGENT_SKILLS_SUBAGENT_MATCHER;
// Unset keeps the stdin-independent path; otherwise read agent_type, failing open after 1 s.
if(event!=='SubagentStart'||!matcher)emit();
else{let input='',done=false;const finish=()=>{if(done)return;done=true;if(workerWanted(matcher,input))emit();process.exit();};
  process.stdin.on('data',c=>{input+=c;});process.stdin.on('end',finish);process.stdin.on('error',finish);setTimeout(finish,1000);}
