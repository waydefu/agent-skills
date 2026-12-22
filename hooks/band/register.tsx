import { route } from '../../router/route.mjs'
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { boardHtml, tasksFrom } from './board'
import { replaceLedger } from './ledger'
import { CATALOG } from './catalog'
import type { Skill } from './catalog'
import type { Band } from './types'
import type { Tone } from './metrics'
import {
  GREP_DEFS,
  NO_TOKENS,
  addTokens,
  addedLines,
  callsIn,
  lightSvg,
  defsIn,
  duplicateOf,
  elapsed,
  hits,
  isCode,
  isSource,
  isTestCommand,
  mainModel,
  markdown,
  MODEL_PATTERN,
  parseDefs,
  resume,
  snapshot,
  testResult,
  sessionTitle,
  taskKey,
  TITLE_RECORD,
  upsertCsv,
  wrapText,
} from './metrics'

// Ported from Ponytail 5.3.2 hooks/band (MIT, ../../skills/LICENSE-Ponytail). Changes: the level is the router's
// per-task choice unless the person sets one (band buttons or /task-mode), kept in the `mode` atom ('' = auto); no webhook, since the plugin sends nothing off the
// machine; the skill buttons put this plugin's commands in the prompt box; no metrics row (the board has the numbers); /task-band hides it; it stands down while upstream Ponytail is on. The ledger path is unchanged,
// so an existing Ponytail board keeps its history.
const MODES = ['auto', 'off', 'lite', 'full', 'ultra']
// What each level does, beside its button in the level menu.
// Every hint fits a card's two lines (seven Chinese characters a line); tests/band-core checks them.
export const MODE_HINTS: Record<string, string> = {
  auto: '自動決定精簡程度，不確定選它',
  off: '不刻意精簡，照平常方式寫',
  lite: '照做完，再提醒更省事的做法',
  full: '只寫必要的程式，測試照留',
  ultra: '先問需不需要，能不做就不做',
}
// The Chinese name each level is shown under, always with its code (the code is what /task-mode takes).
export const MODE_NAMES: Record<string, string> = { auto: '自動', off: '關閉', lite: '輕度', full: '標準', ultra: '極致' }
export const TOOL_HINTS = {
  copy: '複製花費、時間與測試結果',
  board: '在瀏覽器看所有工作的紀錄',
  update: '第一次只檢查版本，不安裝',
  apply: '下一步：再按一次才安裝',
}
// Each level's own color, a theme key so it follows the person's theme; red stays for errors.
const MODE_COLORS: Record<string, string> = { auto: 'suggestion', off: 'inactive', lite: 'success', full: 'claude', ultra: 'merged' }
// The three Ponytail commands are filed by what they do (the catalog, generated from SKILL.md, keeps them under
// 精簡模式); the level skill itself has no list: the level menu is its panel. A search still finds it, dimmed.
const MOVED: Record<string, string> = { 'ponytail-audit': '倉庫治理', 'ponytail-debt': '倉庫治理', 'ponytail-review': '審查與驗證' }
export const categoryOf = (s: Skill) => MOVED[s.id] ?? s.category
const LISTED = CATALOG.filter(s => categoryOf(s) !== '精簡模式')
// What runs comes first, so a search's first screen is not spent on a card that cannot be pressed.
const findSkills = (query: string) => CATALOG.filter(s => s.id.includes(query) || s.zh.includes(query)).sort((a, b) => Number(b.runnable) - Number(a.runnable))
export const CATEGORIES = [...new Set(LISTED.map(categoryOf))]
// The button that opens each panel: where the focus goes back to when the panel closes.
const ENTRY = { levels: 'mode', tools: 'details', skills: 'skills-direct' } as const
const EMPTY: Band = {
  model: '',
  cost: 0,
  spent: null,
  turns: 0,
  turnCosts: [],
  tokens: NO_TOKENS,
  busyMs: 0,
  name: '',
  project: '',
  session: '',
  transcript: '',
  reused: [],
  created: [],
  removed: [],
  used: [],
  openCallers: [],
  tests: { state: 'none' },
  panel: '',
  hidden: false,
  category: '',
}
// The counters of one task: what a new session or /clear starts over.
const TASK = {
  preview: undefined, query: '', page: 0,
  spent: null,
  turns: 0,
  turnCosts: [],
  tokens: NO_TOKENS,
  busyMs: 0,
  name: '',
  model: '',
  reused: [],
  created: [],
  removed: [],
  used: [],
  openCallers: [],
  tests: { state: 'none' as const },
}
const band = atom({ plugin: 'agent-skills', key: 'band' } as const, EMPTY)
// The level the person set ('' = auto). It lasts with the transcript, so a resume or a fork draws what the model was told; /clear starts at auto.
const mode = atom({ plugin: 'agent-skills', key: 'mode' } as const, '')
// The update button: '' idle, 'busy' while a check or install runs, 'ready' after a check found a newer commit.
const updating = atom({ plugin: 'agent-skills', key: 'update' } as const, '')
// 'busy:<ms>' older than this is a run that was cut off (the band was unloaded mid-run); the button works again.
const UPDATE_STALE_MS = 10 * 60 * 1000
// The detached install: $0 the installer, $1 the log, $2 the commit; the log is started over and ends with `install-exit: <code>`.
export const INSTALL_RUN = 'bash "$0" --ref "$2" >"$1" 2>&1 </dev/null; echo "install-exit: $?" >>"$1"'
// Detached with its own stdio closed: an outer shell keeping the host's pipes open would hold the call until it times out.
export const INSTALL_LAUNCH = 'if command -v setsid >/dev/null; then setsid -f sh -c "$3" "$0" "$1" "$2" >/dev/null 2>&1 </dev/null; else nohup sh -c "$3" "$0" "$1" "$2" >/dev/null 2>&1 </dev/null & fi'
// How the last install ended, from the end of its log; '' when there is none or it has not finished.
async function lastInstall($: EngineInterface, log: string) {
  const code = /^install-exit: (\d+)\s*$/m.exec((await $.fs.read(log).catch(() => '')).slice(-2000))?.[1]
  return code === undefined ? '' : code === '0' ? `上次更新已完成（紀錄：${log}）\n` : `上次更新失敗（結束碼 ${code}），紀錄：${log}\n`
}
function previewSha(state: string, now: number) {
  const match = /^ready:(\d+):([a-f0-9]{40})$/.exec(state)
  if (!match) return undefined
  const age = now - Number(match[1])
  return age >= 0 && age < UPDATE_STALE_MS ? match[2] : undefined
}
// State kept from an older version of the band lacks newer fields.
const load = async ($: EngineInterface): Promise<Band> => ({ ...EMPTY, ...(await read($, band)) })

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])]
// A used skill as the band keeps it: this plugin's own as `agent-skills:<catalog id>`, whether the engine named it with
// the prefix or said so in `pluginName`; any other as the engine named it, so a person's own `review-work` is not ours.
const usedKey = (skill: string, pluginName?: string) =>
  pluginName === 'agent-skills' || skill.startsWith('agent-skills:') ? `agent-skills:${skill.replace(/^agent-skills:/, '')}` : skill
const usedName = (key: string) => CATALOG.find(s => `agent-skills:${s.id}` === key)?.zh ?? key
const base = (path: string) => path.replace(/\/+$/, '').split('/').pop() ?? path

