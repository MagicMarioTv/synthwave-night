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
    }
  }
}
