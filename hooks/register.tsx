import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeSetArgs, ToolCallResult } from 'claude-code'

import type { BackgroundTask, ContextRow, SessionSnapshot, SessionStats, Tag } from '../types'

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

// The stats pane.
const PANE = 'synthwave-stats'
const PANE_TITLE = 'Synthwave session'
const TAG_ORDER: readonly Tag[] = [
  { label: 'EDIT', color: '#ff3ea5' },
  { label: 'SHELL', color: '#2de2e6' },
  { label: 'READ', color: '#b967ff' },
  { label: 'WEB', color: '#ffb347' },
  { label: 'AGENT', color: '#3cf2a0' },
  { label: 'MCP', color: '#7aa2ff' },
  { label: 'OTHER', color: '#ad98cc' },
]
const EMPTY_STATS: SessionStats = { byTag: {}, files: [], turns: [] }
// Change the shape tag when SessionStats changes, so an old stored value is dropped.
const stats = atom({ plugin: 'synthwave-night', key: 'stats' } as const, EMPTY_STATS, { shape: 'stats-1' })
const turnStartedAt = atom({ plugin: 'synthwave-night', key: 'turnStartedAt' } as const, null)

function recordCall(s: SessionStats, label: string, path: string | undefined): SessionStats {
  const byTag = { ...s.byTag, [label]: (s.byTag[label] ?? 0) + 1 }
  if (path === undefined) {
    return { ...s, byTag }
  }
  const before = s.files.find(f => f.path === path)
  const files = [{ path, edits: (before?.edits ?? 0) + 1 }, ...s.files.filter(f => f.path !== path)].slice(0, 50)
  return { ...s, byTag, files }
}

function baseName(path: string): string {
  const parts = path.split(/[\\/]/)
  return parts[parts.length - 1] ?? path
}

function formatSeconds(s: number): string {
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`
}

// Horizontal neon bars: one per tool type.
function tagChart(byTag: Record<string, number>): string {
  const rows = TAG_ORDER.filter(t => (byTag[t.label] ?? 0) > 0)
  const max = Math.max(1, ...rows.map(t => byTag[t.label] ?? 0))
  const rowH = 22
  const height = Math.max(rowH, rows.length * rowH)
  const body = rows
    .map((t, i) => {
      const n = byTag[t.label] ?? 0
      const w = Math.max(4, Math.round((n / max) * 170))
      const y = i * rowH
      return `<text x="0" y="${y + 15}" class="l">${t.label}</text><rect x="62" y="${y + 4}" width="${w}" height="13" rx="3" fill="${t.color}" class="bar"/><text x="${68 + w}" y="${y + 15}" class="n">${n}</text>`
    })
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 ${height}" width="280" height="${height}"><style>.l { fill: #d8c6f2; font: 600 11px monospace; letter-spacing: 1px; } .n { fill: #f7eeff; font: 11px monospace; } .bar { filter: drop-shadow(0 0 3px currentColor); }</style>${body}</svg>`
}

// Vertical bars: one per finished turn, height by seconds taken.
function turnChart(turns: number[]): string {
  const max = Math.max(1, ...turns)
  const barW = 8
  const gap = 2
  const width = Math.max(barW, turns.length * (barW + gap))
  const body = turns
    .map((s, i) => {
      const h = Math.max(2, Math.round((s / max) * 56))
      return `<rect x="${i * (barW + gap)}" y="${60 - h}" width="${barW}" height="${h}" rx="2" fill="url(#tg)"/>`
    })
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 60" width="${width}" height="60"><defs><linearGradient id="tg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#b967ff"/><stop offset="1" stop-color="#2de2e6"/></linearGradient></defs>${body}</svg>`
}

function textBar(n: number, max: number, width: number): string {
  const filled = Math.max(1, Math.round((n / Math.max(1, max)) * width))
  return '█'.repeat(filled)
}

// Environment, context and usage, like the app's own session panel.
const snapshot = atom({ plugin: 'synthwave-night', key: 'snapshot' } as const, null, { shape: 'snapshot-2' })

// Neon colors for the context categories.
const ROW_COLORS: Record<string, string> = {
  messages: '#2de2e6',
  mcp_tools: '#ff3ea5',
  system_tools: '#3cf2a0',
  system_prompt: '#ffb347',
  skills: '#b967ff',
  mcp_instructions: '#ff7ad1',
  custom_agents: '#7aa2ff',
  memory_files: '#f7eeff',
  autocompact_buffer: '#6b5a8c',
  compact_buffer: '#6b5a8c',
  free_space: '#2a1d40',
}
const rowColor = (id: string) => ROW_COLORS[id] ?? '#ad98cc'

function formatTokens(n: number): string {
  if (n >= 1000000) {
    return `${(n / 1000000).toFixed(1)}M`
  }
  if (n >= 1000) {
    return `${(n / 1000).toFixed(1)}K`
  }
  return String(n)
}

function percentOf(part: number, whole: number): string {
  return whole <= 0 ? '0%' : `${((part / whole) * 100).toFixed(1)}%`
}

