export type Tests = {
  state: 'none' | 'pass' | 'fail' | 'stale'
  passed?: number
  failed?: number
}

export type Tokens = { input: number; output: number; cacheRead: number; cacheWrite: number }

export type Band = {
  model: string
  cost: number
  spent: number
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
  dupes: { name: string; like: string }[]
  removed: string[]
  openCallers: string[]
  tests: Tests
  // The panel open above the band's line: the level menu, the tools, or the tools with the skill list.
  panel: '' | 'levels' | 'tools' | 'skills'
  hidden: boolean
  // The skill list's open category.
  category: string
}

declare module 'claude-code' {
  interface PluginState {
    'agent-skills': { band: Band; mode: string; update: string }
  }
}
