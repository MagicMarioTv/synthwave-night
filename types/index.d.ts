/** A neon tag drawn under a tool row. */
export type Tag = { label: string; color: string }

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
    }
  }
}