async function refreshSnapshot($: EngineInterface): Promise<void> {
  const usage = await $.session.usage({ breakdown: 'summary' })
  const b = usage.context.breakdown
  const tokens = usage.context.tokens ?? b?.totalTokens ?? null
  const snap: SessionSnapshot = {
    tokens,
    window: usage.context.window,
    percent: tokens === null ? null : Math.round((tokens / Math.max(1, usage.context.window)) * 100),
    autoCompactAt: b?.isAutoCompactEnabled === true ? (b.autoCompactThreshold ?? null) : null,
    rows: (b?.categories ?? []).map(c => ({ id: c.id ?? c.name, name: c.name, tokens: c.tokens, isDeferred: c.isDeferred })),
    memoryFiles: b?.memoryFiles.length ?? 0,
    skills: b?.skills?.totalSkills ?? 0,
    mcpTools: b?.mcpTools.length ?? 0,
    agents: b?.agents.length ?? 0,
    costUsd: usage.cost?.usd ?? null,
    rateLimits: usage.rateLimits.map(r => ({ kind: r.kind, percentUsed: r.percentUsed, resetsAt: r.resetsAt ?? null })),
  }
  await update($, snapshot, () => snap)
}

// One stacked bar of the context window, free space as the track.
function contextBar(rows: ContextRow[], window: number): string {
  const width = 280
  let x = 0
  const segments = rows
    .filter(r => !r.isDeferred && r.id !== 'free_space' && r.tokens > 0)
    .map(r => {
      const w = Math.max(1, (r.tokens / Math.max(1, window)) * width)
      const rect = `<rect x="${x.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="10" fill="${rowColor(r.id)}"/>`
      x += w + 1
      return rect
    })
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 10" width="${width}" height="10"><rect width="${width}" height="10" rx="3" fill="#2a1d40"/>${segments}</svg>`
}

function rateLabel(kind: string): string {
  return kind.replace(/_/g, ' ')
}

// Background work: shells, monitors and workflows the mod has seen, and running subagents.
const background = atom({ plugin: 'synthwave-night', key: 'background' } as const, [], { shape: 'bg-1' })
const agents = atom({ plugin: 'synthwave-night', key: 'agents' } as const, [], { shape: 'agents-1' })

const BG_LOOK: Record<string, { icon: string; color: string }> = {
  shell: { icon: '⌁', color: '#2de2e6' },
  subagent: { icon: '◈', color: '#3cf2a0' },
  monitor: { icon: '◉', color: '#ffb347' },
  workflow: { icon: '⟳', color: '#b967ff' },
}
const bgLook = (type: string) => BG_LOOK[type] ?? { icon: '◇', color: '#ad98cc' }

async function refreshAgents($: EngineInterface): Promise<void> {
  const list = await $.agent.list()
  const running: BackgroundTask[] = list
    .filter(a => a.taskStatus === 'running' || a.taskStatus === 'pending')
    .map(a => ({
      id: a.id,
      type: 'subagent',
      status: a.taskStatus,
      description: a.description || a.label || a.type,
      command: null,
      since: a.startTime,
    }))
  await update($, agents, () => running)
}

// A shell sent to the background (run_in_background, or Ctrl+B) joins the list.
async function trackShell($: EngineInterface, command: string, description: string | undefined, ran: ToolCallResult): Promise<void> {
  const result = ran.result as { backgroundTaskId?: unknown } | undefined
  if (result === undefined || typeof result.backgroundTaskId !== 'string') {
    return
  }
  const id = result.backgroundTaskId
  const since = await $.clock.now().catch(() => null)
  const task: BackgroundTask = { id, type: 'shell', status: 'running', description: description ?? '', command, since }
  await update($, background, list => [task, ...list.filter(t => t.id !== id)])
}

// Which background task and connector group the pane has opened.
const openTask = atom({ plugin: 'synthwave-night', key: 'openTask' } as const, null)
const openConnectors = atom({ plugin: 'synthwave-night', key: 'openConnectors' } as const, null)

