import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { boardHtml, tasksFrom } from './board'
import { CATALOG } from './catalog'
import type { Band } from './types'
import type { Col, Tone } from './metrics'
import {
  GREP_DEFS,
  NO_TOKENS,
  addTokens,
  addedLines,
  callsIn,
  textCols,
  lightSvg,
  defsIn,
  duplicateOf,
  elapsed,
  fmtTokens,
  hits,
  isCode,
  isSource,
  isTestCommand,
  mainModel,
  markdown,
  metricsSvg,
  MODEL_PATTERN,
  pack,
  parseDefs,
  percent,
  resume,
  snapshot,
  testCounts,
  sessionTitle,
  taskKey,
  testsLabel,
  testsZh,
  TITLE_RECORD,
  totalTokens,
  upsertCsv,
} from './metrics'

// Ported from Ponytail 5.3.2 hooks/band (MIT, ../../skills/LICENSE-Ponytail). Changes: the level is the router's
// per-task choice unless the person sets one (band buttons or /task-mode), kept in the `mode` atom ('' = auto); no webhook, since the plugin sends nothing off the
// machine; Review and Audit run this plugin's skills; /task-band hides it; it stands down while upstream Ponytail is on. The ledger path is unchanged,
// so an existing Ponytail board keeps its history.
const MODES = ['auto', 'off', 'lite', 'full', 'ultra']
// What each level means, next to its English name (the name /task-mode takes).
const MODE_ZH: Record<string, string> = { auto: '自動', off: '關閉', lite: '輕度', full: '標準', ultra: '最嚴' }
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
// The skill a first press armed, as `id@ms`: a second press within CONFIRM_MS runs it.
const armed = atom({ plugin: 'agent-skills', key: 'armed' } as const, '')
const CONFIRM_MS = 6000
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

