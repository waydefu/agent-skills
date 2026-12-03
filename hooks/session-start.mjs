import {readFileSync} from 'node:fs';
import {hookPayload} from './core.mjs';
const [host,event]=process.argv.slice(2);
try {const body=readFileSync(new URL(event==='SubagentStart'?'./worker.txt':'./bootstrap.txt',import.meta.url),'utf8').trim();process.stdout.write(JSON.stringify(hookPayload(host,event,body))+'\n');}catch(err){console.error('agent-skills hook: '+err.message);process.exitCode=1;}