function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const sec = total % 60
  if (h > 0) {
    return `${h}h ${m}m ${sec}s`
  }
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`
}

const CONNECTOR_GROUPS = [
  { state: 'connected', icon: '●', color: '#3cf2a0', word: 'connected', title: 'Connected', badge: 'Connected' },
  { state: 'pending', icon: '◌', color: '#ffb347', word: 'connecting', title: 'Connecting', badge: 'Connecting' },
  { state: 'needs-auth', icon: '▲', color: '#ffb347', word: 'to reconnect', title: 'To reconnect', badge: 'Sign-in expired' },
  { state: 'failed', icon: '✕', color: '#ff4d6d', word: 'failed', title: 'Failed', badge: 'Failed' },
  { state: 'disabled', icon: '○', color: '#ad98cc', word: 'disabled', title: 'Disabled', badge: 'Disabled' },
  { state: 'copy', icon: '◇', color: '#ad98cc', word: 'plugin copies, already connected', title: 'Plugin copies', badge: 'Already connected' },
] as const

type ServerRow = { name: string; scope: string; state: string }

// A plugin's own server for a service that is already connected under the same name
// (plugin:productivity:slack beside the claude.ai Slack connector): nothing to fix.
function isPluginCopy(v: ServerRow, all: readonly ServerRow[]): boolean {
  if (v.state === 'connected' || !v.name.startsWith('plugin:')) {
    return false
  }
  const name = connectorName(v.name).toLowerCase()
  return all.some(o => o !== v && o.state === 'connected' && connectorName(o.name).toLowerCase() === name)
}

function groupOf(v: ServerRow, all: readonly ServerRow[]): string {
  return isPluginCopy(v, all) ? 'copy' : v.state
}

// How a connector is named and described in the popup.
function connectorName(name: string): string {
  const bare = name.replace(/^plugin:[^:]+:/, '').replace(/^claude\.ai /, '')
  return bare.length === 0 ? name : bare.charAt(0).toUpperCase() + bare.slice(1)
}

function connectorKind(scope: string, name: string): string {
  const plugin = /^plugin:([^:]+):/.exec(name)?.[1]
  if (plugin !== undefined) {
    return `MCP server · from the ${plugin} plugin`
  }
  switch (scope) {
    case 'claudeai':
      return 'Connector · claude.ai'
    case 'plugin':
      return 'Connector · from a plugin'
    case 'user':
    case 'project':
    case 'local':
      return `Local MCP server · ${scope}`
    case 'dynamic':
      return 'Session MCP server'
    case 'managed':
    case 'enterprise':
      return 'Managed MCP server'
    default:
      return `MCP server · ${scope}`
  }
}

// Real connector logos, fetched once from each company's own site and kept across sessions.
const logos = atom({ plugin: 'synthwave-night', key: 'logos' } as const, {}, { shape: 'logos-1' })
const LOGO_STORE = 'logos-v1'
const LOGO_RETRY_MS = 7 * 24 * 60 * 60 * 1000
const LOGO_MAX_BYTES = 64 * 1024
const LOGO_UA = { 'user-agent': 'Mozilla/5.0 (compatible; synthwave-night-logo-fetcher)' }
type StoredLogo = { png: string | null; checkedAt: number }

// Which site each connector's logo comes from: a domain, or g:<product> for Google's own icons.
// Checked in order, so the more specific names come first.
const LOGO_SITES: readonly (readonly [string, string])[] = [
  ['google drive', 'g:drive_2020q4'],
  ['google calendar', 'g:calendar_2020q4'],
  ['google docs', 'g:docs_2020q4'],
  ['google sheets', 'g:sheets_2020q4'],
  ['google slides', 'g:slides_2020q4'],
  ['gmail', 'g:gmail_2020q4'],
  ['claude', 'claude.ai'],
  ['slack', 'slack.com'],
  ['notion', 'www.notion.so'],
  ['linear', 'linear.app'],
  ['asana', 'asana.com'],
  ['figma', 'www.figma.com'],
  ['sentry', 'sentry.io'],
  ['github', 'github.com'],
  ['gitlab', 'gitlab.com'],
  ['atlassian', 'www.atlassian.com'],
  ['jira', 'www.atlassian.com'],
  ['confluence', 'www.atlassian.com'],
  ['clickup', 'clickup.com'],
  ['monday', 'monday.com'],
  ['hubspot', 'www.hubspot.com'],
  ['canva', 'www.canva.com'],
  ['intercom', 'www.intercom.com'],
  ['datadog', 'www.datadoghq.com'],
  ['pagerduty', 'www.pagerduty.com'],
  ['ahrefs', 'ahrefs.com'],
  ['amplitude', 'amplitude.com'],
  ['klaviyo', 'www.klaviyo.com'],
  ['similarweb', 'www.similarweb.com'],
  ['supermetrics', 'supermetrics.com'],
  ['paddle', 'www.paddle.com'],
  ['spotify', 'www.spotify.com'],
  ['granola', 'www.granola.ai'],
  ['apify', 'apify.com'],
  ['resend', 'resend.com'],
  ['posthog', 'posthog.com'],
  ['vidiq', 'vidiq.com'],
  ['higgsfield', 'higgsfield.ai'],
  ['wordpress', 'wordpress.com'],
  ['stripe', 'stripe.com'],
  ['vercel', 'vercel.com'],
  ['cloudflare', 'www.cloudflare.com'],
  ['zapier', 'zapier.com'],
  ['airtable', 'www.airtable.com'],
  ['dropbox', 'www.dropbox.com'],
  ['supabase', 'supabase.com'],
  ['netlify', 'www.netlify.com'],
  ['shopify', 'www.shopify.com'],
  ['zoom', 'zoom.us'],
  ['miro', 'miro.com'],
  ['webflow', 'webflow.com'],
  ['twilio', 'www.twilio.com'],
  ['salesforce', 'www.salesforce.com'],
]

function logoSite(display: string): string | undefined {
  const name = display.toLowerCase()
  return LOGO_SITES.find(([word]) => name.includes(word))?.[1]
}

// The icons a homepage declares, best first: apple-touch icons and large PNGs, never SVG or ICO.
function iconCandidates(html: string, base: string): string[] {
  const found: { url: string; score: number }[] = []
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0]
    const rel = (/rel\s*=\s*["']?([^"'>]+)/i.exec(tag)?.[1] ?? '').toLowerCase()
    const href = /href\s*=\s*["']([^"']+)/i.exec(tag)?.[1]
    if (href === undefined || !rel.includes('icon')) {
      continue
    }
    const size = Number(/sizes\s*=\s*["']?(\d+)/i.exec(tag)?.[1] ?? '16')
    const type = /type\s*=\s*["']([^"']+)/i.exec(tag)?.[1] ?? ''
    let score = (rel.includes('apple-touch') ? 300 : 0) + Math.min(size, 256)
    if (type.includes('svg') || /\.svg(\?|$)/i.test(href)) {
      score -= 1000
    }
    if (/\.ico(\?|$)/i.test(href)) {
      score -= 500
    }
    try {
      found.push({ url: new URL(href.replace(/&amp;/g, '&'), base).href, score })
    } catch {
      // A malformed href: skip it.
    }
  }
  found.push({ url: new URL('/apple-touch-icon.png', base).href, score: 1 })
  return found.sort((a, b) => b.score - a.score).map(c => c.url)
}

// Reads a URL as bytes and answers its base64 if it is a PNG of a sensible size.
async function fetchPng($: EngineInterface, url: string): Promise<string | null> {
  const pieces: Uint8Array[] = []
  let total = 0
  const stream = $.http.stream(url, { headers: LOGO_UA, timeoutMs: 10000 }, { as: 'bytes' })
  for await (const piece of stream) {
    if (piece.base64 === undefined) {
      return null
    }
    const bytes = Uint8Array.fromBase64(piece.base64)
    total += bytes.length
    if (total > LOGO_MAX_BYTES) {
      return null
    }
    pieces.push(bytes)
  }
  const response = await stream.result
  if (!response.ok) {
    return null
  }
  const all = new Uint8Array(total)
  let at = 0
  for (const bytes of pieces) {
    all.set(bytes, at)
    at += bytes.length
  }
  const isPng = all[0] === 0x89 && all[1] === 0x50 && all[2] === 0x4e && all[3] === 0x47
  return isPng ? all.toBase64() : null
}

async function findLogo($: EngineInterface, site: string): Promise<string | null> {
  if (site.startsWith('g:')) {
    return fetchPng($, `https://www.gstatic.com/images/branding/product/2x/${site.slice(2)}_48dp.png`)
  }
  const base = `https://${site}/`
  const page = await $.http.fetch(base, { headers: LOGO_UA, timeoutMs: 10000 })
  const urls = page.ok ? iconCandidates(page.text, base) : [new URL('/apple-touch-icon.png', base).href]
  for (const url of urls.slice(0, 4)) {
    const png = await fetchPng($, url).catch(() => null)
    if (png !== null) {
      return png
    }
  }
  return null
}

