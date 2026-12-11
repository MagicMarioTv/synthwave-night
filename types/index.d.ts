/** A neon tag drawn under a tool row. */
export type Tag = { label: string; color: string }

/** A file Claude changed in this session, and how many times. */
export type EditedFile = { path: string; edits: number }

/** What the stats pane shows. */
export type SessionStats = {
  /** Tool calls by tag label (EDIT, SHELL, ...), with OTHER for the rest. */
  byTag: Record<string, number>
  /** Files changed, most recent first. */
  files: EditedFile[]
  /** Seconds each finished main-loop turn took, oldest first, the last 30. */
  turns: number[]
}

/** A file git reports as changed. */
export type GitFile = {
  path: string
  /** M, A, D, R, C, U, or ? for untracked. */
  status: string
  /** Lines added and removed against the last commit; null when unknown or binary. */
  added: number | null
  removed: number | null
}

/** What the Git section shows. */
export type GitInfo = {
  /** repo, none (not a repository) or error. */
  state: string
  /** Why there is no repository to show, when state is not repo. */
  message: string
  /** The repository's name: its main folder's name. */
  repo: string
  /** The linked worktree's folder name when the session runs in one; null in the main checkout. */
  worktree: string | null
  branch: string
  upstream: string | null
  ahead: number
  behind: number
  files: GitFile[]
}

/** One file's diff, as the pane shows it. */
export type GitDiff = { path: string; lines: string[]; isTruncated: boolean; total: number }

/** One row of the context breakdown. */
export type ContextRow = { id: string; name: string; tokens: number; isDeferred: boolean }

/** The pane's context and usage figures, refreshed after each turn. */
export type SessionSnapshot = {
  tokens: number | null
  window: number
  percent: number | null
  autoCompactAt: number | null
  rows: ContextRow[]
  memoryFiles: number
  skills: number
  mcpTools: number
  agents: number
  costUsd: number | null
  /** True once the session has shown it runs on a Claude subscription (Pro or Max): its
   * usage then counts against the plan's limits, not dollars on a card. */
  isSubscription?: boolean
  /** The session's cost estimate when a plan window last filled up, while it stays full;
   * null when no window is full. What the session adds past it is extra usage. */
  extraFrom?: number | null
  /** The cost estimate at the last reading taken while a plan window was full. */
  extraTo?: number | null
  /** Extra usage from earlier full windows this session, in estimated US dollars. */
  extraUsd?: number
  rateLimits: { kind: string; percentUsed: number; resetsAt: string | null }[]
}

/** A task running in the background: a shell, a subagent, a monitor or a workflow. */
export type BackgroundTask = {
  id: string
  /** shell, subagent, monitor, workflow, or another type the engine names. */
  type: string
  status: string
  description: string
  /** The command line, for a shell. */
  command: string | null
  /** When the mod first saw it, ms since the epoch; null if unknown. */
  since: number | null
}

declare module 'claude-code' {
  interface PluginState {
    'synthwave-night': {
      /** When this session's timer started, ms since the epoch. */
      startedAt: number | null
      /** The last clock tick, so the band's timer redraws. */
      now: number
      /** Tool calls made in this session. */
      tools: number
      /** True while a main-loop model turn runs. */
      isWorking: boolean
      /** When the running main-loop turn started, ms since the epoch. */
      turnStartedAt: number | null
      /** The stats pane's numbers. */
      stats: Shaped<SessionStats>
      /** Context and usage, as of the last refresh. */
      snapshot: Shaped<SessionSnapshot | null>
      /** Background shells, monitors and workflows, as last seen. */
      background: Shaped<BackgroundTask[]>
      /** Subagents still running, from the agent list. */
      agents: Shaped<BackgroundTask[]>
      /** The background task the pane has opened, by id; null when none is. */
      openTask: string | null
      /** The connector group the pane has opened (connected, pending, needs-auth, failed, disabled); null when none is. */
      openConnectors: string | null
      /** Connector logos by site key: a PNG as base64, or null where none was found. */
      logos: Shaped<Record<string, string | null>>
      /** The chosen palette's id: night, miami, outrun or cyber. */
      palette: string
      /** The Git section: branch and changed files, as of the last refresh. */
      git: Shaped<GitInfo | null>
      /** The diff of the file the Git section has opened. */
      gitDiff: Shaped<GitDiff | null>
      /** The file the Git section has opened, by path; null when none is. */
      openFile: string | null
      /** True when the open diff shows every line, not just its first few. */
      diffExpanded: boolean
      /** True when the Git section is folded down to its heading. */
      gitCollapsed: boolean
      /** The session pane's sections, by id, in the order the person arranged them. */
      sectionOrder: Shaped<string[]>
      /** True while the pane shows its Arrange list. */
      isArranging: boolean
      /** True when the Files edited section is folded down to its heading. */
      filesCollapsed: boolean
      /** Skyline windows lit: the files edited this session. */
      litWindows: number
      /** The seasonal sky: auto (by the calendar), off, or one season held. */
      seasonMode: string
      /** How far the context window is toward auto-compact (or toward full), 0 to 1 in steps of 0.05. */
      horizon: number
      /** What is left of the five-hour plan window, 0 to 1 in 5% steps; null off a subscription. */
      fuel: number | null
      /** How much of the seven-day plan window is used, a whole percent; null off a subscription. */
      weekly: number | null
      /** When Claude last called an MCP tool, in clock milliseconds; 0 before the first. */
      lastMcpAt: number
      /** How many web searches and fetches are running now, for the satellite. */
      webCalls: number
      /** How the last test command of the turn running now went: none yet, passed or failed. */
      turnTests: 'none' | 'pass' | 'fail'
      /** When the last turn that ended with its tests passing ended, in clock milliseconds; 0 before one. */
      auroraAt: number
      /** The file Claude is editing, or last edited this session, by path; null before the first edit. */
      editingFile: string | null
      /** The shell command Claude is running now, or null when none is. */
      runningCommand: string | null
      /** True once the session pane has opened itself in this session, so a reload of the mod does not open it again. */
      isPaneAutoOpened: boolean
    }
  }
}
