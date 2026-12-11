import { atom, read, update } from 'claude-code'
import type { Register, ThemeSetArgs } from 'claude-code'

import type { Tag } from '../types'

import { makeColors } from './make-colors.js'

// Synthwave night: deep purple surfaces, hot pink and cyan neon.
const { theme, problems } = makeColors({
  label: 'Synthwave night',
  only: 'dark',
  roles: { accent: '#ff3ea5', danger: '#ff4d6d', success: '#3cf2a0', warning: '#ffb347', pro: '#b967ff' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#120a24',
        'surface-1': '#190f2f',
        'surface-2': '#1f1338',
        'surface-3': '#251741',
        'text-primary': '#f7eeff',
        'text-secondary': '#d8c6f2',
        'text-muted': '#ad98cc',
      },
    },
  },
})

// The scene, built once: stars, a striped sun behind mountains, and a neon
// grid floor whose lines roll toward the viewer.
const HORIZON = 600

function buildScene(): string {
  const stars: string[] = []
  // A fixed scatter, so the sky is the same every time.
  let seed = 7
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }
  for (let i = 0; i < 70; i++) {
    const x = Math.round(rand() * 1600)
    const y = Math.round(rand() * (HORIZON - 160))
    const r = (0.6 + rand() * 1.4).toFixed(1)
    const delay = (rand() * 6).toFixed(1)
    const cls = i % 3 === 0 ? 'star tw' : 'star'
    stars.push(`<circle class="${cls}" style="animation-delay:-${delay}s" cx="${x}" cy="${y}" r="${r}"/>`)
  }

  // Vertical grid lines fanning out from the vanishing point.
  const fan: string[] = []
  for (let k = -12; k <= 12; k++) {
    fan.push(`<line x1="800" y1="${HORIZON}" x2="${800 + k * 170}" y2="900"/>`)
  }

  // Horizontal lines. The rolling ones fade in from the horizon and speed up
  // as they near the viewer; the still ones show only when motion is off.
  const rolling: string[] = []
  const still: string[] = []
  const count = 8
  for (let i = 0; i < count; i++) {
    rolling.push(`<line class="roll" style="animation-delay:-${((i * 6) / count).toFixed(2)}s" x1="0" y1="${HORIZON}" x2="1600" y2="${HORIZON}"/>`)
    const t = (i + 1) / count
    const y = Math.round(HORIZON + (900 - HORIZON) * t * t)
    still.push(`<line x1="0" y1="${y}" x2="1600" y2="${y}"/>`)
  }

  const stripes: string[] = []
  for (let i = 0; i < 6; i++) {
    const y = 470 + i * 22
    const hgt = 3 + i * 2.2
    stripes.push(`<rect x="560" y="${y}" width="480" height="${hgt.toFixed(1)}" fill="#000000"/>`)
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#07021a"/>
<stop offset="0.55" stop-color="#1d0a3e"/>
<stop offset="0.85" stop-color="#4a1260"/>
<stop offset="1" stop-color="#7a1a6e"/>
</linearGradient>
<linearGradient id="sun" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#ffe36e"/>
<stop offset="0.5" stop-color="#ff8a5c"/>
<stop offset="1" stop-color="#ff2e93"/>
</linearGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#2a0838"/>
<stop offset="1" stop-color="#08020f"/>
</linearGradient>
<radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
<stop offset="0" stop-color="#ff3ea5" stop-opacity="0.55"/>
<stop offset="1" stop-color="#ff3ea5" stop-opacity="0"/>
</radialGradient>
<mask id="cut">
<rect x="560" y="240" width="480" height="440" fill="#ffffff"/>
${stripes.join('')}
</mask>
</defs>
<style>
.star { fill: #f3e9ff; opacity: 0.7; }
.tw { animation: twinkle 7s ease-in-out infinite; }
@keyframes twinkle { 0%, 100% { opacity: 0.75; } 50% { opacity: 0.2; } }
.sunglow { animation: breathe 10s ease-in-out infinite; transform-origin: 800px 500px; }
@keyframes breathe { 0%, 100% { opacity: 0.8; transform: scale(1); } 50% { opacity: 1; transform: scale(1.06); } }
.grid line { stroke: #ff3ea5; stroke-width: 1.6; }
.fan line { stroke: #ff3ea5; stroke-opacity: 0.55; stroke-width: 1.4; }
.roll { opacity: 0; animation: roll 6s cubic-bezier(0.55, 0, 1, 0.45) infinite; }
@keyframes roll { 0% { transform: translateY(0px); opacity: 0; } 15% { opacity: 0.9; } 100% { transform: translateY(300px); opacity: 0.9; } }
.still { opacity: 0.8; animation: hide 0.5s forwards; }
@keyframes hide { to { opacity: 0; } }
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g>${stars.join('')}</g>
<circle class="sunglow" cx="800" cy="500" r="330" fill="url(#glow)"/>
<circle cx="800" cy="460" r="200" fill="url(#sun)" mask="url(#cut)"/>
<path d="M0 ${HORIZON} L120 540 L230 575 L360 500 L470 560 L560 530 L640 ${HORIZON} Z" fill="#14062a" stroke="#b967ff" stroke-width="2" stroke-linejoin="round"/>
<path d="M960 ${HORIZON} L1050 520 L1150 565 L1260 490 L1380 555 L1480 515 L1600 560 L1600 ${HORIZON} Z" fill="#14062a" stroke="#2de2e6" stroke-width="2" stroke-linejoin="round"/>
<rect y="${HORIZON}" width="1600" height="${900 - HORIZON}" fill="url(#floor)"/>
<g class="grid fan">${fan.join('')}</g>
<g class="grid still">${still.join('')}</g>
<g class="grid">${rolling.join('')}</g>
<line x1="0" y1="${HORIZON}" x2="1600" y2="${HORIZON}" stroke="#ff7ad1" stroke-width="2.5"/>
</svg>`
}

const SCENE = buildScene()

// While Claude works, the sun's glow burns brighter and pulses faster.
const SCENE_BUSY = SCENE
  .replace('.sunglow { animation: breathe 10s', '.sunglow { animation: breathe 3s')
  .replace('stop-color="#ff3ea5" stop-opacity="0.55"', 'stop-color="#ff5ab4" stop-opacity="0.85"')

// Session state, kept across reloads of the mod.
const startedAt = atom({ plugin: 'synthwave-night', key: 'startedAt' } as const, null)
const now = atom({ plugin: 'synthwave-night', key: 'now' } as const, 0)
const tools = atom({ plugin: 'synthwave-night', key: 'tools' } as const, 0)
const isWorking = atom({ plugin: 'synthwave-night', key: 'isWorking' } as const, false)

// A five-bar equalizer for the band: bouncing while Claude works, resting when idle.
function equalizer(isMoving: boolean): string {
  const heights = [6, 11, 15, 9, 13]
  const bars = heights
    .map((h, i) => `<rect class="b" style="animation-delay:-${(i * 0.17).toFixed(2)}s" x="${i * 8}" y="${16 - h}" width="5" height="${h}" rx="1"/>`)
    .join('')
  const motion = isMoving
    ? '.b { transform-box: fill-box; transform-origin: 50% 100%; animation: eq 0.9s ease-in-out infinite alternate; } @keyframes eq { from { transform: scaleY(0.3); } to { transform: scaleY(1); } }'
    : '.b { opacity: 0.55; }'
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 37 16"><defs><linearGradient id="eqg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff3ea5"/><stop offset="1" stop-color="#2de2e6"/></linearGradient></defs><style>.b { fill: url(#eqg); } ${motion}</style>${bars}</svg>`
}
const EQ_ON = equalizer(true)
const EQ_OFF = equalizer(false)

function formatElapsed(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60000))
  if (minutes < 60) {
    return `${minutes}m`
  }
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

// Neon tags for tool rows, by what the tool does.
function tagFor(tool: string): Tag | undefined {
  if (['Edit', 'MultiEdit', 'Write', 'NotebookEdit'].includes(tool)) {
    return { label: 'EDIT', color: '#ff3ea5' }
  }
  if (['Bash', 'PowerShell'].includes(tool)) {
    return { label: 'SHELL', color: '#2de2e6' }
  }
  if (['Read', 'Glob', 'Grep'].includes(tool)) {
    return { label: 'READ', color: '#b967ff' }
  }
  if (['WebFetch', 'WebSearch'].includes(tool)) {
    return { label: 'WEB', color: '#ffb347' }
  }
  if (['Agent', 'Task'].includes(tool)) {
    return { label: 'AGENT', color: '#3cf2a0' }
  }
  if (tool.startsWith('mcp__')) {
    return { label: 'MCP', color: '#7aa2ff' }
  }
  return undefined
}


const LOOK: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: 'sunset-grid', glass: { blur: 18, tint: '#120a24', opacity: 0.55 } },
  style: {
    Text: { color: '#f7eeff' },
    Heading: { color: '#2de2e6', fontWeight: 'bold', letterSpacing: 1 },
    UserMessage: {
      backgroundColor: '#2a1242',
      borderColor: '#ff3ea5',
      borderWidth: 1,
      radius: 14,
      padding: 12,
      shadow: { blur: 14, color: '#ff3ea566' },
    },
    AssistantMessage: {
      backgroundColor: '#140b26',
      borderColor: '#2de2e6',
      borderWidth: 1,
      radius: 14,
      padding: 14,
      shadow: { blur: 14, color: '#2de2e644' },
    },
    ToolUse: { color: '#d8c6f2', backgroundColor: '#1a1030', borderColor: '#b967ff66', borderWidth: 1, radius: 8, paddingX: 8 },
  },
  sound: {
    ambience: {
      layers: [
        // A low, slowly opening synth pad.
        { wave: 'saw', notes: ['A2', 'E3'], drone: true, gain: 0.12, filter: { type: 'lowpass', hz: 300, to: 900 } },
        { wave: 'sine', notes: ['A1'], drone: true, gain: 0.15 },
        // An occasional soft bell from the arpeggio.
        { wave: 'bell', notes: ['A4', 'C5', 'E5', 'G5'], scatter: 0.08, gain: 0.08, release: 2.5 },
      ],
      reverb: 0.5,
    },
    cues: {
      send: { layers: [{ wave: 'triangle', notes: ['E5'], glide: 5, release: 0.2, gain: 0.25 }] },
      done: { layers: [{ wave: 'bell', notes: ['A4', 'C5', 'E5'], step: 0.09, release: 0.8, gain: 0.3 }], reverb: 0.4 },
      error: { layers: [{ wave: 'saw', notes: ['A3'], glide: -5, release: 0.3, gain: 0.2, filter: { type: 'lowpass', hz: 1200 } }] },
    },
  },
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }

    let set
    try {
      set = await $.theme.set(LOOK)
    } catch (error) {
      // An older build may refuse sound or style: keep the colors and scene.
      $.ui.log(String(error))
      set = await $.theme.set({ colors: LOOK.colors, backdrop: LOOK.backdrop })
    }

    if (!set.isDrawn) {
      $.ui.status(set.reason)
    }

    // The session timer: start it once, and tick every 30 seconds so the band redraws.
    const time = await $.clock.now()
    await update($, startedAt, value => value ?? time)
    await update($, now, () => time)
    $.clock.every(30000, async () => {
      const t = await $.clock.now()
      await update($, now, () => t)
    })

    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      await update($, isWorking, () => true)
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      await update($, isWorking, () => false)
      const t = await $.clock.now()
      await update($, now, () => t)
    }
    return next(e)
  })

  on('tool.call', ($, e, next) => {
    // Count without holding up the call; a failed write is ignored.
    update($, tools, n => n + 1).catch(() => undefined)
    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)
    const busy = await read($, isWorking)
    return (
      <Svg
        source={busy ? SCENE_BUSY : SCENE}
        alt="A synthwave sunset: a striped sun over neon mountains and a rolling pink grid"
        isInteractive
      />
    )
  })

  // The neon status band above the prompt.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) {
      return next(e)
    }
    const { Box, Text } = $.ui.resolve(e)
    const start = await read($, startedAt)
    const tick = await read($, now)
    const count = await read($, tools)
    const working = e.props.isWorking
    const elapsed = start === null ? '0m' : formatElapsed(tick - start)
    let eq
    if (e.surface === 'desktop' || e.surface === 'mobile') {
      const { Svg } = $.ui.resolve(e)
      eq = <Svg source={working ? EQ_ON : EQ_OFF} alt={working ? 'Equalizer, bouncing' : 'Equalizer, resting'} width={37} height={16} />
    } else {
      eq = <Text color="#ff3ea5">{working ? '▃▆█▅▇' : '▁▂▃▂▁'}</Text>
    }

    return (
      <Box flexDirection="row" alignItems="center" gap={2}>
        {eq}
        <Text color="#ff3ea5" bold>
          SYNTHWAVE
        </Text>
        <Text color="#2de2e6">⏱ {elapsed}</Text>
        <Text color="#b967ff">
          ⚡ {count} {count === 1 ? 'tool' : 'tools'}
        </Text>
        {working ? <Text color="#ffb347">● working</Text> : <Text dimColor>○ idle</Text>}
      </Box>
    )
  })

  // A neon tag under each tool row, colored by what the tool does.
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    const tag = tagFor(e.props.tool)
    if (tag === undefined) {
      return next(e)
    }
    const row = await next(e)
    const { Box, Text } = $.ui.resolve(e)
    const color = e.props.isErrored ? '#ff4d6d' : tag.color
    const state = e.props.isRunning ? ' ···' : e.props.isErrored ? ' ✕' : e.props.isInterrupted ? ' ⏸' : ''
    return (
      <Box flexDirection="column">
        {row}
        <Text color={color} bold size="caption">
          ◆ {tag.label}
          {state}
        </Text>
      </Box>
    )
  })
}