// Loads what earlier sessions found, so known logos show at once.
async function loadLogos($: EngineInterface): Promise<void> {
  const kept = (await $.store.get(LOGO_STORE)) as Record<string, StoredLogo> | undefined
  if (kept === undefined || kept === null || typeof kept !== 'object') {
    return
  }
  const known: Record<string, string | null> = {}
  for (const [site, entry] of Object.entries(kept)) {
    known[site] = entry.png
  }
  await update($, logos, current => ({ ...known, ...current }))
}

// Fetches the logos a popup needs and has not got, four at a time, and keeps each result.
async function fetchLogos($: EngineInterface, sites: string[]): Promise<void> {
  const kept = ((await $.store.get(LOGO_STORE)) as Record<string, StoredLogo> | undefined) ?? {}
  const time = await $.clock.now()
  const due = [...new Set(sites)].filter(site => {
    const entry = kept[site]
    return entry === undefined || (entry.png === null && time - entry.checkedAt > LOGO_RETRY_MS)
  })
  const work = async (site: string) => {
    const png = await findLogo($, site).catch(() => null)
    kept[site] = { png, checkedAt: time }
    await update($, logos, current => ({ ...current, [site]: png }))
  }
  for (let i = 0; i < due.length; i += 4) {
    await Promise.all(due.slice(i, i + 4).map(work))
  }
  if (due.length > 0) {
    await $.store.set(LOGO_STORE, kept)
  }
}

// Where an expired connector signs in again: claude.ai's Connectors settings for claude.ai
// connectors, and /mcp for local and plugin servers.
const CONNECTORS_SETTINGS = 'https://claude.ai/settings/connectors'
function isClaudeAiConnector(name: string, scope: string): boolean {
  return scope === 'claudeai' || name.startsWith('claude.ai ')
}

// Runs /mcp, whose dialog signs a server in; says where to go when /mcp can't run here.
async function openMcp($: EngineInterface, display: string): Promise<void> {
  try {
    await $.command.run({ command: 'mcp' })
    $.ui.toast(`Opening /mcp to reconnect ${display}…`)
  } catch {
    $.ui.toast(`Run /mcp in a Claude Code terminal to reconnect ${display}.`)
  }
}

