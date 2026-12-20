export type Tests = {
  state: 'none' | 'unknown' | 'pass' | 'fail' | 'stale'
  passed?: number
  failed?: number
}

export type Tokens = { input: number; output: number; cacheRead: number; cacheWrite: number }

export type Band = {
  model: string
  cost: number
  spent: number | null
  turns: number
  turnCosts: number[]
  tokens: Tokens
  busyMs: number
  name: string
  project: string
  session: string
  transcript: string
  reused: string[]
  created: string[]
  removed: string[]
  // The skills whose text reached a model in this task (skill.prompt: typed, called, or preloaded into a subagent).
  // Optional: a band stored before it existed has none.
  used?: string[]
  openCallers: string[]
  tests: Tests
  // The panel open above the band's line: the level menu, the tools, or the tools with the skill list.
  panel: '' | 'levels' | 'tools' | 'skills'
  page?: number
  query?: string
  preview?: { session: string; turn: number; version: number; mode: string; skills: string[]; summary: string }
  hidden: boolean
  // The skill list's open category.
  category: string
}

declare module 'claude-code' {
  interface PluginState {
    'agent-skills': { band: Band; mode: string; update: string }
  }
}
