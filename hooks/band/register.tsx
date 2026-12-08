import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { B, H, M, SWITCH_W, lines, statusArt, switchArt, trackArt, wide } from './art'
import { boardHtml, tasksFrom } from './board'
import { CATALOG } from './catalog'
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
  testCounts,
  sessionTitle,
  taskKey,
  TITLE_RECORD,
  upsertCsv,
} from './metrics'

// Ported from Ponytail 5.3.2 hooks/band (MIT, ../../skills/LICENSE-Ponytail). Changes: the level is the router's
// per-task choice unless the person sets one (band buttons or /task-mode), kept in the `mode` atom ('' = auto); no webhook, since the plugin sends nothing off the
// machine; the skill buttons put this plugin's commands in the prompt box; no metrics row (the board has the numbers); the desktop draws it on art (./art); /task-band hides it; it stands down while upstream Ponytail is on. The ledger path is unchanged,
// so an existing Ponytail board keeps its history.
const MODES = ['auto', 'off', 'lite', 'full', 'ultra']
// The compact row's skills until the person picks others: the two buttons the band always had.
const DEFAULT_FAVORITES = ['ponytail-review', 'ponytail-audit']
const MAX_FAVORITES = 6
// Columns a skill cell takes (star, name, start of its hint): a wide band fits several per line.
const SKILL_COLS = 60
const CATEGORIES = [...new Set(CATALOG.map(s => s.category))]
// Ids from the store that name a skill this version has, at most MAX_FAVORITES.
const validFavorites = (ids: unknown): string[] =>
  Array.isArray(ids) ? ids.filter(id => CATALOG.some(s => s.id === id && s.runnable)).slice(0, MAX_FAVORITES) : DEFAULT_FAVORITES