// A neon monogram tile standing in for each connector's logo.
const TILE_COLORS = ['#ff3ea5', '#2de2e6', '#b967ff', '#ffb347', '#3cf2a0', '#7aa2ff', '#ff7ad1']
function tileColor(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  }
  return TILE_COLORS[hash % TILE_COLORS.length] ?? '#ff3ea5'
}
function tileLetter(display: string): string {
  const match = /[A-Za-z0-9]/.exec(display)
  return match === null ? '?' : match[0].toUpperCase()
}
function monogram(display: string, color: string): string {
  const letter = tileLetter(display)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32"><defs><linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#1f1338"/></linearGradient></defs><rect x="1" y="1" width="30" height="30" rx="8" fill="url(#m)" stroke="${color}" stroke-width="1.2"/><text x="16" y="21.5" text-anchor="middle" font-family="monospace" font-weight="700" font-size="15" fill="#f7eeff">${letter}</text></svg>`
}

function oneLine(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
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

    // The session timer: start it once, and tick every 10 seconds so the band and durations redraw.
    const time = await $.clock.now()
    await update($, startedAt, value => value ?? time)
    await update($, now, () => time)
    $.clock.every(10000, async () => {
      const t = await $.clock.now()
      await update($, now, () => t)
    })

    await $.command.register({
      name: 'synthwave-stats',
      description: 'Open the Synthwave session pane: environment, context, usage, connectors and activity',
    })

    refreshSnapshot($).catch(error => $.ui.log(`snapshot: ${String(error)}`))
    loadLogos($).catch(() => undefined)

    return next(e)
  })

  // Keep the context and usage figures live between full refreshes.
  on('session.measure', ($, e, next) => {
    update($, snapshot, snap => {
      if (snap === null) {
        return snap
      }
      const tokens = e.context.tokens ?? snap.tokens
      return {
        ...snap,
        tokens,
        window: e.context.window,
        percent: tokens === null ? null : Math.round((tokens / Math.max(1, e.context.window)) * 100),
        costUsd: e.cost?.usd ?? snap.costUsd,
        rateLimits: e.rateLimits.map(r => ({ kind: r.kind, percentUsed: r.percentUsed, resetsAt: r.resetsAt ?? null })),
      }
    }).catch(() => undefined)
    return next(e)
  })

  on('command.run', { command: 'synthwave-stats' }, async $ => {
    await refreshSnapshot($).catch(error => $.ui.log(`snapshot: ${String(error)}`))
    await refreshAgents($).catch(() => undefined)
    const opened = await $.ui.open({ id: PANE, title: PANE_TITLE })
    return { text: opened.isPlaced ? 'Synthwave session pane opened.' : 'Synthwave session pane is ready, but no surface here can show a pane.' }
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      await update($, isWorking, () => true)
      const t = await $.clock.now()
      await update($, turnStartedAt, () => t)
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      await update($, isWorking, () => false)
      const t = await $.clock.now()
      await update($, now, () => t)
      const began = await read($, turnStartedAt)
      if (began !== null) {
        const seconds = Math.max(0, Math.round((t - began) / 1000))
        await update($, stats, s => ({ ...s, turns: [...s.turns, seconds].slice(-30) }))
        await update($, turnStartedAt, () => null)
      }
      await refreshSnapshot($).catch(error => $.ui.log(`snapshot: ${String(error)}`))
    }
    return next(e)
  })

  on('tool.call', ($, e, next) => {
    // Count without holding up the call; a failed write is ignored.
    update($, tools, n => n + 1).catch(() => undefined)
    const label = tagFor(e.tool)?.label ?? 'OTHER'
    const path = label === 'EDIT' && 'file_path' in e && typeof e.file_path === 'string' ? e.file_path : undefined
    update($, stats, s => recordCall(s, label, path)).catch(() => undefined)
    return next(e)
  })

  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const ran = await next(e)
    trackShell($, e.command, e.description, ran).catch(error => $.ui.log(`background: ${String(error)}`))
    return ran
  })

  on('tool.call', { tool: 'PowerShell' }, async ($, e, next) => {
    const ran = await next(e)
    trackShell($, e.command, e.description, ran).catch(error => $.ui.log(`background: ${String(error)}`))
    return ran
  })

  // A stopped task leaves the list.
  on('tool.call', { tool: 'TaskStop' }, async ($, e, next) => {
    const ran = await next(e)
    const id = e.task_id ?? e.shell_id
    if (id !== undefined && ran.isError !== true) {
      update($, background, list => list.filter(t => t.id !== id)).catch(() => undefined)
      update($, agents, list => list.filter(t => t.id !== id)).catch(() => undefined)
    }
    return ran
  })

  // When Claude stops, the engine lists every task still in flight: take that as the truth.
  on('classic.Stop', async ($, e, next) => {
    const tasks = e.background_tasks
    if (tasks !== undefined) {
      const time = await $.clock.now()
      update($, background, list =>
        tasks
          .filter(t => t.type !== 'subagent')
          .map(t => ({
            id: t.id,
            type: t.type,
            status: t.status,
            description: t.description,
            command: t.command ?? null,
            since: list.find(old => old.id === t.id)?.since ?? time,
          })),
      ).catch(() => undefined)
    }
    refreshAgents($).catch(() => undefined)
    return next(e)
  })

  on('classic.SubagentStart', ($, e, next) => {
    refreshAgents($).catch(() => undefined)
    return next(e)
  })

  on('classic.SubagentStop', ($, e, next) => {
    refreshAgents($).catch(() => undefined)
    return next(e)
  })

  // The stats pane: tool calls by type, files edited, and turn times.
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Link } = $.ui.resolve(e)
    const s = await read($, stats)
    const snap = await read($, snapshot)
    const bgTasks = await read($, background)
    const bgAgents = await read($, agents)
    const tick = await read($, now)
    const taskOpen = await read($, openTask)
    const groupOpen = await read($, openConnectors)
    const logoMap = await read($, logos)
    const freshen = async () => {
      const t = await $.clock.now()
      await update($, now, () => t)
    }
    const servers = (await $.state.get({ plugin: 'engine', key: 'servers' })).value ?? []

    const heading = (label: string) => (
      <Text color="#2de2e6" bold>
        {label}
      </Text>
    )
    const line = (label: string, value: string, color?: string) => (
      <Text wrap="truncate-middle">
        <Text dimColor>{label.padEnd(10)}</Text>
        <Text color={color}>{value}</Text>
      </Text>
    )

    let contextView
    if (snap === null) {
      contextView = <Text dimColor>Measuring context…</Text>
    } else {
      const used = snap.tokens ?? 0
      let bar
      if (e.surface === 'desktop' || e.surface === 'mobile') {
        const { Svg } = $.ui.resolve(e)
        bar = <Svg source={contextBar(snap.rows, snap.window)} alt={`Context ${snap.percent ?? 0}% used`} />
      } else {
        const cells = 24
        const filled = Math.round(((snap.percent ?? 0) / 100) * cells)
        bar = (
          <Text>
            <Text color="#ff3ea5">{'█'.repeat(filled)}</Text>
            <Text dimColor>{'░'.repeat(Math.max(0, cells - filled))}</Text>
          </Text>
        )
      }
      const live = snap.rows.filter(r => !r.isDeferred)
      const deferred = snap.rows.filter(r => r.isDeferred)
      contextView = (
        <Box flexDirection="column">
          <Text>
            <Text color="#f7eeff" bold>
              {snap.percent ?? 0}% used
            </Text>
            <Text dimColor>
              {'  '}
              {formatTokens(used)} / {formatTokens(snap.window)}
            </Text>
          </Text>
          {bar}
          {snap.autoCompactAt !== null && <Text dimColor>Auto-compact at {formatTokens(snap.autoCompactAt)}</Text>}
          {live.map(r => (
            <Text wrap="truncate-end">
              <Text color={rowColor(r.id)}>■ </Text>
              {r.name.padEnd(20)}
              <Text dimColor>
                {formatTokens(r.tokens).padStart(7)} {percentOf(r.tokens, snap.window).padStart(6)}
              </Text>
            </Text>
          ))}
          {deferred.map(r => (
            <Text dimColor wrap="truncate-end">
              ■ {r.name.padEnd(20)}
              {formatTokens(r.tokens).padStart(7)}      —
            </Text>
          ))}
        </Box>
      )
    }

    // The connector popup: a floating card over the pane, listing one group.
    const openGroup = CONNECTOR_GROUPS.find(g => g.state === groupOpen)
    const groupMembers = openGroup === undefined ? [] : [...servers].filter(v => groupOf(v, servers) === openGroup.state).sort((x, y) => connectorName(x.name).localeCompare(connectorName(y.name)))
    let popup = null
    if (openGroup !== undefined && groupMembers.length > 0) {
      const isGraphicPopup = e.surface === 'desktop' || e.surface === 'mobile'
      const rows = groupMembers.map(v => {
        const display = connectorName(v.name)
        const color = tileColor(v.name)
        const site = logoSite(display)
        const png = site === undefined ? null : (logoMap[site] ?? null)
        let logo
        if (png !== null) {
          const { Image } = $.ui.resolve(e)
          logo = <Image source={{ png }} columns={4} rows={2} alt={`${display} logo`} />
        } else if (e.surface === 'desktop' || e.surface === 'mobile') {
          const { Svg } = $.ui.resolve(e)
          logo = <Svg source={monogram(display, color)} alt={`${display} logo`} width={32} height={32} />
        } else {
          logo = (
            <Text backgroundColor={color} color="#120a24" bold>
              {' '}
              {tileLetter(display)}{' '}
            </Text>
          )
        }
        return (
          <Box flexDirection="row" alignItems="center" gap={isGraphicPopup ? 2 : 1} paddingY={isGraphicPopup ? 1 : 0} borderStyle="single" borderColor="#2a1d40">
            {logo}
            <Box flexDirection="column" flexGrow={1}>
              <Text color="#f7eeff" bold wrap="truncate-end">
                {display}
              </Text>
              <Text dimColor wrap="truncate-end">
                {connectorKind(v.scope, v.name)}
              </Text>
            </Box>
            {openGroup.state !== 'needs-auth' ? (
              <Text color={openGroup.color} backgroundColor={`${openGroup.color}22`} bold size="caption">
                {' '}
                {openGroup.badge}{' '}
              </Text>
            ) : isClaudeAiConnector(v.name, v.scope) ? (
              <Link href={CONNECTORS_SETTINGS}>
                <Text color="#120a24" backgroundColor="#ff3ea5" bold>
                  {' '}
                  Reconnect ↗{' '}
                </Text>
              </Link>
            ) : e.surface === 'terminal' ? (
              <Button key={`reconnect-${v.name}`} variant="primary" label="Reconnect" onPress={() => openMcp($, display)} />
            ) : (
              <Text color="#ffb347" backgroundColor="#ffb34722" bold size="caption">
                {' '}
                Sign in from a terminal{' '}
              </Text>
            )}
          </Box>
        )
      })
      popup = (
        <Box position="absolute" top={1} left={0} right={0} flexDirection="column" backgroundColor="#120a24" borderStyle="round" borderColor={openGroup.color} padding={1}>
          <Box flexDirection="row" alignItems="center">
            <Box flexGrow={1}>
              <Text color="#ff3ea5" bold>
                ▶ CONNECTORS
              </Text>
              <Text color={openGroup.color} bold>
                {' · '}
                {openGroup.title.toUpperCase()} · {groupMembers.length}
              </Text>
            </Box>
            <Button key="connectors-close" role="dismiss" label="Close" onPress={() => update($, openConnectors, () => null)} />
          </Box>
          {rows}
          {openGroup.state === 'needs-auth' && (
            <Text dimColor>
              {e.surface === 'terminal'
                ? "Reconnect ↗ opens claude.ai's Connectors settings; Reconnect opens /mcp to sign in. The list updates once each one signs in."
                : "Reconnect ↗ opens claude.ai's Connectors settings. The others sign in from a terminal: run claude there and type /mcp. The list updates once each one signs in."}
            </Text>
          )}
          {openGroup.state === 'failed' && <Text dimColor>See why with /mcp in a terminal.</Text>}
          {openGroup.state === 'copy' && (
            <Text dimColor>Plugins bring their own server for these services, never signed in. The connector of the same name is connected, so these need nothing.</Text>
          )}
        </Box>
      )
    }

    const sessionView = (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="column">
          {heading(`BACKGROUND · ${bgTasks.length + bgAgents.length}`)}
          {bgTasks.length + bgAgents.length === 0 ? (
            <Text dimColor>Nothing running in the background.</Text>
          ) : (
            [...bgTasks, ...bgAgents].map(t => {
              const look = bgLook(t.type)
              const label = t.description !== '' ? t.description : (t.command ?? t.id)
              const isOpen = taskOpen === t.id
              const running = t.since === null || tick === 0 ? null : Math.max(0, tick - t.since)
              return (
                <Box flexDirection="column">
                  <Button
                    key={`task-${t.id}`}
                    plain
                    label={`${isOpen ? 'Close' : 'Open'} ${t.type} ${label}`}
                    onPress={async () => {
                      await freshen()
                      await update($, openTask, current => (current === t.id ? null : t.id))
                    }}
                  >
                    <Text color={look.color} bold>
                      {isOpen ? '▾' : '▸'} {look.icon} {t.type.toUpperCase()}
                    </Text>{' '}
                    {oneLine(label, 56)}
                    <Text dimColor>
                      {' · '}
                      {t.status}
                      {running === null ? '' : ` · ${formatElapsed(running)}`}
                    </Text>
                  </Button>
                  {isOpen && (
                    <Box flexDirection="column" paddingLeft={2}>
                      {line('Running', running === null ? 'unknown' : formatDuration(running), '#f7eeff')}
                      {line('Status', t.status, look.color)}
                      {t.description !== '' && (
                        <Text>
                          <Text dimColor>{'Task'.padEnd(10)}</Text>
                          {t.description}
                        </Text>
                      )}
                      {t.command !== null && (
                        <Box flexDirection="column">
                          <Text dimColor>Command</Text>
                          <Text color="#2de2e6" mono wrap="wrap">
                            {t.command}
                          </Text>
                        </Box>
                      )}
                      {line('ID', t.id)}
                    </Box>
                  )}
                </Box>
              )
            })
          )}
        </Box>

        <Box flexDirection="column">
          {heading('CONTEXT')}
          {contextView}
        </Box>

        {snap !== null && (snap.costUsd !== null || snap.rateLimits.length > 0) && (
          <Box flexDirection="column">
            {heading('USAGE')}
            {snap.costUsd !== null && line('Cost', `$${snap.costUsd.toFixed(2)}`, '#3cf2a0')}
            {snap.rateLimits.map(r =>
              line(rateLabel(r.kind), `${Math.round(r.percentUsed)}% used`, r.percentUsed >= 80 ? '#ff4d6d' : '#f7eeff'),
            )}
          </Box>
        )}

        <Box flexDirection="column">
          {heading(`CONNECTORS · ${servers.length}`)}
          {servers.length === 0 ? (
            <Text dimColor>No connectors.</Text>
          ) : (
            <Box flexDirection="column">
              {CONNECTOR_GROUPS.map(g => {
                const members = servers.filter(v => groupOf(v, servers) === g.state)
                if (members.length === 0) {
                  return null
                }
                const isOpen = groupOpen === g.state
                return (
                  <Box flexDirection="column">
                    <Button
                      key={`connectors-${g.state}`}
                      plain
                      label={`${isOpen ? 'Close' : 'Open'} ${members.length} ${g.word}`}
                      onPress={async () => {
                        await update($, openConnectors, current => (current === g.state ? null : g.state))
                        const sites = members.map(v => logoSite(connectorName(v.name))).filter((site): site is string => site !== undefined)
                        fetchLogos($, sites).catch(error => $.ui.log(`logos: ${String(error)}`))
                      }}
                    >
                      <Text color={g.color}>
                        {isOpen ? '▾' : '▸'} {g.icon} {members.length} {g.word}
                      </Text>
                    </Button>
                  </Box>
                )
              })}
            </Box>
          )}
        </Box>

        {snap !== null && (
          <Box flexDirection="column">
            {heading('MEMORY & TOOLS')}
            {line('Memory', `${snap.memoryFiles} ${snap.memoryFiles === 1 ? 'file' : 'files'}`)}
            {line('Skills', String(snap.skills))}
            {line('MCP tools', String(snap.mcpTools))}
            {line('Agents', String(snap.agents))}
          </Box>
        )}

        <Button
          key="refresh"
          label="Refresh"
          onPress={() => {
            refreshSnapshot($).catch(error => $.ui.log(`snapshot: ${String(error)}`))
            refreshAgents($).catch(() => undefined)
          }}
        />
      </Box>
    )
    const total = Object.values(s.byTag).reduce((a, b) => a + b, 0)
    const finished = s.turns.length
    const average = finished === 0 ? 0 : Math.round(s.turns.reduce((a, b) => a + b, 0) / finished)
    const longest = finished === 0 ? 0 : Math.max(...s.turns)
    const isGraphic = e.surface === 'desktop' || e.surface === 'mobile'

    let tagView
    let turnView
    if (e.surface === 'desktop' || e.surface === 'mobile') {
      const { Svg } = $.ui.resolve(e)
      tagView = <Svg source={tagChart(s.byTag)} alt={`Tool calls by type: ${TAG_ORDER.map(t => `${t.label} ${s.byTag[t.label] ?? 0}`).join(', ')}`} />
      turnView = <Svg source={turnChart(s.turns)} alt={`Turn times in seconds: ${s.turns.join(', ')}`} />
    } else {
      const max = Math.max(1, ...Object.values(s.byTag))
      tagView = (
        <Box flexDirection="column">
          {TAG_ORDER.filter(t => (s.byTag[t.label] ?? 0) > 0).map(t => (
            <Text>
              <Text color={t.color} bold>{t.label.padEnd(6)}</Text>
              <Text color={t.color}>{textBar(s.byTag[t.label] ?? 0, max, 16)}</Text> {s.byTag[t.label] ?? 0}
            </Text>
          ))}
        </Box>
      )
      const ticks = '▁▂▃▄▅▆▇█'
      const tmax = Math.max(1, ...s.turns)
      turnView = <Text color="#2de2e6">{s.turns.map(x => ticks[Math.min(7, Math.floor((x / tmax) * 7))]).join('')}</Text>
    }

    return (
      <Box flexDirection="column" gap={1} padding={isGraphic ? 1 : 0}>
        <Text color="#ff3ea5" bold>
          ▶ SESSION
        </Text>

        {sessionView}

        <Text color="#ff3ea5" bold>
          ▶ ACTIVITY
        </Text>

        <Box flexDirection="column">
          <Text color="#2de2e6" bold>
            TOOL CALLS · {total}
          </Text>
          {total === 0 ? <Text dimColor>No tool calls yet.</Text> : tagView}
        </Box>

        <Box flexDirection="column">
          <Text color="#2de2e6" bold>
            FILES EDITED · {s.files.length}
          </Text>
          {s.files.length === 0 ? (
            <Text dimColor>No files edited yet.</Text>
          ) : (
            s.files.slice(0, 12).map(f => (
              <Text wrap="truncate-middle">
                <Text color="#ff3ea5">◆ </Text>
                {baseName(f.path)}
                <Text dimColor> ×{f.edits}</Text>
              </Text>
            ))
          )}
          {s.files.length > 12 && <Text dimColor>and {s.files.length - 12} more</Text>}
        </Box>

        <Box flexDirection="column">
          <Text color="#2de2e6" bold>
            TURN TIMES · {finished}
          </Text>
          {finished === 0 ? (
            <Text dimColor>No finished turns yet.</Text>
          ) : (
            <Box flexDirection="column">
              {turnView}
              <Text dimColor>
                avg {formatSeconds(average)} · longest {formatSeconds(longest)} · last {formatSeconds(s.turns[finished - 1] ?? 0)}
              </Text>
            </Box>
          )}
        </Box>
        {popup}
      </Box>
    )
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
