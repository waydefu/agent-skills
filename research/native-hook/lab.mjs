import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {closeSync, mkdtempSync, openSync, readFileSync, realpathSync, rmSync, writeFileSync} from 'node:fs';
import {join, relative, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
const hosts = ['claude', 'codex', 'muse'];
const events = ['SessionStart', 'SubagentStart'];
const valid = hosts.flatMap(host => events.map(event => [host, event]));
const invalid = [[], ['claude'], ['unknown','SessionStart'], ['claude','unknown'], ['','SessionStart'], ['claude','']];
const extras = [
  [['claude','SessionStart'], '{ broken stdin'],
  [['muse','SubagentStart','ignored'], ''],
  [['codex','SessionStart'], '{"plugin_test":true}']
];
const inputs = ['hooks/session-start.mjs','hooks/core.mjs','hooks/bootstrap.txt','hooks/worker.txt',
  'research/native-hook/hook.c','research/native-hook/lab.mjs'];
const flags = ['-std=c17','-pedantic-errors','-O2','-Wall','-Wextra','-Werror','-fPIE','-pie'];
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const sourceHashes = () => Object.fromEntries(inputs.map(name => [name, hash(readFileSync(join(root,name)))]));
const env = {...process.env};
delete env.NODE_OPTIONS;
delete env.NODE_PATH;

function run(exe, args, cwd, stdinPath, timeout = 5000) {
  const fd = stdinPath === undefined ? undefined : openSync(stdinPath, 'r');
  let p;
  try {
    p = spawnSync(exe, args, {cwd, env, stdio:[fd ?? 'ignore','pipe','pipe'],
      timeout, shell:false, maxBuffer: 256*1024});
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
  if (p.error || p.signal || p.status === null)
    throw new Error(exe + ': ' + (p.error?.code ?? p.signal ?? 'no exit status'));
  return {status:p.status, stdout:p.stdout, stderr:p.stderr};
}

function required(exe, args, cwd, timeout) {
  const p = run(exe, args, cwd, undefined, timeout);
  if (p.status !== 0) throw new Error(exe + ' failed: ' + p.stderr.toString('utf8').slice(0, 1000));
  return p.stdout.toString('utf8').trim();
}

function checkPin(pin) {
  assert.match(pin, /^[a-f0-9]{40}$/);
  assert.equal(required('git',['rev-parse','HEAD'],root),pin,'checkout is not pinned');
  assert.equal(required('git',['status','--porcelain','--untracked-files=all','--',...inputs],root),
    '', 'source inputs differ from reviewed commit');
}

const ref = (args, dir, input) => run(process.execPath,[join(root,inputs[0]),...args],dir,input);

function framesFor(dir) {
  const outputs = new Map();
  for (const [host,event] of valid) {
    const p = ref([host,event],dir);
    assert.equal(p.status,0);
    assert.equal(p.stderr.length,0);
    assert.equal(p.stdout.at(-1),10);
    assert.equal([...p.stdout].filter(x=>x===10).length,1);
    const body = readFileSync(join(root, event==='SubagentStart' ? inputs[3] : inputs[2]),'utf8').trim();
    const want = {additionalContext:body};
    assert.deepEqual(JSON.parse(p.stdout),host==='muse' ? want : {hookSpecificOutput:{hookEventName:event,...want}});
    outputs.set(host+event,p.stdout);
  }
  for (const event of events) assert.deepEqual(outputs.get('claude'+event),outputs.get('codex'+event));
  return ['claude','muse'].flatMap(host=>events.map(e=>outputs.get(host+e)));
}

function header(frames) {
  // Tokenize bytes before splitting lines, including the last partial row.
  return frames.map((p,i)=>{
    const bytes=[...p];
    const rows=[];
    for(let j=0;j<bytes.length;j+=12)
      rows.push('  '+bytes.slice(j,j+12).map(x=>'0x'+x.toString(16).padStart(2,'0')).join(', ')+',');
    return 'static const unsigned char p'+i+'[] = {\n'+rows.join('\n')+'\n};\n';
  }).join('')+'static const struct payload frames[] = {\n'+frames.map((_,i)=>'  {p'+i+', sizeof p'+i+'},').join('\n')+'\n};\n';
}

function parity(binary, dir) {
  const cases=[...valid,...invalid].map(a=>[a,'{}']).concat(extras);
  // Both implementations ignore stdin; a file avoids a race with a child
  // exiting before spawnSync has delivered the piped fixture.
  const fixtures = mkdtempSync(join(dir,'stdin-'));
  const stdinPath = join(fixtures,'payload');
  try {
    for (const [a,input] of cases) {
      writeFileSync(stdinPath,input);
      const want=ref(a,dir,stdinPath);
      if (invalid.includes(a))
        assert.deepEqual(want,{status:1,stdout:Buffer.alloc(0),stderr:Buffer.from('agent-skills hook: invalid hook arguments\n')});
      else assert.equal(want.status,0);
      assert.deepEqual(run(binary,a,dir,stdinPath),want,'parity: '+JSON.stringify(a));
    }
  } finally {
    rmSync(fixtures,{recursive:true,force:true});
  }
  return cases.length;
}

function main() {
  const [mode,pin,location,...rest] = process.argv.slice(2);
  if (!['build','verify'].includes(mode) || !location || rest.length)
    throw new Error('usage: node lab.mjs build|verify <40-char reviewed HEAD> <existing scratch parent or bundle>');
  const dir = realpathSync(location);
  const rel = relative(root,dir);
  if (rel!== '..' && !rel.startsWith('..'+sep))
    throw new Error('scratch must be outside the repo');
  checkPin(pin);
  const sources=sourceHashes();
  const frameBytes=framesFor(dir);
  assert.deepEqual(sourceHashes(),sources,'source inputs changed during generation');
  const rendered=header(frameBytes);
  const frameHashes=frameBytes.map(hash);
  if (mode==='verify') {
    const m=JSON.parse(readFileSync(join(dir,'manifest.json'),'utf8'));
    assert.equal(m.schema,1);
    assert.equal(m.pin,pin,'stale snapshot: pin mismatch');
    assert.deepEqual(m.sources,sources,'stale snapshot: source digest mismatch');
    assert.deepEqual(m.frames,frameHashes,'stale snapshot: payload digest mismatch');
    assert.equal(readFileSync(join(dir,'payloads.h'),'utf8'),rendered);
    assert.equal(m.binary,hash(readFileSync(join(dir,'hook-native'))),'artifact digest mismatch');
    console.log('PASS: artifact matches reviewed source and recorded digest; not executed');
    return;
  }
  const bundle = mkdtempSync(join(dir,'native-hook-'));
  try {
    writeFileSync(join(bundle,'payloads.h'),rendered,{flag:'wx'});
    const compiler=required('cc',['--version'],bundle).split('\n')[0];
    const target=required('cc',['-dumpmachine'],bundle);
    required('cc',[...flags,'-I',bundle,join(root,inputs[4]),'-o','hook-native'],bundle,30000);
    const binary=join(bundle,'hook-native');
    const cases=parity(binary,bundle);
    checkPin(pin);
    assert.deepEqual(sourceHashes(),sources,'source inputs changed during build');
    const m={schema:1,pin,sources,frames:frameHashes,binary:hash(readFileSync(binary)),
      compiler,target,flags,node:process.version,cases};
    writeFileSync(join(bundle,'manifest.json'),JSON.stringify(m,null,2)+'\n',{flag:'wx'});
    console.log(bundle);
  } catch (e) {
    rmSync(bundle,{recursive:true,force:true});
    throw e;
  }
}

try { main(); } catch (e) {
  console.error('native hook lab: '+e.message);
  process.exitCode=1;
}