const EMPTY: Band = {
  model: '',
  cost: 0,
  spent: 0,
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
  dupes: [],
  removed: [],
  openCallers: [],
  tests: { state: 'none' },
  details: false,
  hidden: false,
  favorites: DEFAULT_FAVORITES,
  category: '',
}
// The counters of one task: what a new session or /clear starts over.
const TASK = {
  spent: 0,
  turns: 0,
  turnCosts: [],
  tokens: NO_TOKENS,
  busyMs: 0,
  name: '',
  model: '',
  reused: [],
  created: [],
  dupes: [],
  removed: [],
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
// State kept from an older version of the band lacks newer fields.
const load = async ($: EngineInterface): Promise<Band> => ({ ...EMPTY, ...(await read($, band)) })

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])]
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
async function setLevel($: EngineInterface, level: string) {
  // The previous value comes from inside the update, so two overlapping changes each see the other's.
  let before = level
  await update($, mode, prev => ((before = prev), level), { lasts: 'transcript' })
  if (before !== level)
    await $.session
      .append({ message: { type: 'user', content: [{ type: 'text', text: levelText(level) }] } })
      .catch(() => $.ui.status('任務列：無法通知模型新的等級'))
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

// After every turn: the task's row in a CSV per project.
async function record($: EngineInterface, b: Band, options: Options) {
  const startedAt = (await $.session.usage()).startedAt
  const row = snapshot(b, startedAt, await read($, mode))
  if (options.ledger !== false && b.project !== '') {
    const dir = await ledgerDir($)
    const file = ledgerFile(dir, b.project)
    const existing = await $.fs.read(file).catch(() => '')
    // $.fs.write creates the directory: no mkdir, which Windows does not have.
    await $.fs.write(file, upsertCsv(existing, row))
    // The board is a plain file a refresh rereads, so it is rebuilt with every row.
    await writeBoard($, dir)
  }
}

// Builds board.html from every project's ledger.
async function writeBoard($: EngineInterface, dir: string) {
  const entries = await $.fs.list(dir).catch(() => [])
  const texts = await Promise.all(entries.filter(f => f.kind === 'file' && f.name.endsWith('.csv')).map(f => $.fs.read(`${dir}/${f.name}`).catch(() => '')))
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
  const details = (await $.store.get('details')) === true
  const hidden = await storedHidden($)
  const favorites = validFavorites(await $.store.get('favorites').catch(() => undefined))
  const stored = await $.store.get('category').catch(() => undefined)
  const category = typeof stored === 'string' && CATEGORIES.includes(stored) ? stored : ''
  const repo = await $.session.repo().catch(() => null)
  const project = base(repo?.root ?? (await $.session.cwd()))
  const session = await $.session.id()
  // The cost so far is the baseline for the last turn's own cost.
  const usage = await $.session.usage().catch(() => undefined)
  const csv = usage ? await $.fs.read(ledgerFile(await ledgerDir($), project)).catch(() => '') : ''
  const key = usage ? taskKey(session, usage.startedAt) : ''
  await update($, band, b => resume({ ...EMPTY, ...b, details, hidden, favorites, category, project, session, cost: usage?.cost?.usd ?? b.cost }, csv, key))
  return grep?.exitCode === 0 ? parseDefs(grep.stdout) : new Map()
}

export const register: Register = (on, options) => {
  // Definitions that existed when the session started: what new code can reuse.
  let known = new Map<string, string>()

  on('session.start', async ($, e, next) => {
    known = await start($)
    // A refused registration leaves the band drawing; only the command is missing.
    await $.command.register({ name: 'task-mode', description: '設定本次工作階段的等級（auto、off、lite、full、ultra）；不帶參數則顯示目前等級', argumentHint: '[auto|off|lite|full|ultra]' }).catch(() => undefined)
    await $.command.register({ name: 'task-band', description: '顯示或隱藏輸入框上方的任務列（on、off；不帶參數則切換）' }).catch(() => undefined)
    return next(e)
  }).catch(($, e, next) => next(e))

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
  }).catch(() => ({ text: 'task-mode：無法變更等級。' }))

  // A new thread or a compaction starts with the set level in its system prompt.
  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    const level = await read($, mode)
    if (level === '' || (await upstreamBand($))) return composed
    return { ...composed, sections: [...composed.sections, { id: 'agent-skills:task-mode', text: levelText(level), scope: 'session' as const }] }
  }).catch(($, e, next) => next(e))

  on('command.run', { command: 'task-band' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    if (!['', 'on', 'off'].includes(arg)) return { text: '用法：/task-band [on|off]；不帶參數則切換。' }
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

  // /clear starts a new task: the counters start over, the cost baseline stays.
  on('session.end', async ($, e, next) => {
    if (e.reason === 'clear') await update($, band, b => ({ ...EMPTY, ...b, ...TASK }))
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
    if (e.origin.kind !== 'plugin' && text !== '' && !text.startsWith('/')) {
      const name = (text.split('\n')[0] ?? '').slice(0, 60)
      await update($, band, b => (b.name === '' ? { ...EMPTY, ...b, name } : b))
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  on('tool.call', async ($, e, next) => {
    if (e.tool === 'Bash') {
      const ran = await next(e)
      if (ran.deny === undefined && isTestCommand(e.command)) {
        const tests = { state: ran.isError ? ('fail' as const) : ('pass' as const), ...testCounts(ran.text ?? '') }
        await update($, band, b => ({ ...b, tests }))
      }
      return ran
    }

    if (e.tool !== 'Edit' && e.tool !== 'Write') return next(e)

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
    const dupes = created.flatMap(name => {
      const like = duplicateOf(name, file, known)
      return like ? [{ name, like }] : []
    })

    await update($, band, b => ({
      ...b,
      reused: union(b.reused, reused),
      created: union(b.created, created),
      dupes: [...b.dupes, ...dupes.filter(d => !b.dupes.some(x => x.name === d.name))],
      removed: union(b.removed, removed),
      tests: isCode(file) && b.tests.state !== 'none' ? { ...b.tests, state: 'stale' as const } : b.tests,
    }))

    return ran
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    const used = e.usage
    if (e.agentId !== undefined) {
      // A subagent's tokens count; its cost is already in the session cost the main turn reads.
      if (used) await update($, band, b => ({ ...EMPTY, ...b, tokens: addTokens(b.tokens ?? NO_TOKENS, used) }))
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

    const b = await update($, band, x => {
      const b = { ...EMPTY, ...x }
      const cost = usage.cost?.usd ?? b.cost
      // A cost below the baseline means the engine started its ledger over.
      const turn = cost >= b.cost ? cost - b.cost : cost
      return {
        ...b,
        cost,
        // Cost and turns are the session's own totals, so a reload or a second band never starts them over.
        spent: usage.cost?.usd ?? b.spent + turn,
        turns,
        turnCosts: [...b.turnCosts, turn].slice(-20),
        tokens: used ? addTokens(b.tokens, used) : b.tokens,
        busyMs: b.busyMs + e.durationMs,
        name: title ?? b.name,
        model: model || b.model,
        removed: stillRemoved,
        openCallers: open,
      }
    })
    if (!(await upstreamBand($))) await record($, b, options).catch(() => $.ui.status('任務列：無法寫入任務紀錄'))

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
    const setMode = (m: string) => setLevel($, m === 'auto' ? '' : m).catch(() => $.ui.toast('任務列：無法變更等級'))
    const shown = level || 'auto'
    const toggle = async () => {
      await update($, band, x => ({ ...x, details: !x.details }))
      await $.store.set('details', !b.details)
    }
    // A skill button writes the command a person would type into the prompt box and leaves Enter to them: a stray
    // click or touch next to the box sends nothing, and a task already typed there stays, behind the command.
    const fillSkill = async (id: string) => {
      const command = `/agent-skills:${id}`
      const draft = (await $.prompt.read().catch(() => ({ text: '' }))).text.replace(/^\/agent-skills:\S*\s*/, '')
      const filled = await $.prompt.fill({ text: `${command} ${draft}` }).catch(() => ({ isFilled: false }))
      if (!filled.isFilled) $.ui.toast(`無法填入輸入框，請自行輸入 ${command}`)
    }
    // Favorites and the open category last across sessions in the store, and in the band so the row redraws.
    const star = async (id: string) => {
      const x = await load($)
      const favorites = x.favorites.includes(id) ? x.favorites.filter(f => f !== id) : x.favorites.length >= MAX_FAVORITES ? x.favorites : [...x.favorites, id]
      if (favorites === x.favorites) return $.ui.toast(`常用最多 ${MAX_FAVORITES} 個，請先移除一個`)
      await update($, band, y => ({ ...EMPTY, ...y, favorites }))
      await $.store.set('favorites', favorites).catch(() => $.ui.toast('任務列：常用清單無法儲存，只在本次工作階段有效'))
    }
    // First press checks and shows what would change; a second press installs. Network only on a press.
    const updateSkills = async () => {
      const state = await read($, updating)
      if (state.startsWith('busy:') && (await $.clock.now()) - Number(state.slice(5)) < UPDATE_STALE_MS) return $.ui.toast('技能更新進行中，請稍候')
      const dir = `${(await $.env.get('XDG_STATE_HOME')) ?? `${await home($)}/.local/state`}/agent-skills`
      const script = `${dir}/install-claude.sh`
      if ((await $.fs.read(script).catch(() => undefined)) === undefined)
        return $.ui.toast('找不到安裝腳本：請先在技能倉庫執行 scripts/install-claude.sh')
      const started = await $.clock.now()
      await update($, updating, () => `busy:${started}`)
      if (state === 'ready') {
        // Detached, so the install outlives this band: the host may unload the plugin while it is being replaced.
        const log = `${dir}/last-update.log`
        const r = await $.process
          .run(['sh', '-c', 'if command -v setsid >/dev/null; then setsid -f bash "$0" >"$1" 2>&1 </dev/null; else nohup bash "$0" >"$1" 2>&1 </dev/null & fi', script, log])
          .catch(() => undefined)
        await update($, updating, () => '')
        return $.ui.toast(r?.exitCode === 0 ? `技能更新已在背景開始（約 1–2 分鐘）；完成後開新的工作階段生效。紀錄：${log}` : '無法啟動更新，沒有安裝任何東西')
      }
      const r = await $.process.run(['bash', script, '--check']).catch(() => undefined)
      const out = (r?.stdout ?? '').trim()
      const fresh = r?.exitCode === 0 && /up to date/.test(out)
      await update($, updating, () => (r?.exitCode === 0 && !fresh ? 'ready' : ''))
      $.ui.toast(r?.exitCode !== 0 ? '無法檢查更新' : fresh ? '技能已是最新版' : `${out.replace('installed:', '目前').replace('available:', '可更新到').replace('changed skills:', '變更的技能：')}\n再按一次「套用更新」安裝`)
    }
    const pickCategory = async (category: string) => {
      await update($, band, y => ({ ...EMPTY, ...y, category }))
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

    const { Box, Text, Button, Select, Svg } = $.ui.resolve(e)
    const stack = (mine: NonNullable<typeof below>) => (below ? <Box flexDirection="column">{mine}{below}</Box> : mine)

    // Only what needs a look: a likely duplicate, a caller left behind, a failed or outdated test run.
    const alerts: { key: string; tone: Tone; text: string }[] = []
    if (b.dupes.length > 0) alerts.push({ key: 'dupes', tone: 'warning', text: `${b.dupes.length} 項重複？` })
    if (b.openCallers.length > 0) alerts.push({ key: 'open', tone: 'warning', text: `${b.openCallers.length} 個呼叫端未處理` })
    if (b.tests.state === 'fail') alerts.push({ key: 'tests', tone: 'error', text: `${b.tests.failed ?? ''} 失敗`.trim() })
    if (b.tests.state === 'stale') alerts.push({ key: 'tests', tone: 'warning', text: '變更後未測試' })

    const favs = b.favorites.flatMap(id => CATALOG.filter(s => s.id === id))
    const width = e.props.bodyColumns
    // Every row wraps by itself (flexWrap): the surface measures its own font, so no column is counted here.
    const row = { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' } as const
    const dotColor = shown === 'off' ? 'inactive' : 'success'
    // A status light: a colored dot, then the text in the normal color.
    // The desktop draws the task board's glowing light; a terminal gets a colored ●.
    const light = (key: string, tone: Tone, text: string) =>
      e.surface === 'desktop' ? (
        <Box key={key} flexDirection="row" alignItems="center" gap={1}>
          <Svg source={lightSvg(tone)} alt="" />
          <Text>{text}</Text>
        </Box>
      ) : (
        <Text key={key}>
          <Text color={tone}>●</Text> {text}
        </Text>
      )

    const desktop = e.surface === 'desktop'
    // Skills by category: pick a category, put a skill's command in the prompt box, or star it for the compact row.
    const open = b.category || CATEGORIES[0] || ''
    // One skill per cell with what it does, so a name never has to explain itself; a wide band
    // (a computer screen) fits several cells on a line.
    const perLine = Math.max(1, Math.floor(width / SKILL_COLS))
    const cellW = Math.floor(width / perLine) - 2
    const inOpen = CATALOG.filter(s => s.category === open)
    const busy = updateState.startsWith('busy:') && now - Number(updateState.slice(5)) < UPDATE_STALE_MS
    // Upstream Ponytail's order: the copy and the tools, then the button that folds the band at the right end.
    const actions = [
      { key: 'copy', label: '複製任務摘要', onPress: copy },
      { key: 'update', label: updateState === 'ready' ? '套用更新' : busy ? '更新中…' : '更新技能', onPress: () => updateSkills().catch(() => update($, updating, () => '')) },
      { key: 'board', label: '任務看板', onPress: board },
      { key: 'details', label: '收合', onPress: toggle },
    ]

    if (desktop) {
      // The desktop draws the band on art, an image that takes no press: a plain Button for each item lies over it, in
      // a cell as wide as the item's share of the drawing, which gives the Box its size. Proven on F8 (2026-12-09):
      // an absolute Box stretches to a parent the Svg sizes; an absolute Svg does not stretch to its parent.
      type Item = { key: string; label: string; w: number; onPress?: () => unknown; picked?: boolean; blank?: number }
      const over = (key: string, art: string, w: number, tall: number, items: Item[]) => (
        <Box key={key} position="relative">
          <Svg source={art} alt="" width={w} height={tall} />
          <Box position="absolute" top={0} left={0} right={0} bottom={0} flexDirection="row" alignItems="center">
            {items.map(it => {
              const cell = { key: `${it.key}-cell`, width: 0, flexGrow: it.w, flexDirection: 'row', justifyContent: 'center' } as const
              // An item with nothing to press only keeps its share of the width.
              if (!it.onPress) return <Box {...cell} />
              return (
                <Box {...cell}>
                  <Button key={it.key} plain label={it.label} onPress={it.onPress}>
                    {/* Where the art carries the words, the Button is only room to press. */}
                    {it.blank ? (
                      <Text>{'\u00a0'.repeat(it.blank)}</Text>
                    ) : (
                      <Text weight={it.picked ? 'semibold' : 'regular'} {...(it.picked === false ? { dimColor: true } : {})}>
                        {it.label}
                      </Text>
                    )}
                  </Button>
                </Box>
              )
            })}
          </Box>
        </Box>
      )
      const tall = H + 2 * B
      // What the band's columns come to in CSS pixels, on the low side so a bar never runs past the edge.
      const room = width * 8.2
      type Press = { key: string; label: string; onPress: () => unknown }
      // One bar a line, as many lines as the items need; `picked` names the item on the keycap, if the bar has one.
      const bars = (key: string, items: Press[], limit: number, picked?: string, measure: (label: string) => number = wide) =>
        lines(items, it => measure(it.label), limit).map((line, i) => {
          const ws = line.map(it => measure(it.label))
          return over(
            i === 0 ? key : `${key}-${i}`,
            trackArt(ws, picked === undefined ? -1 : line.findIndex(it => it.key === picked)),
            ws.reduce((x, y) => x + y, 0),
            tall,
            line.map((it, j) => ({ ...it, w: ws[j] ?? 0, ...(picked === undefined ? {} : { picked: it.key === picked }) })),
          )
        })
      const note = (text: string) => (
        <Text dimColor size="footnote">
          {text}
        </Text>
      )
      const status = statusArt(shown, `$${b.spent.toFixed(2)}`, elapsed(b.busyMs), e.props.isWorking)
      // The same row folded and open, so the switch stays under the pointer.
      const head = (
        <Box key="head" {...row} columnGap={2} width={width}>
          <Box key="status" {...row} columnGap={2}>
            {/* The keycap opens the levels: a level is one more click, never a turn. */}
            {over('status-art', status.source, status.width, H + 2 * M, [
              { key: 'status-left', label: '', w: status.cells[0] },
              { key: 'mode', label: `精簡：${shown}`, w: status.cells[1], onPress: toggle, blank: shown.length },
              { key: 'status-right', label: '', w: status.cells[2] },
            ])}
            {alerts.map(a => light(a.key, a.tone, a.text))}
          </Box>
          {/* Grows to the right edge and ends there: beside the status when both fit, on its own line when not. */}
          <Box key="buttons-end" {...row} justifyContent="flex-end" columnGap={2} flexGrow={1}>
            {bars('buttons', favs.map(sk => ({ key: `fav-${sk.id}`, label: sk.zh, onPress: () => fillSkill(sk.id) })), room)}
            <Box key="switch" {...row} columnGap={1}>
              {note('技能')}
              {over('switch-art', switchArt(b.details), SWITCH_W, tall, [{ key: 'details', label: b.details ? '收合' : '展開', w: 1, onPress: toggle, blank: 2 }])}
            </Box>
          </Box>
        </Box>
      )
      if (!b.details) return stack(head)

      // Every name sits on a bar of one width, the longest name's, so what each skill does starts in one column.
      const nameW = Math.max(0, ...inOpen.map(sk => wide(sk.zh)))
      const cell = (sk: (typeof CATALOG)[number]) => (
        <Box key={`skill-${sk.id}`} flexDirection="row" alignItems="center" columnGap={1} width={cellW}>
          {sk.runnable ? (
            <Box flexDirection="row" alignItems="center">
              <Button key={`star-${sk.id}`} plain onPress={() => star(sk.id)}>
                <Text color="warning">{b.favorites.includes(sk.id) ? '★' : '☆'}</Text>
              </Button>
              {over(`name-${sk.id}`, trackArt([nameW], -1), nameW, tall, [{ key: `run-${sk.id}`, label: sk.zh, w: 1, onPress: () => fillSkill(sk.id) }])}
            </Box>
          ) : (
            // As wide as a star and a bar: a star's Button is about five columns.
            <Box width={Math.ceil(nameW / 8.2) + 5}>
              <Text dimColor>{sk.zh}</Text>
            </Box>
          )}
          <Text dimColor size="footnote" wrap="truncate-end">
            {sk.runnable ? sk.hint : `${sk.hint}（不能直接執行）`}
          </Text>
        </Box>
      )
      return stack(
        <Box flexDirection="column" width={width}>
          {head}
          <Box key="skills" flexDirection="column">
            <Box key="categories" flexDirection="row" alignItems="center" columnGap={1}>
              {note('分類')}
              {/* A column stretches its children: flex-start keeps each bar's cells on its own art. */}
              <Box key="category-lines" flexDirection="column" alignItems="flex-start">
                {bars('category', CATEGORIES.map(c => ({ key: `cat-${c}`, label: c, onPress: () => pickCategory(c) })), room - 48, `cat-${open}`)}
              </Box>
            </Box>
            <Box key="skill-list" {...row} columnGap={2}>
              {inOpen.map(cell)}
            </Box>
          </Box>
          {/* Last: the levels on the left, by the names /task-mode takes; the tools ending at the right edge. */}
          <Box key="bottom" {...row} columnGap={2}>
            <Box key="levels-row" {...row} columnGap={1}>
              {note('精簡程度')}
              {bars('levels', MODES.map(m => ({ key: `mode-${m}`, label: m, onPress: () => setMode(m) })), room - 70, `mode-${shown}`, () => 56)}
            </Box>
            <Box key="actions-end" {...row} justifyContent="flex-end" flexGrow={1}>
              {bars('actions', actions.filter(x => x.key !== 'details').map(x => ({ key: x.key, label: x.label, onPress: x.onPress })), room)}
            </Box>
          </Box>
        </Box>,
      )
    }

    // Any other surface: buttons are plain text; the one that opens or folds the band is the primary button, the
    // only filled one, so the eye finds it.
    const button = (key: string, label: string, onPress: () => unknown) => <Button key={key} plain label={label} onPress={onPress} />
    const fold = (label: string) => <Button key="details" variant="primary" label={label} onPress={toggle} />
    const group = (key: string, buttons: unknown) => (
      <Box key={key} {...row} columnGap={2}>
        {buttons}
      </Box>
    )
    if (!b.details)
      return stack(
        <Box {...row} columnGap={2} width={width}>
          <Box key="status" {...row} columnGap={2}>
            {/* The pill opens the levels: a level is one more click, never a turn. */}
            <Button key="mode" plain onPress={toggle}>
              <Text color={dotColor}>●</Text> 精簡：{shown}
            </Button>
            <Text key="spent">{`$${b.spent.toFixed(2)}`}</Text>
            {/* Yellow while Claude works on a turn, gray when it waits for you. */}
            {light('busy', e.props.isWorking ? 'warning' : 'inactive', elapsed(b.busyMs))}
            {alerts.map(a => light(a.key, a.tone, a.text))}
          </Box>
          {/* Grows to the right edge and ends there: beside the status when both fit, on its own line when not. */}
          <Box key="buttons-end" {...row} justifyContent="flex-end" flexGrow={1}>
            {group('buttons', [...favs.map(s => button(`fav-${s.id}`, s.zh, () => fillSkill(s.id))), fold('展開')])}
          </Box>
        </Box>,
      )

    // The star and the name take one width, the longest name's, so what each skill does starts in one column.
    // shortcut: a Chinese character is two terminal columns, plus the star and the gaps; a Latin name gets more
    // room than it needs.
    const longest = Math.max(0, ...inOpen.map(s => [...s.zh].length))
    const nameW = longest * 2 + 4
    const cell = (sk: (typeof CATALOG)[number]) => (
      <Box key={`skill-${sk.id}`} flexDirection="row" alignItems="center" gap={2} width={cellW}>
        {sk.runnable ? (
          <Box flexDirection="row" alignItems="center" gap={1} width={nameW}>
            <Button key={`star-${sk.id}`} plain onPress={() => star(sk.id)}>
              <Text color="warning">{b.favorites.includes(sk.id) ? '★' : '☆'}</Text>
            </Button>
            <Button key={`run-${sk.id}`} plain label={sk.zh} onPress={() => fillSkill(sk.id)}>
              <Text bold>{sk.zh}</Text>
            </Button>
          </Box>
        ) : (
          <Box width={nameW}>
            <Text dimColor>{sk.zh}</Text>
          </Box>
        )}
        <Text dimColor wrap="truncate-end">
          {sk.runnable ? sk.hint : `${sk.hint}（不能直接執行）`}
        </Text>
      </Box>
    )

    return stack(
      <Box flexDirection="column" gap={1} width={width}>
        <Box key="skills" flexDirection="column">
          <Box key="skills-head" {...row} columnGap={2}>
            <Select key="category" label="分類" options={CATEGORIES.map(c => ({ value: c }))} value={open} onSelect={pickCategory} />
            <Text dimColor>按名稱把指令填入輸入框，☆ 加入常用</Text>
          </Box>
          <Box key="skill-list" {...row} columnGap={2}>
            {inOpen.map(cell)}
          </Box>
        </Box>
        {/* Last, like the collapsed row: the levels on the left, the actions ending at the right edge, on a line of
            their own when both do not fit. 收合 lands where 展開 was, so the pointer stays put. */}
        <Box key="bottom" {...row} columnGap={2}>
          <Box key="levels-row" {...row} columnGap={1}>
            <Text dimColor>精簡程度</Text>
            {/* The five levels, by the names /task-mode takes; the one that stands has the pill's dot. */}
            {group(
              'levels',
              MODES.map(m =>
                m === shown ? (
                  <Button key={`mode-${m}`} plain label={m} onPress={() => setMode(m)}>
                    <Text color={dotColor}>●</Text> <Text bold>{m}</Text>
                  </Button>
                ) : (
                  <Button key={`mode-${m}`} plain dimColor label={m} onPress={() => setMode(m)} />
                ),
              ),
            )}
          </Box>
          <Box key="actions-end" {...row} justifyContent="flex-end" flexGrow={1}>
            {group(
              'actions',
              actions.map(x => (x.key === 'details' ? fold(x.label) : button(x.key, x.label, x.onPress))),
            )}
          </Box>
        </Box>
      </Box>,
    )
  }).catch(($, e, next) => next(e))
}