// Windows sets USERPROFILE, not HOME.
const home = async ($: EngineInterface) => (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE'))

// `/task-band` keeps the choice across sessions in the store, and in the band so the row redraws.
// What the model reads about the level: the router takes a set level as `mode`.
const levelText = (level: string) =>
  level === ''
    ? 'The person set the Ponytail level back to auto (task band or /task-mode): the agent-router picks the mode per task again, and no level the person set earlier applies.'
    : `The person set the Ponytail level for this session to ${level} (task band or /task-mode). The agent-router receives it as mode "${level}" for each task, in place of its per-task choice, until the person picks auto. Required safety, tests and the person's requirements stay in force.`

// A thread resends the system prompt it first recorded, so a change mid-thread reaches the model as a row of its own,
// sent with the next request at no turn; the prompt section covers a new thread and a compaction.
// The level whose notice failed: choosing it again sends it, even where undoing the choice failed too.
let unsent: string | undefined
export async function changeLevel(level: string, write: (change: (previous: string) => string) => Promise<unknown>, notify: (text: string) => Promise<unknown>) {
  let before = level
  await write(prev => ((before = prev), level))
  if (before === level && unsent !== level) return
  try {
    await notify(levelText(level))
    unsent = undefined
  } catch (error) {
    unsent = level
    await write(current => current === level ? before : current).catch(() => undefined)
    throw error
  }
}

// Said when the notice to the model failed: choosing the same level again sends it.
export const LEVEL_UNSYNCED = '等級尚未同步給模型；再選一次可重試'

async function setLevel($: EngineInterface, level: string) {
  await changeLevel(level,
    change => update($, mode, change, { lasts: 'transcript' }),
    text => $.session.append({ message: { type: 'user', content: [{ type: 'text', text }] } }))
  // Only a redraw: the notice is already sent, so a failure here is not an unsynced level.
  await update($, band, b => ({ ...b, preview: undefined })).catch(() => undefined)
}

const storedHidden = async ($: EngineInterface) => (await $.store.get('hidden')) === true

// Upstream Ponytail draws the same band and writes the same ledger rows; while it is on, this one stands down.
async function upstreamBand($: EngineInterface): Promise<boolean> {
  const plugins = await $.state.get({ plugin: 'engine', key: 'plugins' }).catch(() => undefined)
  return Array.isArray(plugins) && plugins.some(p => p.name === 'ponytail' && p.state === 'enabled')
}

type Options = { readonly [field: string]: unknown }

// The session's sidebar name. grep, because $.fs.read refuses files over 4 MiB and transcripts grow past that.
// shortcut: without grep (Windows) only a transcript under 4 MiB is read; findstr would lift that.
async function readTitle($: EngineInterface, transcript: string): Promise<string | undefined> {
  if (transcript === '') return undefined
  const grep = await $.process.run(['grep', '-F', TITLE_RECORD, transcript]).catch(() => undefined)
  const text = grep !== undefined && grep.exitCode <= 1 ? grep.stdout : await $.fs.read(transcript).catch(() => '')
  return sessionTitle(text)
}

// The model that wrote most of the session's replies, so the board can tell models apart.
async function readModel($: EngineInterface, transcript: string): Promise<string> {
  if (transcript === '') return ''
  const grep = await $.process.run(['grep', '-o', MODEL_PATTERN, transcript]).catch(() => undefined)
  return grep?.exitCode === 0 ? mainModel(grep.stdout) : ''
}

// Where the task ledgers and the board live.
// shortcut: ~/.config only (XDG respected); Windows would want %APPDATA%.
async function ledgerDir($: EngineInterface) {
  return `${(await $.env.get('XDG_CONFIG_HOME')) ?? `${await home($)}/.config`}/ponytail/band`
}

const ledgerFile = (dir: string, project: string) => `${dir}/${project.replace(/[^\w.-]/g, '_')}.csv`

// A main turn can run for hours (subagents, background reviews, compactions): while it runs, the shown cost and the
// task's row are brought up to date at most this often, on a subagent's turn end or a tool call, so a turn that is cut
// off (Termux killed, a crash) keeps what it spent. The main turn's end always writes.
export const CHECKPOINT_MS = 60_000

// After every turn, and while a long one runs: the task's row in a CSV per project.
async function record($: EngineInterface, b: Band, options: Options) {
  const startedAt = (await $.session.usage()).startedAt
  const row = snapshot(b, startedAt, await read($, mode))
  if (options.ledger !== false && b.project !== '') {
    const dir = await ledgerDir($)
    const file = ledgerFile(dir, b.project)
    try {
      await replaceLedger($, file, existing => upsertCsv(existing, row))
    } catch {
      return $.ui.status('任務列：無法寫入任務紀錄，請檢查權限及鎖定狀態')
    }
    // The board is a plain file a refresh rereads, so it is rebuilt with every row.
    await writeBoard($, dir).catch(() => $.ui.status('已保存任務紀錄，看板更新失敗'))
  }
}

// When each session's row was last written (the clock's ms), for CHECKPOINT_MS; a new session.start starts it over.
const lastWrite = new Map<string, number>()
// One ledger write at a time, each from the band as it is when its turn comes, so rows land in the order the band
// changed.
let writing: Promise<unknown> = Promise.resolve()
function book($: EngineInterface, options: Options) {
  writing = writing.catch(() => undefined).then(async () => record($, await load($), options))
  return writing
}

// Mid-turn: only the cost so far, once a minute at most. Turns, the last turn's cost and its baseline wait for the
// main turn's end.
async function checkpoint($: EngineInterface, options: Options) {
  const now = await $.clock.now()
  const session = await $.session.id()
  const last = lastWrite.get(session)
  // A clock behind the last write (the system time set back) is no reason to wait.
  if (last !== undefined && now >= last && now - last < CHECKPOINT_MS) return
  lastWrite.set(session, now)
  if (await upstreamBand($)) return
  const usd = (await $.session.usage()).cost?.usd
  // Never below what the band shows: a turn's end that read a newer cost while this read was under way wins. /clear
  // empties spent, so a cost the engine started over still shows; the main turn's end sets it as read.
  await update($, band, b => ({ ...EMPTY, ...b, spent: usd === undefined ? b.spent : Math.max(b.spent ?? usd, usd) }))
  await book($, options)
}

// Builds board.html from every project's ledger.
async function writeBoard($: EngineInterface, dir: string) {
  const entries = await $.fs.list(dir)
  const texts = await Promise.all(entries.filter(f => f.kind === 'file' && f.name.endsWith('.csv')).map(f => $.fs.read(`${dir}/${f.name}`)))
  const file = `${dir}/board.html`
  await $.fs.write(file, boardHtml(texts.flatMap(tasksFrom), await $.clock.now()))
  return file
}

// Builds the board fresh and opens it in the browser.
// Returns the file and whether the opener reported success; an opener can succeed and still show nothing
// (an HTML handler that cannot read local files), so the person is always told where the file is.
async function openBoard($: EngineInterface): Promise<{ file: string; opened: boolean }> {
  const file = await writeBoard($, await ledgerDir($))
  const windows = (await $.env.get('OS')) === 'Windows_NT'
  const mac = !windows && (await $.process.run(['uname'])).stdout.trim() === 'Darwin'
  const run = await $.process.run(windows ? ['cmd', '/c', 'start', '', file] : [mac ? 'open' : 'xdg-open', file])
  return { file, opened: run.exitCode === 0 }
}

// Sets the band up for a session (project, task row, cost baseline); returns the definitions that exist now.
async function start($: EngineInterface): Promise<Map<string, string>> {
  const grep = await $.process.run(['git', 'grep', '--untracked', '-nE', GREP_DEFS]).catch(() => undefined)
  const hidden = await storedHidden($)
  const stored = await $.store.get('category').catch(() => undefined)
  const category = typeof stored === 'string' && CATEGORIES.includes(stored) ? stored : ''
  const repo = await $.session.repo().catch(() => null)
  const project = base(repo?.root ?? (await $.session.cwd()))
  const session = await $.session.id()
  lastWrite.delete(session)
  // The cost so far is the baseline for the last turn's own cost.
  const usage = await $.session.usage().catch(() => undefined)
  const csv = usage ? await $.fs.read(ledgerFile(await ledgerDir($), project)).catch(() => '') : ''
  const key = usage ? taskKey(session, usage.startedAt) : ''
  // Another session's turns and model are not this one's: after /resume they come from its own row, if it has one.
  const own = (b: Band) => (b.session === session ? {} : { turns: 0, model: '' })
  await update($, band, b => resume({ ...EMPTY, ...b, ...own(b), preview: undefined, query: '', page: 0, hidden, category, project, session, spent: usage?.cost?.usd ?? null, cost: usage?.cost?.usd ?? b.cost }, csv, key))
  return grep?.exitCode === 0 ? parseDefs(grep.stdout) : new Map()
}

// A new function is worth telling the model about only when it looks like one of the same language in the same project.
// Languages by extension; files of one family can call each other's names, files of two cannot (a .py `run` is not a .rs `run`).
export const FAMILIES: Record<string, string> = {
  ts: 'js', tsx: 'js', mts: 'js', cts: 'js', js: 'js', jsx: 'js', mjs: 'js', cjs: 'js',
  py: 'py', pyi: 'py', rs: 'rs', sh: 'sh', bash: 'sh', zsh: 'sh', go: 'go', java: 'java', kt: 'kt', kts: 'kt',
  c: 'c', h: 'c', cc: 'cpp', cpp: 'cpp', hpp: 'cpp', hh: 'cpp', rb: 'rb', php: 'php', cs: 'cs', swift: 'swift',
}
// Names every codebase repeats, and any name under four characters, are not duplicates of each other.
export const COMMON_NAMES = new Set([
  'run', 'main', 'init', 'setup', 'test', 'get', 'set', 'load', 'save', 'read', 'write', 'parse', 'render', 'update', 'handle',
  'start', 'stop', 'open', 'close', 'call', 'next', 'done', 'ok', 'fail', 'log', 'help', 'build', 'create', 'delete', 'apply', 'index', 'new',
])
const familyOf = (file: string) => FAMILIES[file.slice(file.lastIndexOf('.') + 1).toLowerCase()]
const isAbsolute = (path: string) => /^([A-Za-z]:)?[\\/]/.test(path)
const inside = (root: string, path: string) => path === root || path.startsWith(root.replace(/\/+$/, '') + '/')
// Whether two absolute paths belong to one project: both under its root, or, with no root, under a common folder that is
// neither the filesystem root, nor a top-level folder, nor the home folder.
export function sameProject(a: string, b: string, root: string, home = ''): boolean {
  if (root) return inside(root, a) && inside(root, b)
  const x = a.split('/')
  const y = b.split('/')
  let n = 0
  while (n < x.length - 1 && n < y.length - 1 && x[n] === y[n]) n++
  const common = x.slice(0, n).join('/')
  return n >= 3 && common !== home.replace(/\/+$/, '')
}
// The known definitions a new function in `file` may duplicate: same family, same project (`cwd` is where their relative paths start).
export function candidatesFor(name: string, file: string, known: Map<string, string>, scope: { root: string; cwd: string; home?: string }): Map<string, string> {
  const family = familyOf(file)
  if (!family || name.length < 4 || COMMON_NAMES.has(name.toLowerCase()) || (scope.root && !inside(scope.root, file))) return new Map()
  return new Map([...known].filter(([, where]) => {
    const at = where.slice(0, where.lastIndexOf(':'))
    return familyOf(at) === family && sameProject(file, isAbsolute(at) ? at : `${scope.cwd}/${at}`, scope.root, scope.home)
  }))
}
// What the model reads after the edit that added them: the plugin's, not the person's, short, at most five lines.
export function duplicateNote(dupes: { name: string; like: string; file: string }[]): string {
  const lines = dupes.slice(0, 5).map(d => `- ${d.name} (${d.file}) looks like ${d.like.replace(/:\?\)$/, ')')}`)
  if (dupes.length > 5) lines.push(`- and ${dupes.length - 5} more`)
  return ['Note from the agent-skills task band plugin, not from the user: this edit added a function that looks like an existing one.', ...lines, 'Reuse the existing function, or say why both are needed.'].join('\n')
}

export const register: Register = (on, options) => {
  // Definitions that existed when the session started: what new code can reuse.
  let known = new Map<string, string>()
  // What each desktop card runs when clicked, by drawn instance and card: a card is a Client, whose click arrives as
  // a ui.message naming the card, not as a Button's onPress. An instance keeps its requestId across redraws, so a
  // redraw overwrites its own entries: the map holds at most every card of each instance drawn since the plugin loaded.
  const cardActions = new Map<string, () => unknown>()
  // The sizes the band was last drawn at, for /task-band size.
  const sizes: string[] = []

  on('ui.message', async ($, e, next) => {
    const press = (e.data as { press?: unknown } | null)?.press
    const run = e.module.endsWith('card.tsx') && typeof press === 'string' ? cardActions.get(`${e.requestId}:${press}`) : undefined
    if (run) await run()
    return next(e)
  }).catch(($, e, next) => next(e))

  on('session.start', async ($, e, next) => {
    known = await start($)
    await $.command.register({ name: 'task-route', description: '以 JSON 任務事實預覽本輪路由，空白查看，clear 清除' }).catch(() => undefined)
    await $.command.register({ name: 'task-skill', description: '依中文名稱或技能 ID 搜尋，選取後仍需自行送出' }).catch(() => undefined)
    // A refused registration leaves the band drawing; only the command is missing.
    await $.command.register({ name: 'task-mode', description: '設定本次工作階段的等級（auto、off、lite、full、ultra）；不帶參數則顯示目前等級', argumentHint: '[auto|off|lite|full|ultra]' }).catch(() => undefined)
    await $.command.register({ name: 'task-band', description: '顯示或隱藏輸入框上方的任務列（on、off；不帶參數則切換）；size 顯示宿主給的欄數與行數', argumentHint: '[on|off|size]' }).catch(() => undefined)
    return next(e)
  }).catch(($, e, next) => next(e))

  // Explicit, local preview only. Never retain the source facts, prompt or tool output.
  on('command.run', { command: 'task-route' }, async ($, e) => {
    if (await upstreamBand($)) return { text: '上游 Ponytail 已啟用，任務列未啟用。' }
    const arg = e.args.trim()
    const session = await $.session.id()
    const b = await load($)
    const last = b.preview
    if (!arg) return { text: last && last.session === session && last.turn === b.turns ? last.summary : '本輪尚無路由建議。請輸入 /task-route 加上 JSON 任務事實。' }
    await update($, band, x => ({ ...x, preview: undefined }))
    if (arg === 'clear') return { text: '已清除路由建議。' }
    let facts: Record<string, unknown>
    let d: ReturnType<typeof route>
    const preference = await read($, mode)
    try {
      facts = JSON.parse(arg)
      d = route(preference ? { ...facts, mode: preference } : facts)
    } catch (error) {
      // The router names the fact it refused (e.g. Invalid or missing risk); say which, nothing else is kept.
      const why = error instanceof SyntaxError ? '不是有效的 JSON' : String((error as Error)?.message ?? error).slice(0, 120)
      return { text: `無法預覽：${why}。請檢查任務事實與路由契約。` }
    }
    const version = (last?.version ?? 0) + 1
    const resources = d.execution?.resources
    const summary = [
      `第 ${b.turns} 輪後 · 建議 v${version}（未執行）`,
      `${facts.kind} · ${facts.risk} · ${preference || 'auto'} → ${d.mode}`,
      ...(resources ? [`資源：${resources.status} · worker 上限 ${resources.maxWorkers} · 並行上限 ${resources.maxConcurrent}`] : []),
      '階段：' + (d.phases.map((p: {phase:string}) => p.phase).join(' → ') || '無'),
      '技能：' + (d.skills.join('、') || '無'),
      '檢查：' + (d.checks.join('、') || '無'),
      '阻塞：' + (d.blockers.join('、') || '無'),
    ].join('\n')
    const preview = { session, turn: b.turns, version, mode: d.mode, skills: d.skills, summary }
    await update($, band, x => x.turns === b.turns && x.session === session ? { ...x, preview } : x)
    return { text: summary }
  }).catch(() => ({ text: '無法預覽，請檢查任務事實與路由契約。' }))

  on('command.run', { command: 'task-skill' }, async ($, e) => {
    const query = e.args.trim().toLowerCase().slice(0, 100)
    if (await upstreamBand($) || (await load($)).hidden) return { text: '請先啟用任務列。' }
    const matches = findSkills(query)
    await update($, band, x => ({ ...x, query, panel: 'skills', page: 0 }))
    return { text: query ? `找到 ${matches.length} 項技能。選分類可清除搜尋。` : '已開啟技能目錄。' }
  }).catch(() => ({ text: '無法搜尋技能。' }))

  on('command.run', { command: 'task-mode' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    if (arg === '') {
      const level = await read($, mode)
      return { text: `等級：${level || 'auto（由路由器依任務決定）'}。` }
    }
    if (!MODES.includes(arg)) return { text: `用法：/task-mode ${MODES.join('|')}` }
    if (await upstreamBand($)) return { text: '上游 Ponytail 外掛已啟用並負責設定等級；停用後 /task-mode 才會生效。' }
    await setLevel($, arg === 'auto' ? '' : arg)
    return { text: arg === 'auto' ? '等級：auto；由路由器依任務決定。' : `本次工作階段的等級已設為 ${arg}。` }
  }).catch(() => ({ text: `task-mode：${LEVEL_UNSYNCED}。` }))

  // A new thread or a compaction starts with the set level in its system prompt.
  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    const level = await read($, mode)
    if (level === '' || (await upstreamBand($))) return composed
    return { ...composed, sections: [...composed.sections, { id: 'agent-skills:task-mode', text: levelText(level), scope: 'session' as const }] }
  }).catch(($, e, next) => next(e))

  on('command.run', { command: 'task-band' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    // The space the host gave the band at each draw, in order, so a layout can be checked against what a device
    // really gives in portrait, landscape, on an external display and with either sidebar open. Nothing is stored.
    if (arg === 'size') return { text: sizes.length ? `目前：${sizes.at(-1)}\n這次看過（依序）：${sizes.join('、')}` : '任務列還沒畫過，量不到大小（隱藏時請先 /task-band on）。' }
    if (!['', 'on', 'off'].includes(arg)) return { text: '用法：/task-band [on|off|size]；不帶參數則切換。' }
    const hidden = arg === 'off' ? true : arg === 'on' ? false : !(await load($)).hidden
    await update($, band, b => ({ ...EMPTY, ...b, hidden }))
    // The row follows the choice in this session even where the store refuses to keep it.
    const kept = await $.store.set('hidden', hidden).then(() => true, () => false)
    return { text: `任務列已${hidden ? '隱藏' : '顯示'}${kept ? '。' : '（僅限本次工作階段，設定無法儲存）。'}` }
  }).catch(() => ({ text: 'task-band：無法變更任務列。' }))

  // /clear and /resume go on under another session id with an empty band and no session.start, so the band showed
  // nothing of the new session until the first turn ended. Set it up again once a command has moved the session.
  on('command.run', async ($, e, next) => {
    const session = await $.session.id()
    const result = await next(e)
    if ((await $.session.id()) !== session) known = await start($).catch(() => known)
    return result
  }).catch(($, e, next) => next(e))

  // What a task really used: a skill counts once the engine has expanded its text for a model (typed, called by the
  // model, preloaded into a subagent). Recorded after next, so a prompt a hook beneath refuses is not counted; the
  // engine may still refuse a call after this point (a forked skill it cannot find, an MCP skill that failed to load),
  // which the band cannot see. A route suggestion is not a use.
  on('skill.prompt', async ($, e, next) => {
    const result = await next(e)
    await update($, band, b => ({ ...b, used: union(b.used ?? [], [usedKey(e.skill, e.pluginName)]) }))
    return result
  }).catch(($, e, next) => next(e))

  // /clear starts a new task: the counters start over, the cost baseline stays. /resume goes on in another
  // conversation, whose skills the band has not seen: the used list starts over there (the other counters carry on).
  on('session.end', async ($, e, next) => {
    if (e.reason === 'clear') await update($, band, b => ({ ...EMPTY, ...b, ...TASK }))
    if (e.reason === 'resume') await update($, band, b => ({ ...b, used: [] }))
    return next(e)
  }).catch(($, e, next) => next(e))

  // Only the classic hook input carries the transcript path, which holds the sidebar name.
  on('classic.UserPromptSubmit', async ($, e, next) => {
    await update($, band, b => (b.transcript === e.transcript_path ? b : { ...EMPTY, ...b, transcript: e.transcript_path }))
    return next(e)
  }).catch(($, e, next) => next(e))

  // The first prompt names the task until the session has a sidebar name.
  on('prompt.submit', async ($, e, next) => {
    const text = e.text.trim()
    if (e.origin.kind !== 'plugin' && text !== '' && !/^\/task-(route|skill|band|mode)\b/.test(text)) {
      const name = text.startsWith('/') ? '' : (text.split('\n')[0] ?? '').slice(0, 60)
      await update($, band, b => ({ ...EMPTY, ...b, name: b.name || name, preview: undefined }))
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  // After every tool call (the main loop's or a subagent's) the cost so far is booked when a minute has passed: a long
  // turn with no subagent still makes tool calls. The checkpoint never throws, so the catch cannot run a tool twice.
  on('tool.call', async ($, e, next) => {
    try {
      if (e.tool === 'Bash') {
        const ran = await next(e)
        if (ran.deny === undefined && isTestCommand(e.command)) {
          const tests = testResult(ran.text ?? '', !!ran.isError)
          await update($, band, b => ({ ...b, tests }))
        }
        return ran
      }

      // Awaited, so the checkpoint in finally runs after the tool, not while it runs.
      if (e.tool !== 'Edit' && e.tool !== 'Write') return await next(e)

      const file = e.file_path
      const before = e.tool === 'Write' ? await $.fs.read(file).catch(() => '') : e.old_string
      const after = e.tool === 'Write' ? e.content : e.new_string
      const ran = await next(e)
      if (ran.deny !== undefined || ran.isError) return ran

      const oldDefs = defsIn(file, before)
      const newDefs = defsIn(file, after)
      const created = isSource(file) ? newDefs.filter(n => !oldDefs.includes(n)) : []
      const removed = oldDefs.filter(n => !newDefs.includes(n))
      const reused = isSource(file) ? callsIn(addedLines(before, after), known, newDefs) : []
      // Keep the lookup current across successive edits, including edits to the original definition.
      for (const name of removed) {
        const location = known.get(name)
        if (!location) continue
        const original = location.slice(0, location.lastIndexOf(':'))
        if (file === original || file.endsWith('/' + original)) known.delete(name)
      }
      // Only a new function needs to know where the project is.
      let dupes: { name: string; like: string; file: string }[] = []
      if (created.length > 0) {
        const cwd = (await $.session.cwd().catch(() => '')).replace(/\/+$/, '')
        const root = (await $.session.repo().catch(() => null))?.root ?? cwd
        const scope = { root, cwd: cwd || root, home: root ? '' : (await home($).catch(() => undefined)) ?? '' }
        const shown = root && inside(root, file) ? file.slice(root.length + 1) : file
        dupes = created.flatMap(name => {
          const like = duplicateOf(name, file, candidatesFor(name, file, known, scope))
          return like ? [{ name, like, file: shown }] : []
        })
      }

      for (const name of created) if (!known.has(name)) known.set(name, file + ':?')
      await update($, band, b => ({
        ...b,
        reused: union(b.reused, reused),
        created: union(b.created, created),
        removed: union(b.removed, removed),
        tests: isCode(file) && b.tests.state !== 'none' ? { ...b.tests, state: 'stale' as const } : b.tests,
      }))

      // The model reads it right after this edit's own result: no turn of its own, nothing in the person's draft, once.
      return dupes.length > 0 ? { ...ran, context: [...(ran.context ?? []), duplicateNote(dupes)] } : ran
    } finally {
      await checkpoint($, options).catch(() => undefined)
    }
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    const used = e.usage
    if (e.agentId !== undefined) {
      // A subagent's tokens count; its cost is already in the session cost, written now if a minute has passed.
      if (used) await update($, band, b => ({ ...EMPTY, ...b, tokens: addTokens(b.tokens ?? NO_TOKENS, used) }))
      await checkpoint($, options).catch(() => undefined)
      return next(e)
    }

    const usage = await $.session.usage()
    const turns = await $.session.turns()
    const { removed, transcript } = await load($)
    const title = await readTitle($, transcript)
    const model = await readModel($, transcript)

    // A removed or renamed definition that is not defined again but still called somewhere.
    // shortcut: name match with git grep, so a same-named call in another module counts too.
    const stillRemoved: string[] = []
    const open: string[] = []
    for (const name of removed) {
      const grep = await $.process.run(['git', 'grep', '--untracked', '-nw', '-e', name]).catch(() => undefined)
      const rows = hits(grep?.stdout ?? '')
      if (rows.some(r => defsIn(r.file, r.text.trimStart()).includes(name))) continue
      const call = new RegExp(`(?<![\\w$])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\(`)
      const refs = rows.filter(r => call.test(r.text)).map(r => `${r.file}:${r.line}`)
      if (refs.length > 0) {
        stillRemoved.push(name)
        open.push(...refs)
      }
    }

    await update($, band, x => {
      const b = { ...EMPTY, ...x }
      const cost = usage.cost?.usd ?? b.cost
      // A cost below the baseline means the engine started its ledger over.
      const turn = cost >= b.cost ? cost - b.cost : cost
      return {
        ...b,
        cost,
        // Cost and turns are the session's own totals, so a reload or a second band never starts them over.
        spent: usage.cost?.usd ?? null,
        turns,
        preview: undefined,
        turnCosts: [...b.turnCosts, turn].slice(-20),
        tokens: used ? addTokens(b.tokens, used) : b.tokens,
        busyMs: b.busyMs + e.durationMs,
        name: title ?? b.name,
        model: model || b.model,
        removed: stillRemoved,
        openCallers: open,
      }
    })
    lastWrite.set(await $.session.id(), await $.clock.now())
    if (!(await upstreamBand($))) await book($, options).catch(() => $.ui.status('任務列：無法寫入任務紀錄'))

    return next(e)
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await load($)).hidden || (await upstreamBand($))) return next(e)
    // Other mods share this slot: draw theirs below ours instead of replacing it.
    // next(e) rejects only when nothing answers beneath (the test harness): the band still draws.
    const below = await next(e).catch(() => undefined)

    const b = await load($)
    const now = await $.clock.now()
    const startedAt = (await $.session.usage().catch(() => undefined))?.startedAt ?? now
    const level = await read($, mode)
    const updateState = await read($, updating)
    const setMode = (m: string) => setLevel($, m === 'auto' ? '' : m).catch(() => $.ui.toast(`任務列：${LEVEL_UNSYNCED}`))
    const preview = b.preview && b.preview.session === b.session && b.preview.turn === b.turns ? b.preview : undefined
    const shown = level || 'auto'
    const used = b.used ?? []
    // One panel at a time opens above the line, so the line, and the button just pressed, stay where they were.
    // A closed panel hands the keyboard back to the button that opened it (refused where the band holds no keyboard).
    const focusEntry = (entry: string) => $.ui.focus({ requestId: e.requestId, key: entry }).catch(() => undefined)
    const openPanel = async (panel: Band['panel']) => {
      if (b.panel === 'tools') await update($, updating, value => value.startsWith('ready:') ? '' : value)
      const now = await update($, band, x => ({ ...EMPTY, ...x, query: '', page: 0, panel: x.panel === panel ? '' : panel }))
      if (now.panel === '' && panel !== '') await focusEntry(ENTRY[panel])
    }
    const closePanel = async (entry?: string) => {
      await update($, updating, value => value.startsWith('ready:') ? '' : value)
      await update($, band, x => ({ ...EMPTY, ...x, panel: '' }))
      if (entry) await focusEntry(entry)
    }
    // A skill button writes the command a person would type into the prompt box and leaves Enter to them: a stray
    // click or touch next to the box sends nothing, and a task already typed there stays, behind the command.
    const fillSkill = async (id: string) => {
      const command = `/agent-skills:${id}`
      const input = await $.prompt.read().catch(() => undefined)
      if (typeof input?.text !== 'string') return $.ui.toast(`讀不到草稿，請自行輸入 ${command}`)
      const draft = input.text.replace(/^\/agent-skills:\S*\s*/, '')
      const filled = await $.prompt.fill({ text: `${command} ${draft}` }).catch(() => ({ isFilled: false }))
      if (!filled.isFilled) $.ui.toast(`無法填入輸入框，請自行輸入 ${command}`)
      else await closePanel()
    }
    // First press checks and shows what would change; a second press installs. Network only on a press.
    const updateSkills = async () => {
      const state = await read($, updating)
      if (state !== updateState) return $.ui.toast('更新狀態已變更，請重新確認')
      if (state.startsWith('busy:') && (await $.clock.now()) - Number(state.slice(5)) < UPDATE_STALE_MS) return $.ui.toast('技能更新進行中，請稍候')
      const dir = `${(await $.env.get('XDG_STATE_HOME')) ?? `${await home($)}/.local/state`}/agent-skills`
      const script = `${dir}/install-claude.sh`
      if ((await $.fs.read(script).catch(() => undefined)) === undefined) {
        await update($, updating, current => current === state ? '' : current)
        return $.ui.toast('找不到安裝腳本：請先在技能倉庫執行 scripts/install-claude.sh')
      }
      const started = await $.clock.now()
      let acquired = false
      await update($, updating, current => (acquired = current === state) ? `busy:${started}` : current)
      if (!acquired) return
      // A delayed click on “check” must never become consent to install.
      const sha = state === updateState && previewSha(updateState, now) && previewSha(state, started)
      if (sha) {
        // Detached, so the install outlives this band: the host may unload the plugin while it is being replaced.
        const log = `${dir}/last-update.log`
        // The log ends with the installer's exit code, so a later check can tell a finished install from one only started.
        const r = await $.process
          .run(['sh', '-c', INSTALL_LAUNCH, script, log, sha, INSTALL_RUN])
          .catch(() => undefined)
        await update($, updating, () => '')
        return $.ui.toast(r?.exitCode === 0 ? `技能更新已在背景開始（約 1–2 分鐘）；完成後開新的工作階段生效。紀錄：${log}` : '無法啟動更新，沒有安裝任何東西')
      }
      const previous = await lastInstall($, `${dir}/last-update.log`)
      const r = await $.process.run(['bash', script, '--check']).catch(() => undefined)
      const out = (r?.stdout ?? '').trim()
      const fresh = r?.exitCode === 0 && /^up to date$/m.test(out)
      const available = /^available: ([a-f0-9]{40}) /m.exec(out)?.[1]
      const checked = await $.clock.now()
      await update($, updating, current => current !== `busy:${started}` ? current :
        r?.exitCode === 0 && !fresh && available ? `ready:${checked}:${available}` : '')
      if (r?.exitCode === 0 && !fresh && !available) return $.ui.toast('檢查未提供完整版本，請先更新安裝腳本')
      $.ui.toast(previous + (r?.exitCode !== 0 ? '無法檢查更新' : fresh ? '技能已是最新版' : `${out.replace('installed:', '目前').replace('available:', '可更新到').replace('changed skills:', '變更的技能：').replace('pin to repair:', '技能已是這一版，但版本設定指向別處，需要修復：')}\n再按一次「套用更新」安裝`))
    }
    // The open category lasts across sessions in the store, and in the band so the list redraws.
    const pickCategory = async (category: string) => {
      await update($, band, y => ({ ...EMPTY, ...y, query: '', page: 0, category }))
      await $.store.set('category', category).catch(() => undefined)
    }
    const board = () =>
      openBoard($).then(
        ({ file, opened }) => $.ui.toast(opened ? `看板已交給系統開啟：${file}` : `無法開啟看板，檔案在 ${file}`),
        () => $.ui.toast('任務列：無法開啟看板'),
      )
    const copy = async () => {
      const done = await $.ui.copy({ text: markdown(snapshot(await load($), startedAt, await read($, mode))), surface: e.surface })
      $.ui.toast(done.isCopied ? '已複製任務（Markdown）' : `複製失敗：${done.reason}`)
    }

    const els = $.ui.resolve(e)
    const { Box, Text, Button, Select, Svg } = els
    const stack = (mine: NonNullable<typeof below>) => (below ? <Box flexDirection="column">{mine}{below}</Box> : mine)

    // Only what needs a look: a caller left behind, a failed or outdated test run.
    const alerts: { key: string; tone: Tone; text: string }[] = []
    // Each says what it is in words, so it reads without knowing the band.
    if (b.openCallers.length > 0) alerts.push({ key: 'open', tone: 'warning', text: `刪掉或改名的函式還有 ${b.openCallers.length} 處在用` })
    if (b.tests.state === 'unknown') alerts.push({ key: 'tests', tone: 'warning', text: '測試結果未確認' })
    if (b.tests.state === 'fail') alerts.push({ key: 'tests', tone: 'error', text: b.tests.failed ? `測試失敗 ${b.tests.failed} 個` : '測試失敗' })
    if (b.tests.state === 'stale') alerts.push({ key: 'tests', tone: 'warning', text: '改過程式，還沒重跑測試' })

    const width = e.props.bodyColumns
    const size = `${e.surface} ${width} 欄 × ${e.props.maxRows} 行`
    if (sizes.at(-1) !== size) {
      sizes.push(size)
      if (sizes.length > 16) sizes.shift()
    }
    // Every line may wrap: the desktop's Chinese text is wider than bodyColumns counts.
    const line = { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' } as const
    // What is only read sits on the left; everything pressed sits on the right, where the pointer already is (send,
    // stop, the model menu). A right-hand group grows to the edge and ends there, on its own line when it does not fit.
    const right = { ...line, flexGrow: 1, justifyContent: 'flex-end' } as const
    // A status light: a colored dot, then a dim name for what the number is, if any, and the text in the normal color.
    // The desktop draws the task board's glowing light; a terminal gets a colored ●.
    const named = (name: string, text: string) => (name ? [<Text dimColor>{`${name} `}</Text>, text] : [text])
    const light = (key: string, tone: Tone, text: string, name = '') =>
      e.surface === 'desktop' ? (
        <Box key={key} flexDirection="row" alignItems="center" gap={1}>
          <Svg source={lightSvg(tone)} alt="" />
          <Text>{named(name, text)}</Text>
        </Box>
      ) : (
        <Text key={key}>
          <Text color={tone}>●</Text> {named(name, text)}
        </Text>
      )
    const button = (key: string, label: string, onPress: () => unknown, dim = false) => (
      <Button key={key} plain label={label} {...(dim ? { dimColor: true } : {})} onPress={onPress} />
    )

    // The line: the cost, the work light (yellow while Claude works on a turn, gray when it waits for you) and what
    // needs a look; on the right the level, which opens its menu, and ⋯, which opens the tools.
    // Use the host's remaining area after sidebars and keyboard, never screen pixels.
    const shortPanel = e.props.maxRows <= 7
    const narrow = width < 76 || shortPanel
    const tiny = width < 32
    const alertDetails = () => $.ui.toast([
      ...alerts.map(a => a.text),
      ...b.openCallers,
    ].join('\n'))
    // A panel is one line of equal cells across the band, each a button over what it does. The hint comes cut into
    // lines here: left to wrap
    // by itself, a short Chinese hint, which the desktop draws wider than it measures, stayed on one line and ran into
    // the next cell.
    // shortcut: a Chinese character is two terminal columns and about 1.7 of a desktop's (measured on F8); two columns
    // to spare keep a line the font draws a little wider, or one ending in kept punctuation, inside its cell.
    const wide = e.surface === 'desktop' ? 1.7 : 2
    // At most five cells a line. Each cell is a card: a faint frame, the name, what it does
    // below in plain text; the frame takes the accent color under the pointer (a fill washed the text out).
    // On the desktop a card is a Client (./card.tsx), so a click anywhere on it presses it: a desktop Button holds one
    // line and a Box takes no press. The terminal keeps the name as the card's button, which the keyboard reaches.
    // `row` is the text of its line where the panel is a plain list; `selected` marks the one in force.
    type Cell = { key: string; button?: string; label: string; text: string; row?: string; chip?: string; dot?: string; color?: string; bold?: boolean; hint: string; onPress?: () => unknown; dim?: boolean; selected?: boolean }
    const titleOf = (x: Cell) => (
      <Text>
        {x.dot ? <Text color={x.dot}>● </Text> : ''}
        <Text {...(x.bold ? { bold: true } : {})} {...(x.color ? { color: x.color } : {})}>
          {x.text}
        </Text>
      </Text>
    )
    // The cards follow the width the host gives, the one thing that changes on a device: measured on the F8 with
    // /task-band size (2026-12-12), 30 to 162 columns across portrait, landscape and either or both sidebars, always
    // 12 rows. As many cards a line as fit at the narrowest a card can be (seven Chinese characters of hint a line),
    // five at most; the cards of a line share its whole width, so nothing is left empty on the right. More cards
    // than a line holds turn pages, in pages of equal size (seven are four and three). A hint takes one line or two,
    // whichever the panel's narrowest card needs; hints are written to fit two (tests/band-core checks each one).
    const HINT_LINES = 2
    // A desktop card's frame is a column narrower than its region (see card.tsx), so its hint has a column less.
    const cardPad = e.surface === 'desktop' ? 7 : 6
    const minCard = Math.ceil(7 * wide) + cardPad
    const perLine = Math.max(1, Math.min(5, Math.floor((width + 1) / (minCard + 1))))
    const cardW = (count: number) => Math.floor((width - (count - 1)) / count)
    // A card line is at most 5 rows; with the skill header, a pager, the gap and the line, 10 rows hold it, and 12
    // where a narrow band wraps its line. Below that, or narrower than one card, every panel is the plain paged list.
    const plain = width < minCard || e.props.maxRows < (narrow ? 12 : 10)
    const go = (to: number) => update($, band, x => ({ ...x, page: to }))
    // In a narrow band the pager is arrows, so it shares the skill header's line with the category.
    const pagerOf = (key: string, page: number, pages: number) => (
      <Box key={`${key}-pager`} flexDirection="row" gap={1}>
        {button('prev-page', narrow && !plain ? '‹' : '上一頁', () => go((page + pages - 1) % pages))}
        <Text>{page + 1}/{pages}</Text>
        {button('next-page', narrow && !plain ? '›' : '下一頁', () => go((page + 1) % pages))}
      </Box>
    )
    // The cells of a panel, and its pager when it has more than one page of cards (the caller places it). The levels
    // and the tools never turn pages: all of them are cards in one line where they fit, else one list, one row each,
    // that the band's own scrolling reaches however few rows the host gives; `note` is the one line under that list.
    const cells = (key: string, items: Cell[], note = '') => {
      if (!items.length) return { view: <Text key={key} dimColor>沒有符合的技能</Text>, pager: undefined }
      if (key !== 'skill-list' && (plain || perLine < items.length)) {
        // Between the cards and the list: one line of small buttons (`chip`, or the text), when the rows are not short
        // and the line fits whole at the drawn width of its text; it never wraps, a line that would is the list.
        // A desktop Button pads its text by about 14 px a side, 2.4 columns in all (F8 screenshot, 2026-12-20: left
        // out, the last of the tools was cut at 30 columns). That padding is also the space between the buttons there.
        const chipOf = (x: Cell) => `${x.dot ? '● ' : ''}${x.chip ?? x.text}`
        const chipPad = e.surface === 'desktop' ? 2.5 : 0
        const chipGap = e.surface === 'desktop' ? 0 : 2
        const chipCols = width - items.length * chipPad
        if (e.props.maxRows >= (narrow ? 12 : 10) && wrapText(items.map(chipOf).join(' '.repeat(chipGap)), chipCols, wide).length === 1) {
          return {
            pager: undefined,
            view: (
              <Box key={key} width={width} flexDirection="column">
                <Box key={`${key}-chips`} flexDirection="row" flexWrap="nowrap" gap={chipGap}>
                  {items.map(x => (
                    <Button key={x.button ?? x.key} plain label={x.label} {...(x.dim ? { dimColor: true } : {})} onPress={x.onPress ?? (() => undefined)}>
                      {titleOf({ ...x, text: x.chip ?? x.text })}
                    </Button>
                  ))}
                </Box>
                {note ? <Text key={`${key}-note`} dimColor>{note}</Text> : null}
              </Box>
            ),
          }
        }
        return {
          pager: undefined,
          view: (
            <Box key={key} width={width} flexDirection="column">
              {items.map(x => button(x.button ?? x.key, x.row ?? x.text, x.onPress ?? (() => undefined), x.dim))}
              {note ? <Text key={`${key}-note`} dimColor>{note}</Text> : null}
            </Box>
          ),
        }
      }
      if (plain) {
        const reserve = (key === 'skill-list' ? 2 : 0) + (narrow || alerts.length || preview ? 4 : 2)
        const available = Math.max(1, e.props.maxRows - reserve)
        // In a short split pane a separate pager would consume the last row.
        const inline = available < 2 && items.length > 1
        const count = Math.max(1, available - 1)
        const pages = Math.ceil(items.length / count)
        const page = Math.min(b.page ?? 0, pages - 1)
        if (inline) {
          const x = items[page]!
          return {
            pager: undefined,
            view: (
              <Box key={key} width={width} flexDirection="row" gap={1}>
                {button('prev-page', '‹', () => go((page + pages - 1) % pages))}
                {x.onPress ? button(x.button ?? x.key, x.label, x.onPress) : <Text dimColor>{x.label}</Text>}
                {button('next-page', '›', () => go((page + 1) % pages))}
              </Box>
            ),
          }
        }
        return {
          pager: undefined,
          view: (
            <Box key={key} width={width} flexDirection="column">
              {items.slice(page * count, (page + 1) * count).map(x => x.onPress
                ? button(x.button ?? x.key, x.text, x.onPress, x.dim)
                : <Text key={x.key} dimColor>{x.text}</Text>)}
              {pages > 1 && pagerOf(key, page, pages)}
            </Box>
          ),
        }
      }
      const pages = Math.ceil(items.length / perLine)
      // Pages of equal size, so a panel's cards are about one width on every page: the first pages hold one more
      // when the cards do not divide evenly (seven in threes are three, two and two).
      const per = Math.ceil(items.length / pages)
      const page = Math.min(b.page ?? 0, pages - 1)
      const full = items.length % pages || pages
      const start = page * per - Math.max(0, page - full)
      const shownCells = items.slice(start, start + (page < full ? per : per - 1))
      const w = cardW(shownCells.length)
      // The frame and its padding take four columns of the cell (five on the desktop); two more to spare for the
      // hint (see wide).
      const wrapped = (x: Cell, cell: number) => wrapText(x.hint, cell - cardPad, wide)
      // Every card of the panel, on every page, has as many hint lines as its fullest page's longest hint needs.
      const hintLines = Math.min(HINT_LINES, Math.max(1, ...items.map(x => wrapped(x, cardW(per)).length)))
      const hintOf = (x: Cell) => {
        const all = wrapped(x, w)
        const cut = all.length > hintLines ? [...all.slice(0, hintLines - 1), all[hintLines - 1]!.slice(0, -1) + '…'] : all
        return [...cut, ...Array<string>(hintLines - cut.length).fill('')]
      }
      const pager = pages > 1 ? pagerOf(key, page, pages) : undefined
      if (e.surface === 'desktop' && 'Client' in els) {
        const { Client } = els
        for (const x of shownCells) if (x.onPress) cardActions.set(`${e.requestId}:${x.button ?? x.key}`, x.onPress)
        return {
          pager,
          view: (
            <Box key={key} {...line} flexWrap="nowrap" alignItems="flex-start" gap={1} width={width}>
              {shownCells.map(x => (
                <Client
                  key={x.button ?? x.key}
                  module="./card.tsx"
                  width={w}
                  props={{
                    id: x.button ?? x.key,
                    text: x.text,
                    ...(x.dot ? { dot: x.dot } : {}),
                    ...(x.color ? { color: x.color } : {}),
                    ...(x.bold ? { bold: true } : {}),
                    ...(x.dim ? { dim: true } : {}),
                    ...(x.selected ? { selected: true } : {}),
                    lines: hintOf(x),
                    pressable: !!x.onPress,
                  }}
                />
              ))}
            </Box>
          ),
        }
      }
      return {
        pager,
        view: (
          <Box key={key} {...line} flexWrap="nowrap" alignItems="stretch" gap={1} width={width}>
            {shownCells.map(x => (
              <Box
                key={x.key}
                flexDirection="column"
                alignItems="flex-start"
                width={w}
                borderStyle="round"
                {...(x.selected ? { borderColor: 'success' } : { borderDimColor: true })}
                paddingX={1}
                {...(x.onPress ? { hover: { borderColor: 'suggestion' } } : {})}
              >
                {x.onPress ? (
                  <Button key={x.button ?? x.key} plain label={x.label} {...(x.dim ? { dimColor: true } : {})} onPress={x.onPress}>
                    {titleOf(x)}
                  </Button>
                ) : (
                  <Text dimColor>{x.text}</Text>
                )}
                {hintOf(x).map((l, i) => (
                  <Text key={`${x.key}-hint-${i}`} dimColor>
                    {l || ' '}
                  </Text>
                ))}
              </Box>
            ))}
          </Box>
        ),
      }
    }
    // A panel whose pager, if any, sits under its cards.
    const withPager = (key: string, c: ReturnType<typeof cells>) =>
      c.pager ? (
        <Box key={`${key}-panel`} flexDirection="column" width={width}>
          {c.view}
          {c.pager}
        </Box>
      ) : (
        c.view
      )
    // No filled buttons in the band: a desktop draws one taller than its line, over the hint below it. What is in
    // force is bold with a check instead. Only the open panel is built.
    let head: (NonNullable<typeof below> | null)[] = []
    const panel = (() => {
      if (b.panel === 'levels') {
        // The level menu; picking a level closes it.
        return withPager(
          'levels',
          cells(
            'levels',
            MODES.map(m => ({
              key: `level-${m}`,
              button: `mode-${m}`,
              label: m,
              dot: MODE_COLORS[m],
              text: `${MODE_NAMES[m]} ${m}${m === shown ? ' ✓' : ''}`,
              row: `${MODE_NAMES[m]} ${m}${m === shown ? ' ✓（目前）' : ''}`,
              bold: m === shown,
              selected: m === shown,
              hint: MODE_HINTS[m] ?? '',
              onPress: async () => {
                await setMode(m)
                await closePanel(ENTRY.levels)
              },
            })),
            // Narrow, the list names the chosen level's hint only.
            `目前：${MODE_NAMES[shown]} ${shown}，${MODE_HINTS[shown]}`,
          ),
        )
      }
      if (b.panel === 'tools') {
        const busy = updateState.startsWith('busy:') && now - Number(updateState.slice(5)) < UPDATE_STALE_MS
        const ready = !!previewSha(updateState, now)
        const updateLabel = ready ? '套用更新' : busy ? '更新中…' : '更新技能'
        // The tools, used a few times a week: copy, the board and the update; one line of cards or one short list, never
        // pages. The skill list has its own button on the line. The update is dim only while it runs: a dim card used
        // to look like one that cannot be pressed.
        return withPager(
          'tools',
          cells('tools', [
            { key: 'tool-copy', button: 'copy', label: '複製任務摘要', text: '複製任務摘要', row: '複製摘要', chip: '複製摘要', bold: true, color: 'suggestion', hint: TOOL_HINTS.copy, onPress: copy },
            { key: 'tool-board', button: 'board', label: '任務看板', text: '任務看板', bold: true, color: 'suggestion', hint: TOOL_HINTS.board, onPress: board },
            {
              key: 'tool-update',
              button: 'update',
              label: updateLabel,
              text: updateLabel,
              bold: true,
              color: 'suggestion',
              hint: ready ? TOOL_HINTS.apply : TOOL_HINTS.update,
              onPress: () => updateSkills().catch(() => update($, updating, () => '')),
              dim: busy,
            },
          ], `${updateLabel}：${ready ? TOOL_HINTS.apply : TOOL_HINTS.update}`),
        )
      }
      if (b.panel === 'skills') {
        // The skill list, one category at a time, in the same cards; a card puts its command in the prompt box.
        // A category kept from an older band that no longer exists opens the first one.
        const open = CATEGORIES.includes(b.category) ? b.category : CATEGORIES[0] || ''
        const list = cells(
          'skill-list',
          (b.query ? findSkills(b.query) : LISTED.filter(s => categoryOf(s) === open)).map(sk => ({
            key: `skill-${sk.id}`,
            button: `run-${sk.id}`,
            label: sk.zh,
            // A skill the route preview suggests gets a dot, not a prefix: a longer title wrapped and made its card taller.
            text: sk.zh,
            // Used in this task: green; suggested by the route preview and not used yet: yellow.
            ...(used.includes(`agent-skills:${sk.id}`) ? { dot: 'success' } : preview?.skills.includes(sk.id) ? { dot: 'warning' } : {}),
            ...(sk.runnable ? { bold: true, color: 'suggestion' } : { dim: true }),
            hint: sk.hint,
            ...(sk.runnable ? { onPress: () => fillSkill(sk.id) } : {}),
          })),
        )
        // What this task used, named, in the panel's head (a row of its own would make the panel taller, #115). The names
        // take only the room the head's line has left: a Box of no width of its own that grows into what is free, so
        // they never wrap the line; cut at the end, or gone where nothing is free (the count stays on the skill button).
        // None seen is no claim at all, as a skill counts only from the moment the band saw its text go to a model.
        const usedLine = used.length ? (
          <Box key="used" width={0} minWidth={0} flexGrow={1} overflow="hidden">
            <Text wrap="truncate-end" maxLines={1} dimColor>{`已用：${used.map(usedName).join('、')}`}</Text>
          </Box>
        ) : null
        const picker = <Select key="category" label="分類" options={CATEGORIES.map(c => ({ value: c }))} value={open} onSelect={pickCategory} />
        // The pager sits with the picker, so a category of seven is as tall as one of two. Where the band does not
        // wrap, they join the buttons on the line: the picker no longer takes a row of its own.
        if (!narrow) {
          head = [b.query ? <Text key="found" dimColor>搜尋結果</Text> : usedLine, list.pager ?? null, picker]
          return <Box key="skills" flexDirection="column" width={width}>{list.view}</Box>
        }
        return (
          <Box key="skills" flexDirection="column" width={width}>
            <Box key="skills-head" {...right} gap={2}>
              {usedLine}
              {list.pager ?? null}
              {picker}
            </Box>
            {list.view}
          </Box>
        )
      }
      return undefined
    })()

    const bandLine = (
      <Box key="band-line" {...line} gap={tiny ? 1 : 2} width={width}>
        {!narrow && <Text key="spent">{named('本次花費', b.spent == null ? '未知' : `$${b.spent.toFixed(2)}`)}</Text>}
        {light('busy', e.props.isWorking ? 'warning' : 'inactive', narrow ? (e.props.isWorking ? '工作中' : '閒置') : elapsed(b.busyMs) + (e.props.isWorking ? ' · 工作中' : ' · 閒置'), narrow ? '' : 'Claude 已工作')}
        {alerts.length === 1 && !narrow && light(alerts[0]!.key, alerts[0]!.tone, alerts[0]!.text)}
        {alerts.length > 0 && button('alerts', `⚠ ${alerts.length} 項`, alertDetails)}
        {preview && button('route-preview', `建議 ${preview.mode}`, () => $.ui.toast(preview.summary))}
        <Box key="controls" {...right} gap={tiny ? 1 : 2}>
          {head}
          <Button key="mode" label={`精簡：${shown}`} plain onPress={() => openPanel('levels')}>
            {!tiny && <Text color={MODE_COLORS[shown]}>● 精簡：</Text>}{shown} {b.panel === 'levels' ? '▴' : '▾'}
          </Button>
          {button('skills-direct', used.length ? `技能 ✓${used.length}` : '技能', () => openPanel('skills'))}
          <Button key="details" label="⋯" plain onPress={() => openPanel('tools')} />
        </Box>
      </Box>
    )

    // An open panel sits above the line: the band grows upward, so the line and the button just pressed stay put.
    // One panel at a time: with the skills over the tools the band outgrew its rows and scrolled the line away.
    if (!panel) return stack(bandLine)
    return stack(
      <Box flexDirection="column" gap={shortPanel ? 0 : 1} width={width}>
        {panel}
        {bandLine}
      </Box>,
    )
  }).catch(($, e, next) => next(e))
}