// The same commands a person types, so the skills stay the only logic.
const run = ($: EngineInterface, command: string, args = '') => $.command.run({ command, args })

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
    const reuse = percent(b.reused.length, b.created.length)
    const avg = b.turns > 0 ? b.spent / b.turns : 0
    const last = b.turnCosts[b.turnCosts.length - 1]

    const level = await read($, mode)
    const updateState = await read($, updating)
    const armedState = await read($, armed)
    const setMode = (m: string) => setLevel($, m === 'auto' ? '' : m).catch(() => $.ui.toast('任務列：無法變更等級'))
    const shown = level || 'auto'
    const toggle = async () => {
      await update($, band, x => ({ ...x, details: !x.details }))
      await $.store.set('details', !b.details)
    }
    // Two presses run a skill: on a touch screen a tap clicks wherever the pointer is moved, and one stray
    // tap must not start a review turn (seen on F8, 2026-12-09). The first press arms it for CONFIRM_MS.
    const armedId = (() => {
      const [id = '', at = '0'] = armedState.split('@')
      return now - Number(at) < CONFIRM_MS ? id : ''
    })()
    const runSkill = async (id: string) => {
      const t = await $.clock.now()
      const [was = '', at = '0'] = (await read($, armed)).split('@')
      if (was === id && t - Number(at) < CONFIRM_MS) {
        await update($, armed, () => '')
        return run($, `agent-skills:${id}`)
      }
      const token = `${id}@${t}`
      await update($, armed, () => token)
      $.clock.after(CONFIRM_MS, () => update($, armed, x => (x === token ? '' : x)))
    }
    const runLabel = (id: string, zh: string) => (armedId === id ? `再按一次：${zh}` : zh)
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

    const { Box, Text, Button, Svg } = $.ui.resolve(e)
    const stack = (mine: NonNullable<typeof below>) => (below ? <Box flexDirection="column">{mine}{below}</Box> : mine)

    const testsText =
      b.tests.state === 'pass'
        ? `${b.tests.passed ?? ''} 通過`.trim()
        : b.tests.state === 'fail'
          ? `${b.tests.failed ?? ''} 失敗`.trim()
          : b.tests.state === 'stale'
            ? '變更後未測試'
            : ''
    const testsColor: Tone = b.tests.state === 'pass' ? 'success' : b.tests.state === 'fail' ? 'error' : 'warning'
    const dupe = b.dupes[0]
    const hasDupes = dupe !== undefined
    const hasOpen = b.openCallers.length > 0

    const favs = b.favorites.flatMap(id => CATALOG.filter(s => s.id === id))
    const bodyCols = e.props.bodyColumns
    // A desktop draws each Button natively, its hover fill wider than the label: two more columns between
    // neighbors keep that fill off the next word.
    const pad = e.surface === 'desktop' ? 2 : 0
    const btnW = (label: string) => textCols(label) + 6 + pad
    // Favorites that fit one line next to 任務看板 and 展開; the rest fold into +N.
    let room = bodyCols - btnW('任務看板') - btnW('展開')
    if (favs.reduce((n, s) => n + btnW(s.zh), 0) > room) room -= btnW(`+${favs.length}`)
    let fit = 0
    for (const s of favs) {
      if (btnW(s.zh) > room) break
      room -= btnW(s.zh)
      fit++
    }

    if (!b.details) {
      // Each item with the columns it takes, gap included: a row that does not fit is split, never squeezed.
      const item = <N,>(key: string, w: number, node: N) => ({ key, w, node })
      const txt = (key: string, text: string, color?: string, dim?: boolean) =>
        item(key, textCols(text) + 2, <Text key={key} color={color} dimColor={dim}>{text}</Text>)
      // A status light: a colored dot, then the text in the normal color.
      // The desktop draws the task board's glowing light; a terminal gets a colored ●.
      const light = (key: string, color: Tone, text: string) =>
        item(
          key,
          textCols(text) + 4,
          e.surface === 'desktop' ? (
            <Box key={key} flexDirection="row" alignItems="center" gap={1}>
              <Svg source={lightSvg(color)} alt="" />
              <Text>{text}</Text>
            </Box>
          ) : (
            <Text key={key}>
              <Text color={color}>●</Text> {text}
            </Text>
          ),
        )
      const status = [
        item(
          'mode',
          textCols(`● 精簡：${MODE_ZH[shown]}`) + 2,
          // The pill opens the levels: a level is one more click, never a turn.
          <Button key="mode" plain onPress={toggle}>
            <Text color={shown === 'off' ? 'inactive' : 'success'}>●</Text> 精簡：{MODE_ZH[shown]}
          </Button>,
        ),
        txt('spent', `$${b.spent.toFixed(2)}`),
        ...(last !== undefined ? [txt('last', `上回 $${last.toFixed(2)}`, undefined, true)] : []),
        // Yellow while Claude works on a turn, gray when it waits for you.
        light('busy', e.props.isWorking ? 'warning' : 'inactive', elapsed(b.busyMs)),
        // Reuse is green until a new function looks like an existing one.
        ...(reuse !== undefined ? [light('reuse', hasDupes ? 'warning' : 'success', `重用 ${reuse}%`)] : []),
        ...(hasDupes ? [light('dupes', 'warning', `${b.dupes.length} 項重複？`)] : []),
        ...(hasOpen ? [light('open', 'warning', `${b.openCallers.length} 個呼叫端未處理`)] : []),
        ...(testsText !== '' ? [light('tests', testsColor, testsText)] : []),
      ]
      const btn = (key: string, label: string, onPress: () => unknown) =>
        item(key, btnW(label), <Button key={key} plain label={label} onPress={onPress} />)
      const buttons = [
        ...favs.slice(0, fit).map(s => btn(`fav-${s.id}`, runLabel(s.id, s.zh), () => runSkill(s.id))),
        ...(favs.length > fit ? [btn('more', `+${favs.length - fit}`, toggle)] : []),
        btn('board', '任務看板', board),
        btn('details', '展開', toggle),
      ]
      // Status items sit two columns apart; only the buttons need the wider gap for the desktop's hover fill.
      const statusRow = (key: string, xs: typeof status) => (
        <Box key={key} flexDirection="row" alignItems="center" gap={2}>
          {xs.map(x => x.node)}
        </Box>
      )
      const buttonRow = (key: string, xs: typeof buttons) => (
        <Box key={key} flexDirection="row" alignItems="center" gap={2 + pad}>
          {xs.map(x => x.node)}
        </Box>
      )
      const total = [...status, ...buttons].reduce((n, x) => n + x.w, 0)
      if (total <= bodyCols)
        return stack(
          <Box flexDirection="row" alignItems="center" gap={2} width={bodyCols}>
            {statusRow('status', status)}
            <Box flexGrow={1} />
            {buttonRow('buttons', buttons)}
          </Box>,
        )
      // Too wide for one row: status lines, then the buttons at the right end, as upstream Ponytail keeps them.
      const statusLines = pack(status, x => x.w, bodyCols)
      return stack(
        <Box flexDirection="column" width={bodyCols}>
          {statusLines.map((line, i) => statusRow(`compact-${i}`, line))}
          {pack(buttons, x => x.w, bodyCols).map((line, i) => (
            <Box key={`compact-${statusLines.length + i}`} flexDirection="row" alignItems="center">
              <Box flexGrow={1} />
              {buttonRow(`buttons-${i}`, line)}
            </Box>
          ))}
        </Box>,
      )
    }

    // Only columns that say something; callers and tests appear once there is something to report.
    const cols: Col[] = [
      { key: 'cost', label: '花費', value: `$${b.spent.toFixed(2)}`, sub: last === undefined ? '' : `上回 $${last.toFixed(2)} · 平均 $${avg.toFixed(2)}` },
      { key: 'tokens', label: 'Token', value: fmtTokens(totalTokens(b.tokens)), sub: `輸出 ${fmtTokens(b.tokens.output)} · ${b.turns} 回合` },
      { key: 'time', label: '執行時間', value: elapsed(b.busyMs), sub: b.turns > 0 ? `平均 ${elapsed(b.busyMs / b.turns)} / 回合` : '' },
    ]
    if (b.reused.length + b.created.length > 0) {
      cols.push({
        key: 'reuse',
        label: '重用',
        value: reuse === undefined ? `${b.created.length} 新增` : `${reuse}%`,
        sub: dupe ? `${dupe.name} ≈ ${dupe.like}` : reuse === undefined ? `${b.reused.length} 重用` : `${b.reused.length} 重用 · ${b.created.length} 新增`,
        tone: hasDupes ? 'warning' : 'success',
      })
    }
    if (hasOpen) {
      cols.push({ key: 'callers', label: '呼叫端', value: `${b.openCallers.length} 未處理`, sub: b.openCallers.slice(0, 2).join(', '), tone: 'warning' })
    }
    if (b.tests.state !== 'none') {
      cols.push({
        key: 'tests',
        label: '測試',
        value: testsZh(testsLabel(b.tests)),
        sub: b.tests.state === 'pass' ? '最後變更之後' : b.tests.state === 'fail' ? '上次執行' : '之後程式碼有變更',
        tone: b.tests.state === 'pass' ? 'success' : b.tests.state === 'fail' ? 'error' : 'warning',
      })
    }

    let metrics = (
      <Box flexDirection="column" gap={1}>
        <Text dimColor wrap="truncate-end">
          {'─'.repeat(e.props.bodyColumns)}
        </Text>
        <Box flexDirection="row" gap={2}>
          {cols.map(c => (
            <Box key={c.key} flexDirection="column" width={Math.max(10, Math.floor(e.props.bodyColumns / cols.length) - 2)}>
              <Text dimColor>{c.label}</Text>
              <Text bold color={c.tone}>
                {c.value}
              </Text>
              <Text dimColor wrap="truncate-end">
                {c.sub}
              </Text>
            </Box>
          ))}
        </Box>
      </Box>
    )
    // Text glyphs make broken lines in the desktop's proportional font; an SVG draws real ones.
    if (e.surface === 'desktop') {
      metrics = <Svg source={metricsSvg(cols, b.turnCosts)} alt={cols.map(c => `${c.label} ${c.value}`).join(', ')} />
    }

    // Skills by category: pick a category, run a skill, or star it for the compact row.
    const open = b.category || CATEGORIES[0] || ''
    const inOpen = CATALOG.filter(s => s.category === open)
    const width = e.props.bodyColumns
    // Lines that fit the band: the row does not wrap by itself, so a narrow window cut the last categories off.
    const catRows = pack(CATEGORIES, c => textCols(c) + 5 + pad, width - 6)
    // One skill per cell with what it does, so a name never has to explain itself; a wide band
    // (a computer screen) puts several cells on a line instead of leaving the right side empty.
    const perLine = Math.max(1, Math.floor(width / SKILL_COLS))
    const cellW = Math.floor(width / perLine) - 2
    const cell = (sk: (typeof CATALOG)[number]) =>
      sk.runnable ? (
        <Box key={`skill-${sk.id}`} flexDirection="row" alignItems="center" gap={1 + pad} width={cellW}>
          <Button key={`star-${sk.id}`} plain onPress={() => star(sk.id)}>
            <Text color="warning">{b.favorites.includes(sk.id) ? '★' : '☆'}</Text>
          </Button>
          <Button key={`run-${sk.id}`} plain label={runLabel(sk.id, sk.zh)} onPress={() => runSkill(sk.id)} />
          <Text dimColor wrap="truncate-end">
            {sk.hint}
          </Text>
        </Box>
      ) : (
        <Box key={`skill-${sk.id}`} flexDirection="row" alignItems="center" gap={1 + pad} width={cellW}>
          <Text dimColor>
            {'  '}
            {sk.zh}
          </Text>
          <Text dimColor wrap="truncate-end">
            {sk.hint}（不能直接執行）
          </Text>
        </Box>
      )
    const skillLines = Array.from({ length: Math.ceil(inOpen.length / perLine) }, (_, i) => inOpen.slice(i * perLine, (i + 1) * perLine))
    const skills = (
      <Box key="skills" flexDirection="column">
        {catRows.map((line, i) => (
          <Box key={`cats-${i}`} flexDirection="row" alignItems="center" gap={1 + pad}>
            <Text dimColor>{i === 0 ? '技能' : '    '}</Text>
            {line.map(c => (
              <Button key={`cat-${c}`} plain label={c === open ? `▸${c}` : c} {...(c === open ? {} : { dimColor: true })} onPress={() => pickCategory(c)} />
            ))}
          </Box>
        ))}
        {skillLines.map((line, i) => (
          <Box key={`skills-${i}`} flexDirection="row" alignItems="center" gap={2}>
            {line.map(cell)}
          </Box>
        ))}
      </Box>
    )

    const busy = updateState.startsWith('busy:') && now - Number(updateState.slice(5)) < UPDATE_STALE_MS
    // Upstream Ponytail's order: the copy and the tools, then the button that folds the band at the right end.
    const actions = [
      { key: 'copy', label: '複製任務摘要', onPress: copy },
      { key: 'update', label: updateState === 'ready' ? '套用更新' : busy ? '更新中…' : '更新技能', onPress: () => updateSkills().catch(() => update($, updating, () => '')) },
      { key: 'board', label: '任務看板', onPress: board },
      { key: 'details', label: '收合', onPress: toggle },
    ]
    const levels = ['', ...MODES]
    const levelW = (m: string) => (m === '' ? 10 : textCols(MODE_ZH[m] ?? m) + 4 + pad)
    const levelNode = (m: string) =>
      m === '' ? (
        <Text key="mode-label" dimColor>
          精簡程度
        </Text>
      ) : (
        <Button key={`mode-${m}`} plain label={m === shown ? `● ${MODE_ZH[m]}` : MODE_ZH[m]} {...(m === shown ? {} : { dimColor: true })} onPress={() => setMode(m)} />
      )
    const actionNode = (x: (typeof actions)[number]) => <Button key={x.key} plain label={x.label} onPress={x.onPress} />
    const oneLine = levels.reduce((n, m) => n + levelW(m), 0) + actions.reduce((n, x) => n + btnW(x.label), 0) <= width

    // Upstream Ponytail's layout: the levels on the left and the actions at the right end of one row, the
    // metrics under it. A band too narrow for that row puts the actions on their own lines, still at the right.
    const top = oneLine
      ? [
          <Box key="top" flexDirection="row" alignItems="center" gap={1 + pad} width={width}>
            {levels.map(levelNode)}
            <Box flexGrow={1} />
            {actions.map(actionNode)}
          </Box>,
        ]
      : [
          // The actions at the right end, 收合 last as upstream's Compact; packing keeps each line on screen.
          ...pack(actions, x => btnW(x.label), width).map((line, i) => (
            <Box key={`actions-${i}`} flexDirection="row" alignItems="center" gap={2 + pad} width={width}>
              <Box flexGrow={1} />
              {line.map(actionNode)}
            </Box>
          )),
          ...pack(levels, levelW, width).map((line, i) => (
            <Box key={`modes-${i}`} flexDirection="row" alignItems="center" gap={1 + pad}>
              {line.map(levelNode)}
            </Box>
          )),
        ]

    return stack(
      <Box flexDirection="column" gap={1} width={width}>
        {top}
        {skills}
        {metrics}
      </Box>
    )
  }).catch(($, e, next) => next(e))
}
