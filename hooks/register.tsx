import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeSetArgs, ToolCallResult, ClientProps, ElementConstructor, RenderNode } from 'claude-code'

import type { BackgroundTask, ContextRow, GitDiff, GitFile, GitInfo, SessionSnapshot, SessionStats, Tag } from '../types'

import { makeColors } from './make-colors.js'

// The palettes: each sets the app's colors, the backdrop and the neon accents.
type Hex = `#${string}`
type Palette = {
  id: string
  label: string
  accent: Hex
  second: Hex
  third: Hex
  surfaces: readonly [Hex, Hex, Hex, Hex]
  text: readonly [Hex, Hex, Hex]
  sky: readonly [Hex, Hex, Hex, Hex]
  sun: readonly [Hex, Hex, Hex]
  floor: readonly [Hex, Hex]
  grid: Hex
  horizon: Hex
  peaks: readonly [Hex, Hex]
  mountain: Hex
}

const PALETTES: readonly Palette[] = [
  {
    id: 'night',
    label: 'Synthwave night',
    accent: '#ff3ea5',
    second: '#2de2e6',
    third: '#b967ff',
    surfaces: ['#120a24', '#190f2f', '#1f1338', '#251741'],
    text: ['#f7eeff', '#d8c6f2', '#ad98cc'],
    sky: ['#07021a', '#1d0a3e', '#4a1260', '#7a1a6e'],
    sun: ['#ffe36e', '#ff8a5c', '#ff2e93'],
    floor: ['#2a0838', '#08020f'],
    grid: '#ff3ea5',
    horizon: '#ff7ad1',
    peaks: ['#b967ff', '#2de2e6'],
    mountain: '#14062a',
  },
  {
    id: 'miami',
    label: 'Miami',
    accent: '#ff6ec7',
    second: '#00e5ff',
    third: '#ffa36c',
    surfaces: ['#0d1530', '#132042', '#18294f', '#1e325c'],
    text: ['#f2fbff', '#c9e4f2', '#8fb1c7'],
    sky: ['#0a1640', '#1c2f6e', '#c2508f', '#ff9a6b'],
    sun: ['#fff3a0', '#ffb36b', '#ff6ec7'],
    floor: ['#1a1050', '#060a1e'],
    grid: '#00e5ff',
    horizon: '#ff9ed8',
    peaks: ['#ff6ec7', '#00e5ff'],
    mountain: '#101a44',
  },
  {
    id: 'outrun',
    label: 'Outrun red',
    accent: '#ff2a4d',
    second: '#ff8c1a',
    third: '#ffd23f',
    surfaces: ['#140608', '#1d0a0d', '#261012', '#301417'],
    text: ['#fff0ec', '#f0c9c0', '#b98f88'],
    sky: ['#050102', '#1a0408', '#4a0a12', '#8a1a10'],
    sun: ['#ffe066', '#ff8c1a', '#ff2a4d'],
    floor: ['#2a0608', '#080102'],
    grid: '#ff2a4d',
    horizon: '#ff8c1a',
    peaks: ['#ff8c1a', '#ff2a4d'],
    mountain: '#1a0406',
  },
  {
    id: 'cyber',
    label: 'Cyber teal',
    accent: '#00ffd5',
    second: '#39ff88',
    third: '#4da6ff',
    surfaces: ['#04121a', '#071a24', '#0a222e', '#0e2b39'],
    text: ['#e8fffb', '#b5e8df', '#7fb0a8'],
    sky: ['#01060c', '#03142a', '#063a4a', '#0a5a5e'],
    sun: ['#eafffb', '#6dffe0', '#00b3a4'],
    floor: ['#062a30', '#010608'],
    grid: '#00ffd5',
    horizon: '#39ff88',
    peaks: ['#4da6ff', '#39ff88'],
    mountain: '#031a22',
  },
]
const NIGHT = PALETTES[0] as Palette

function paletteFor(id: string): Palette {
  return PALETTES.find(p => p.id === id) ?? NIGHT
}

function colorsFor(p: Palette) {
  return makeColors({
    label: p.label,
    only: 'dark',
    roles: { accent: p.accent, danger: '#ff4d6d', success: '#3cf2a0', warning: '#ffb347', pro: p.third },
    dark: {
      gray: {
        anchors: {
          'surface-0': p.surfaces[0],
          'surface-1': p.surfaces[1],
          'surface-2': p.surfaces[2],
          'surface-3': p.surfaces[3],
          'text-primary': p.text[0],
          'text-secondary': p.text[1],
          'text-muted': p.text[2],
        },
      },
    },
  })
}

// The scene: stars, a striped sun behind mountains, a neon grid floor and a car
// on it. While Claude works the car cruises: the grid rolls slowly toward the viewer,
// the car sways and its taillights blaze. Idle, the car is parked and the grid still.
const HORIZON = 600

// What the scene shows beyond the palette and whether Claude works.
type SceneExtras = {
  /** Tool calls in the last minute, for the speedometer. */
  /** How much of the seven-day plan window is used, in percent, or null off a subscription. */
  weekly: number | null
  /** How many skyline windows are lit: one for each file edited this session. */
  lit: number
  /** The file name the billboard shows, or null before the first edit. */
  editing: string | null
  /** The shell command the billboard scrolls, or null when none is running. */
  command: string | null
  /** The ads the billboard rotates while idle, each a small label and a headline; empty while busy. */
  ads: Ad[]
  /** What is left of the five-hour window, 0 to 1, or null off a subscription. */
  fuel: number | null
  /** Seconds since the last MCP tool call, or null when none was recent enough to show. */
  mcpAgo: number | null
  /** True while a web search or fetch runs: the satellite crosses the sky. */
  isOnline: boolean
  /** Seconds since a turn ended with its tests passing, while the aurora still shows; else null. */
  auroraAgo: number | null
  /** The local hour as a fraction, 0 to 24, and the moon's age as a fraction of its cycle. */
  hour: number
  moonAge: number
  /** The seasonal sky to draw, or null for none. */
  season: Season | null
  /** How far the sun has sunk toward the horizon, 0 to 1: how full the context window is. */
  sink: number
  /** Seconds on the clock: every animation starts at the phase this time puts it at, so a
   * redrawn scene carries on where the last one was instead of jumping back to the start. */
  t: number
}

type Season = 'snow' | 'fireworks' | 'spooky' | 'hearts' | 'petals'
const SEASONS: Season[] = ['snow', 'fireworks', 'spooky', 'hearts', 'petals']

// The sky the calendar calls for on a local date, or null on an ordinary day.
function seasonOn(date: Date): Season | null {
  const m = date.getMonth() + 1
  const d = date.getDate()
  if ((m === 12 && d === 31) || (m === 1 && d === 1) || (m === 7 && d === 4)) {
    return 'fireworks'
  }
  if (m === 12) {
    return 'snow'
  }
  if (m === 10 && d >= 24) {
    return 'spooky'
  }
  if (m === 2 && d >= 10 && d <= 14) {
    return 'hearts'
  }
  if ((m === 3 && d >= 20) || m === 4) {
    return 'petals'
  }
  return null
}

// A negative animation delay that puts a loop of `period` seconds where the clock says.
function phase(t: number, period: number, offset = 0): string {
  return `-${(((t + offset) % period) + period) % period}s`
}

function seeded(start: number): () => number {
  let seed = start
  return () => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }
}

// The speedometer: a neon half-dial left of the car, its needle at tool calls per minute.
// The big dial on the dashboard: how much of the seven-day plan window is used, 0 to 100%.
// Off a subscription there is no weekly window, and the dial is not drawn.
function weeklyGauge(p: Palette, used: number | null, isBusy: boolean): string {
  if (used === null) {
    return ''
  }
  const speed = Math.max(0, Math.min(100, used))
  const SPEED_MAX = 100
  const cx = 330
  const cy = 812
  const r = 78
  const at = (v: number, radius: number): [number, number] => {
    const a = Math.PI + (Math.PI * Math.min(v, SPEED_MAX)) / SPEED_MAX
    return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)]
  }
  const color = speed >= 80 ? '#ff4d6d' : speed >= 50 ? p.accent : p.second
  const ticks: string[] = []
  for (let v = 0; v <= SPEED_MAX; v += 10) {
    const isMajor = v % 25 === 0 || v % 50 === 0
    const [x1, y1] = at(v, r - 4)
    const [x2, y2] = at(v, r - (v % 50 === 0 ? 16 : 10))
    ticks.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${v >= 80 ? '#ff4d6d' : p.text[1]}" stroke-width="${v % 50 === 0 ? 2.5 : 1.5}"/>`)
    if (isMajor && v % 50 === 0) {
      const [tx, ty] = at(v, r - 30)
      ticks.push(`<text x="${tx.toFixed(1)}" y="${(ty + 4).toFixed(1)}" text-anchor="middle" font-family="monospace" font-size="12" fill="${p.text[2]}">${v}</text>`)
    }
  }
  const [ex, ey] = at(speed, r)
  const [nx, ny] = at(speed, r - 12)
  const valueArc = speed <= 0 ? '' : `<path d="M${cx - r} ${cy} A${r} ${r} 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round"/>`
  return `<g opacity="${isBusy ? 1 : 0.9}">
<path d="M${cx - r - 14} ${cy + 26} L${cx - r - 14} ${cy} A${r + 14} ${r + 14} 0 0 1 ${cx + r + 14} ${cy} L${cx + r + 14} ${cy + 26} Z" fill="#07040e" opacity="0.82" stroke="${p.third}" stroke-width="1.5"/>
<path d="M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="${p.surfaces[3]}" stroke-width="7" stroke-linecap="round"/>
${valueArc}
${ticks.join('')}
<line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/>
<circle cx="${cx}" cy="${cy}" r="7" fill="${color}"/>
<text x="${cx}" y="${cy + 21}" text-anchor="middle" font-family="monospace" font-weight="700" font-size="17" fill="${color}">${Math.round(speed)}%<tspan font-size="10" font-weight="400" fill="${p.text[2]}"> WEEKLY</tspan></text>
</g>`
}

// The fuel gauge: a small dial above the speedometer. The needle runs from F to E as the
// five-hour plan window fills, and at 15% or less the low-fuel light blinks.
function fuelGauge(p: Palette, fuel: number | null, t: number): string {
  if (fuel === null) {
    return ''
  }
  const cx = 330
  const cy = 688
  const r = 40
  const at = (f: number, radius: number): [number, number] => {
    const a = Math.PI + Math.PI * Math.min(1, Math.max(0, f))
    return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)]
  }
  const isLow = fuel <= 0.15
  const color = isLow ? '#ff4d6d' : fuel <= 0.35 ? '#ffb347' : p.second
  const ticks: string[] = []
  for (let i = 0; i <= 4; i++) {
    const [x1, y1] = at(i / 4, r - 3)
    const [x2, y2] = at(i / 4, r - (i % 2 === 0 ? 11 : 7))
    ticks.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${i === 0 ? '#ff4d6d' : p.text[1]}" stroke-width="${i % 2 === 0 ? 2 : 1.2}"/>`)
  }
  const [nx, ny] = at(fuel, r - 8)
  const pump = `<g transform="translate(${cx - 6} ${cy + 6})" fill="${isLow ? '#ffb347' : p.text[2]}"${isLow ? ` class="lowfuel" style="animation-delay: ${phase(t, 1.2)}"` : ''}><rect x="0" y="0" width="8" height="11" rx="1"/><rect x="1.5" y="1.5" width="5" height="3" fill="#07040e"/><path d="M8 3 L11 5 L11 10 L12.5 10" stroke="${isLow ? '#ffb347' : p.text[2]}" stroke-width="1.2" fill="none"/></g>`
  return `<style>.lowfuel { animation: lowfuel 1.2s steps(1) infinite; } @keyframes lowfuel { 50% { opacity: 0.15; } }</style>
<g>
<path d="M${cx - r - 10} ${cy + 22} L${cx - r - 10} ${cy} A${r + 10} ${r + 10} 0 0 1 ${cx + r + 10} ${cy} L${cx + r + 10} ${cy + 22} Z" fill="#07040e" opacity="0.82" stroke="${p.third}" stroke-width="1.5"/>
<path d="M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="${p.surfaces[3]}" stroke-width="4" stroke-linecap="round"/>
${ticks.join('')}
<text x="${cx - r + 1}" y="${cy + 15}" text-anchor="middle" font-family="monospace" font-weight="700" font-size="10" fill="#ff4d6d">E</text>
<text x="${cx + r - 1}" y="${cy + 15}" text-anchor="middle" font-family="monospace" font-weight="700" font-size="10" fill="${p.text[1]}">F</text>
<line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>
<circle cx="${cx}" cy="${cy}" r="4" fill="${color}"/>
${pump}
</g>`
}

// The moon's age as a fraction of its cycle, 0 new and 0.5 full, from a known new moon.
function moonAgeAt(ms: number): number {
  const synodic = 29.530588853 * 86400000
  const knownNew = Date.UTC(2000, 0, 6, 18, 14)
  return ((((ms - knownNew) / synodic) % 1) + 1) % 1
}

// The moon, at night (6pm to 6am local time): it rises from behind the skyline on the left in
// the evening, is highest at midnight and sets by morning, lit as its real phase.
function moonSvg(p: Palette, hour: number, age: number): string {
  const sinceDusk = (hour - 18 + 24) % 24
  if (sinceDusk >= 12) {
    return ''
  }
  const progress = sinceDusk / 12
  const r = 22
  const cx = Math.round(190 + progress * 210)
  const cy = Math.round(HORIZON - 40 - Math.sin(Math.PI * progress) * 360)
  const lit = (1 - Math.cos(2 * Math.PI * age)) / 2
  const disc = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#2a1d40" stroke="${p.text[2]}" stroke-opacity="0.35" stroke-width="1"/>`
  if (lit < 0.02) {
    return `<g>${disc}</g>`
  }
  const isWaxing = age < 0.5
  const rx = (r * Math.abs(Math.cos(2 * Math.PI * age))).toFixed(2)
  const isGibbous = lit > 0.5
  const limb = `A${r} ${r} 0 0 ${isWaxing ? 1 : 0} ${cx} ${cy + r}`
  const terminator = `A${rx} ${r} 0 0 ${isWaxing === isGibbous ? 1 : 0} ${cx} ${cy - r}`
  const light = lit > 0.98 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#f4efff"/>` : `<path d="M${cx} ${cy - r} ${limb} ${terminator} Z" fill="#f4efff"/>`
  return `<g>
<circle cx="${cx}" cy="${cy}" r="${r + 16}" fill="#f4efff" opacity="${(0.05 + lit * 0.1).toFixed(2)}"/>
${disc}
${light}
</g>`
}

// The radio tower: a mast on a rooftop at the left of the skyline. Its red light blinks all
// the time, and rings pulse out from it for a moment each time Claude calls an MCP tool.
const TOWER_PULSE = 2.4
// The satellite: while Claude searches or fetches the web, a small satellite with solar
// panels crosses the upper sky from left to right, its light blinking, in a loop timed from
// the clock so a redraw carries it on from where it was.
const SATELLITE_SECONDS = 16
function satellite(p: Palette, t: number): string {
  return `<style>.sat { animation: orbit ${SATELLITE_SECONDS}s linear infinite; will-change: transform; } @keyframes orbit { from { transform: translate(-60px, 0px); } 50% { transform: translate(800px, -55px); } to { transform: translate(1660px, 0px); } } .satlight { animation: satblink 1s steps(1) infinite; } @keyframes satblink { 50% { opacity: 0.1; } }</style>
<g transform="translate(0 190)"><g class="sat" style="animation-delay: ${phase(t, SATELLITE_SECONDS)}">
<g transform="scale(1.6)">
<line x1="-46" y1="0" x2="-14" y2="0" stroke="${p.second}" stroke-opacity="0.35" stroke-width="1.5" stroke-dasharray="3 4"/>
<rect x="-11" y="-4" width="7" height="8" fill="${p.third}" stroke="${p.second}" stroke-width="0.8"/>
<rect x="4" y="-4" width="7" height="8" fill="${p.third}" stroke="${p.second}" stroke-width="0.8"/>
<line x1="-4" y1="0" x2="4" y2="0" stroke="${p.text[1]}" stroke-width="1.2"/>
<rect x="-3" y="-3" width="6" height="6" rx="1" fill="#e8e0ff"/>
<circle class="satlight" cx="0" cy="-5.5" r="1.8" fill="${p.second}" style="animation-delay: ${phase(t, 1)}"/>
<circle cx="0" cy="0" r="10" fill="${p.second}" opacity="0.12"/>
</g></g></g>`
}

// Guest stars: now and then a UFO, a comet or a flock of neon birds crosses the sky. Each
// guest has a long loop of its own (13, 17 and 19 minutes) and is in view for only a few
// seconds of it; the rest of the loop it waits off screen. The loops are timed from the clock,
// so the visits keep their schedule across redraws, and with periods that share no factor
// they rarely meet.
type Guest = { id: string; period: number; seconds: number; offset: number; from: [number, number]; via: [number, number]; to: [number, number]; y: number; body: (p: Palette, t: number) => string }

const GUESTS: Guest[] = [
  {
    id: 'ufo',
    period: 13 * 60,
    seconds: 14,
    offset: 0,
    from: [-90, 0],
    via: [800, 40],
    to: [1690, -20],
    y: 240,
    body: (p, t) => `<g class="wobble" style="animation-delay: ${phase(t, 1.4)}">
<path d="M-14 -4 Q0 -22 14 -4 Z" fill="#9fffe6" fill-opacity="0.55" stroke="${p.second}" stroke-width="1"/>
<ellipse cx="0" cy="0" rx="30" ry="8" fill="#1d1236" stroke="${p.accent}" stroke-width="2"/>
<circle cx="-16" cy="1" r="2" fill="${p.second}"/><circle cx="0" cy="3" r="2" fill="#ffe66d"/><circle cx="16" cy="1" r="2" fill="${p.accent}"/>
<path d="M-10 8 L-24 54 L24 54 L10 8 Z" fill="${p.second}" opacity="0.12"/>
</g>`,
  },
  {
    id: 'comet',
    period: 17 * 60,
    seconds: 4,
    offset: 4 * 60,
    from: [1450, 60],
    via: [900, 190],
    to: [300, 330],
    y: 0,
    body: p => `<line x1="0" y1="0" x2="150" y2="-35" stroke="url(#comettail)" stroke-width="5" stroke-linecap="round"/>
<line x1="0" y1="0" x2="90" y2="-21" stroke="#ffffff" stroke-opacity="0.7" stroke-width="1.5" stroke-linecap="round"/>
<circle cx="0" cy="0" r="9" fill="${p.second}" opacity="0.3"/>
<circle cx="0" cy="0" r="4" fill="#ffffff"/>`,
  },
  {
    id: 'birds',
    period: 19 * 60,
    seconds: 18,
    offset: 9 * 60,
    from: [1690, 0],
    via: [800, -30],
    to: [-110, 10],
    y: 310,
    body: (p, t) =>
      ([[0, 0], [22, -12], [22, 12], [44, -22], [44, 22]] as [number, number][])
        .map(([bx, by], i) => `<path class="flap" style="animation-delay: ${phase(t, 0.7, i * 0.13)}" d="M${bx - 8} ${by - 4} L${bx} ${by + 2} L${bx + 8} ${by - 4}" fill="none" stroke="${i % 2 === 0 ? p.accent : p.second}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`)
        .join(''),
  },
]

function guestsSvg(p: Palette, t: number): string {
  const css: string[] = [
    '.wobble { animation: wobble 1.4s ease-in-out infinite; } @keyframes wobble { 0%, 100% { transform: translate(0px, 0px) rotate(-3deg); } 50% { transform: translate(0px, -6px) rotate(3deg); } }',
    '.flap { transform-box: fill-box; transform-origin: 50% 50%; animation: flap 0.7s ease-in-out infinite; } @keyframes flap { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(-0.6); } }',
  ]
  const shapes: string[] = []
  for (const g of GUESTS) {
    const end = (g.seconds / g.period) * 100
    const at = ([x, y]: [number, number]) => `transform: translate(${x}px, ${y}px);`
    css.push(`.guest-${g.id} { animation: pass-${g.id} ${g.period}s linear infinite; opacity: 0; } @keyframes pass-${g.id} { 0% { ${at(g.from)} opacity: 1; } ${(end / 2).toFixed(4)}% { ${at(g.via)} opacity: 1; } ${end.toFixed(4)}% { ${at(g.to)} opacity: 1; } ${(end + 0.001).toFixed(4)}% { ${at(g.to)} opacity: 0; } 100% { ${at(g.to)} opacity: 0; } }`)
    shapes.push(`<g transform="translate(0 ${g.y})"><g class="guest-${g.id}" style="animation-delay: ${phase(t, g.period, g.offset)}">${g.body(p, t)}</g></g>`)
  }
  return `<defs><linearGradient id="comettail" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${p.second}" stop-opacity="0.9"/><stop offset="1" stop-color="${p.accent}" stop-opacity="0"/></linearGradient></defs>
<style>${css.join(' ')}</style>
${shapes.join('\n')}`
}

// The northern lights: after a turn that ends with its tests passing, neon ribbons ripple
// over the sky for a minute and a half, then fade. The fade is timed from when the turn ended,
// so a redraw meanwhile carries on from where it was, and the next redraw after it drops them.
const AURORA_SECONDS = 90
function auroraSvg(p: Palette, ago: number, t: number): string {
  const ribbons = [
    { y: 120, amp: 26, color: '#39ff88', second: p.second, period: 9, offset: 0, height: 120 },
    { y: 165, amp: 34, color: p.second, second: p.third, period: 12, offset: 3, height: 140 },
    { y: 95, amp: 20, color: p.third, second: p.accent, period: 15, offset: 7, height: 100 },
  ]
  const wave = (y: number, amp: number, shift: number) => {
    const points: string[] = []
    for (let x = -200; x <= 1800; x += 100) {
      points.push(`${x} ${(y + Math.sin((x + shift) / 170) * amp + Math.sin((x + shift) / 61) * amp * 0.3).toFixed(1)}`)
    }
    return points
  }
  const shapes = ribbons.map((r, i) => {
    const top = wave(r.y, r.amp, i * 230)
    const bottom = wave(r.y + r.height, r.amp * 0.6, i * 230 + 90).reverse()
    return `<linearGradient id="aurora${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${r.second}" stop-opacity="0"/><stop offset="0.35" stop-color="${r.color}" stop-opacity="0.55"/><stop offset="1" stop-color="${r.color}" stop-opacity="0"/></linearGradient>
<g class="ripple" style="animation-duration: ${r.period}s; animation-delay: ${phase(t, r.period, r.offset)}"><path d="M${top.join(' L')} L${bottom.join(' L')} Z" fill="url(#aurora${i})"/></g>`
  })
  return `<style>.aurora { animation: aurora ${AURORA_SECONDS}s linear 1 both; } @keyframes aurora { 0% { opacity: 0; } 10% { opacity: 1; } 75% { opacity: 1; } 100% { opacity: 0; } } .ripple { animation: ripple ease-in-out infinite alternate; } @keyframes ripple { from { transform: translate(-90px, 0px) skewX(-6deg); } to { transform: translate(90px, 8px) skewX(6deg); } }</style>
<g class="aurora" style="animation-delay: -${ago.toFixed(2)}s">
${shapes.join('\n')}
</g>`
}

function radioTower(p: Palette, t: number, mcpAgo: number | null): string {
  const roof = skyline().roofs.find(b => b.x <= 300 && b.x + b.w >= 300) ?? skyline().roofs[1] ?? { x: 280, w: 50, top: 500 }
  const x = roof.x + Math.round(roof.w / 2)
  const base = roof.top
  const top = base - 70
  const lattice: string[] = []
  for (let y = base; y > top + 10; y -= 12) {
    const half = 2 + ((y - top) / 70) * 7
    const nextHalf = 2 + ((y - 12 - top) / 70) * 7
    lattice.push(`<path d="M${(x - half).toFixed(1)} ${y} L${(x + nextHalf).toFixed(1)} ${y - 12} M${(x + half).toFixed(1)} ${y} L${(x - nextHalf).toFixed(1)} ${y - 12}" stroke="#1a1030" stroke-width="1"/>`)
  }
  const pulse = mcpAgo === null
    ? ''
    : [0, 0.5].map(lag => `<g transform="translate(${x} ${top})"><circle class="ping" r="30" fill="none" stroke="${p.second}" stroke-width="2" style="animation-delay: -${(mcpAgo - lag).toFixed(2)}s"/></g>`).join('')
  return `<style>.beacon { animation: beacon 1.6s steps(1) infinite; } @keyframes beacon { 50% { opacity: 0.2; } } .ping { animation: ping ${TOWER_PULSE - 0.5}s ease-out 1 both; transform: scale(0.1); opacity: 0; } @keyframes ping { from { transform: scale(0.1); opacity: 1; } to { transform: scale(1.6); opacity: 0; } }</style>
<g>
<path d="M${x - 9} ${base} L${x - 2} ${top} L${x + 2} ${top} L${x + 9} ${base} Z" fill="#0a0614"/>
${lattice.join('')}
<line x1="${x}" y1="${top}" x2="${x}" y2="${top - 14}" stroke="#0a0614" stroke-width="2"/>
${pulse}
<circle class="beacon" cx="${x}" cy="${top - 15}" r="3.5" fill="#ff2a4d" style="animation-delay: ${phase(t, 1.6)}"/>
<circle cx="${x}" cy="${top - 15}" r="9" fill="#ff2a4d" opacity="${mcpAgo === null ? 0.12 : 0.3}"/>
</g>`
}

// The skyline: buildings along the horizon, low where the sun sets. Their windows light
// one by one, in a fixed scattered order, as Claude edits files.
type Skyline = { buildings: string; windows: { x: number; y: number }[]; roofs: { x: number; w: number; top: number }[] }
let SKYLINE: Skyline | undefined
function skyline(): Skyline {
  if (SKYLINE !== undefined) {
    return SKYLINE
  }
  const rand = seeded(41)
  const parts: string[] = []
  const windows: { x: number; y: number }[] = []
  const roofs: { x: number; w: number; top: number }[] = []
  let x = 150
  while (x < 1430) {
    const w = 44 + Math.round(rand() * 40)
    const isCenter = x + w > 650 && x < 950
    const h = isCenter ? 26 + Math.round(rand() * 22) : 50 + Math.round(rand() * 85)
    const top = HORIZON - h
    parts.push(`<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="#0a0614"/>`)
    roofs.push({ x, w, top })
    if (!isCenter && rand() < 0.35) {
      parts.push(`<rect x="${x + Math.round(w / 2) - 1}" y="${top - 16}" width="2" height="16" fill="#0a0614"/>`)
    }
    for (let wy = top + 8; wy + 8 <= HORIZON - 6; wy += 15) {
      for (let wx = x + 7; wx + 7 <= x + w - 6; wx += 13) {
        windows.push({ x: wx, y: wy })
      }
    }
    x += w + 8 + Math.round(rand() * 16)
  }
  // Shuffle the windows into the order they light in.
  for (let i = windows.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const a = windows[i]
    const b = windows[j]
    if (a !== undefined && b !== undefined) {
      windows[i] = b
      windows[j] = a
    }
  }
  SKYLINE = { buildings: parts.join(''), windows, roofs }
  return SKYLINE
}

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// The billboard: a neon sign on two posts over the right of the skyline, naming the file
// Claude is editing. While Claude works it reads NOW EDITING and glows; idle it reads
// LAST EDIT and dims. Before the first edit it says so.
type Ad = { label: string; headline: string }

const AD_SECONDS = 6

// The billboard's idle ads, built from the session: the last edit first, then the stats.
function adsFor(stats: { tools: number; files: number; contextPercent: number; file: string | null }): Ad[] {
  const short = (text: string) => (text.length > 21 ? `${text.slice(0, 8)}…${text.slice(-12)}` : text)
  const ads: Ad[] = []
  if (stats.file !== null) {
    ads.push({ label: 'LAST EDIT', headline: short(stats.file) })
  }
  ads.push({ label: 'OPEN 24/7', headline: `${stats.tools} TOOL${stats.tools === 1 ? '' : 'S'} SERVED` })
  if (stats.files > 0) {
    ads.push({ label: 'FRESH TODAY', headline: `${stats.files} FILE${stats.files === 1 ? '' : 'S'} EDITED` })
  }
  ads.push({ label: 'CONTEXT CLUB', headline: `NOW ${stats.contextPercent}% FULL` })
  ads.push({ label: 'TUNE IN', headline: 'SYNTHWAVE FM 88.8' })
  ads.push({ label: 'DRIVE SAFE', headline: 'STAY HYDRATED' })
  return ads
}

// Every ad is drawn at once and a CSS loop fades each in for its slot, so the rotation never
// redraws the backdrop. The loop is timed from the clock, like the ticker.
function adsSvg(p: Palette, x: number, y: number, w: number, ads: Ad[], t: number): string {
  const n = ads.length
  const period = n * AD_SECONDS
  const slot = 100 / n
  const fade = Math.min(4, slot / 6)
  const css = `.ad { animation: adcycle linear infinite; opacity: 0; } @keyframes adcycle { 0% { opacity: 0; } ${fade.toFixed(2)}% { opacity: 1; } ${(slot - fade).toFixed(2)}% { opacity: 1; } ${slot.toFixed(2)}% { opacity: 0; } 100% { opacity: 0; } }`
  const rows = ads
    .map((ad, i) => `<g class="ad" style="animation-duration: ${period}s; animation-delay: ${phase(t, period, -i * AD_SECONDS)}">
<text x="${x + w / 2}" y="${y + 20}" text-anchor="middle" font-family="monospace" font-size="11" letter-spacing="3" fill="${p.second}">${escapeXml(ad.label)}</text>
<text x="${x + w / 2}" y="${y + 46}" text-anchor="middle" font-family="monospace" font-weight="700" font-size="17" fill="${p.accent}">${escapeXml(ad.headline)}</text>
</g>`)
    .join('\n')
  return `<style>${css}</style>\n${rows}`
}

// One line of a shell command for the ticker: whitespace folded, at most 140 characters.
function tickerText(command: string): string {
  const flat = command.replace(/\s+/g, ' ').trim()
  return flat.length > 140 ? `${flat.slice(0, 139)}…` : flat
}

// While a shell command runs, the billboard scrolls it right to left inside the sign, in a
// loop timed from the clock so a redraw of the backdrop carries on where the last one was.
function tickerSvg(p: Palette, x: number, y: number, w: number, h: number, command: string, t: number): string {
  const text = tickerText(command)
  const width = text.length * 10.2
  const distance = w + width
  const period = Math.max(4, distance / 70)
  return `<style>.tick { animation: tick linear infinite; will-change: transform; } @keyframes tick { from { transform: translate(0px, 0px); } to { transform: translate(${-distance}px, 0px); } }</style>
<clipPath id="ticker-clip"><rect x="${x + 6}" y="${y + 26}" width="${w - 12}" height="${h - 30}"/></clipPath>
<g clip-path="url(#ticker-clip)"><g transform="translate(${x + w} 0)"><g class="tick" style="animation-duration: ${period}s; animation-delay: ${phase(t, period)}">
<text x="0" y="${y + 46}" font-family="monospace" font-weight="700" font-size="17" fill="${p.accent}">${escapeXml(text)}</text>
</g></g></g>`
}

function billboard(p: Palette, file: string | null, isBusy: boolean, command: string | null = null, t = 0, ads: Ad[] = []): string {
  // Just right of the sun: the backdrop is cropped at the sides on narrow windows, and the
  // session pane covers its right edge, so the sign keeps close to the middle.
  const x = 1110
  const y = 352
  const w = 244
  const h = 62
  const name = file === null ? 'NO EDITS YET' : file.length > 21 ? `${file.slice(0, 8)}…${file.slice(-12)}` : file
  const isRunning = command !== null
  if (!isRunning && !isBusy && ads.length > 0) {
    return `<g opacity="0.9">
<rect x="${x + 30}" y="${y + h}" width="5" height="${600 - y - h}" fill="#0a0614"/>
<rect x="${x + w - 35}" y="${y + h}" width="5" height="${600 - y - h}" fill="#0a0614"/>
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#07040e" stroke="${p.accent}" stroke-width="2"/>
${adsSvg(p, x, y, w, ads, t)}
</g>`
  }
  const label = isRunning ? 'NOW RUNNING' : file === null ? 'SYNTHWAVE FM' : isBusy ? 'NOW EDITING' : 'LAST EDIT'
  const glow = isRunning || (isBusy && file !== null)
  return `<g opacity="${glow ? 1 : 0.72}">
<rect x="${x + 30}" y="${y + h}" width="5" height="${600 - y - h}" fill="#0a0614"/>
<rect x="${x + w - 35}" y="${y + h}" width="5" height="${600 - y - h}" fill="#0a0614"/>
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#07040e" stroke="${p.accent}" stroke-width="${glow ? 3 : 2}"/>
${glow ? `<rect x="${x - 6}" y="${y - 6}" width="${w + 12}" height="${h + 12}" rx="10" fill="none" stroke="${p.accent}" stroke-opacity="0.25" stroke-width="6"/>` : ''}
<text x="${x + w / 2}" y="${y + 20}" text-anchor="middle" font-family="monospace" font-size="11" letter-spacing="3" fill="${p.second}">${label}</text>
${isRunning ? tickerSvg(p, x, y, w, h, command, t) : `<text x="${x + w / 2}" y="${y + 46}" text-anchor="middle" font-family="monospace" font-weight="700" font-size="17" fill="${glow ? p.accent : p.text[1]}">${escapeXml(name)}</text>`}
</g>`
}

function skylineSvg(p: Palette, lit: number): string {
  const sky = skyline()
  const shown = sky.windows
    .map((w, i) => (i < lit ? `<rect x="${w.x}" y="${w.y}" width="7" height="8" fill="${i % 3 === 0 ? p.accent : i % 3 === 1 ? p.second : p.third}"/>` : `<rect x="${w.x}" y="${w.y}" width="7" height="8" fill="${p.surfaces[3]}" opacity="0.45"/>`))
    .join('')
  return `<g>${sky.buildings}<g stroke="none">${shown}</g><line x1="150" y1="${HORIZON - 0.5}" x2="1450" y2="${HORIZON - 0.5}" stroke="${p.third}" stroke-opacity="0.5"/></g>`
}

// The seasonal sky, over everything else.
function seasonSvg(p: Palette, season: Season | null, t: number): { css: string; svg: string } {
  if (season === null) {
    return { css: '', svg: '' }
  }
  const rand = seeded(season.length * 97 + 13)
  const items: string[] = []
  if (season === 'snow' || season === 'petals' || season === 'hearts') {
    const count = season === 'snow' ? 46 : 26
    for (let i = 0; i < count; i++) {
      const x = Math.round(rand() * 1600)
      const dur = season === 'snow' ? 14 + rand() * 10 : 18 + rand() * 10
      const delay = phase(t, dur, rand() * dur)
      const size = season === 'snow' ? 1.2 + rand() * 2.4 : 5 + rand() * 4
      const shape =
        season === 'snow'
          ? `<circle r="${size.toFixed(1)}" fill="#f7f2ff" opacity="${(0.55 + rand() * 0.4).toFixed(2)}"/>`
          : season === 'petals'
            ? `<ellipse rx="${size.toFixed(1)}" ry="${(size / 2).toFixed(1)}" fill="#ffb3d9" opacity="0.85"/>`
            : `<path d="M0 ${size * 0.9} C${-size * 1.6} ${-size * 0.2} ${-size * 0.6} ${-size * 1.3} 0 ${-size * 0.4} C${size * 0.6} ${-size * 1.3} ${size * 1.6} ${-size * 0.2} 0 ${size * 0.9} Z" fill="${p.accent}" opacity="0.8"/>`
      items.push(`<g transform="translate(${x} 0)"><g class="${season === 'hearts' ? 'rise' : 'fall'}" style="animation-duration:${dur.toFixed(1)}s;animation-delay:${delay}">${shape}</g></g>`)
    }
    const css =
      season === 'hearts'
        ? `.rise { animation: rise linear infinite; will-change: transform; } @keyframes rise { from { transform: translate(0px, 930px); } 50% { transform: translate(18px, 460px); } to { transform: translate(-6px, -30px); } }`
        : `.fall { animation: fall linear infinite; will-change: transform; } @keyframes fall { from { transform: translate(0px, -30px) rotate(0deg); } 50% { transform: translate(${season === 'snow' ? 22 : 60}px, 440px) rotate(180deg); } to { transform: translate(${season === 'snow' ? -10 : 20}px, 930px) rotate(360deg); } }`
    return { css, svg: `<g>${items.join('')}</g>` }
  }
  if (season === 'fireworks') {
    const colors = [p.accent, p.second, p.third, '#ffd23f']
    for (let b = 0; b < 5; b++) {
      const x = 180 + Math.round(rand() * 1240)
      const y = 90 + Math.round(rand() * 260)
      const dur = 3.4 + rand() * 1.6
      const color = colors[b % colors.length] ?? p.accent
      const rays: string[] = []
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2
        rays.push(`<line x1="${(Math.cos(a) * 14).toFixed(1)}" y1="${(Math.sin(a) * 14).toFixed(1)}" x2="${(Math.cos(a) * 70).toFixed(1)}" y2="${(Math.sin(a) * 70).toFixed(1)}"/>`)
        rays.push(`<circle cx="${(Math.cos(a) * 78).toFixed(1)}" cy="${(Math.sin(a) * 78).toFixed(1)}" r="2.6"/>`)
      }
      items.push(`<g transform="translate(${x} ${y})"><g class="burst" style="animation-duration:${dur.toFixed(1)}s;animation-delay:${phase(t, dur, rand() * dur)}" stroke="${color}" fill="${color}" stroke-width="2.2" stroke-linecap="round">${rays.join('')}</g></g>`)
    }
    return {
      css: `.burst { animation: burst ease-out infinite; will-change: transform, opacity; transform: scale(0.1); opacity: 0; } @keyframes burst { 0% { transform: scale(0.1); opacity: 0; } 8% { opacity: 1; } 55% { transform: scale(1); opacity: 0.9; } 100% { transform: scale(1.15); opacity: 0; } }`,
      svg: `<g>${items.join('')}</g>`,
    }
  }
  // spooky: a pumpkin-orange ring on the sun and bats gliding across the sky.
  for (let i = 0; i < 7; i++) {
    const y = 80 + Math.round(rand() * 300)
    const dur = 22 + rand() * 14
    const s = 0.7 + rand() * 0.7
    items.push(`<g transform="translate(0 ${y}) scale(${s.toFixed(2)})"><g class="bat" style="animation-duration:${dur.toFixed(1)}s;animation-delay:${phase(t, dur, rand() * dur)}"><path d="M0 0 C-6 -8 -14 -10 -24 -4 C-18 -2 -16 2 -14 6 C-10 2 -6 2 -4 4 L0 -2 L4 4 C6 2 10 2 14 6 C16 2 18 -2 24 -4 C14 -10 6 -8 0 0 Z" fill="#05030a" stroke="#ff8c1a" stroke-width="0.8"/></g></g>`)
  }
  return {
    css: `.bat { animation: glide linear infinite; will-change: transform; } @keyframes glide { from { transform: translate(-60px, 0px); } 50% { transform: translate(800px, -30px); } to { transform: translate(1700px, 10px); } }`,
    svg: `<circle cx="800" cy="460" r="214" fill="none" stroke="#ff8c1a" stroke-width="5" opacity="0.7"/><g>${items.join('')}</g>`,
  }
}

function buildScene(p: Palette, isBusy: boolean, extra: SceneExtras): string {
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
    stars.push(`<circle class="${cls}" style="animation-delay:${phase(extra.t, 7, Number(delay))}" cx="${x}" cy="${y}" r="${r}"/>`)
  }

  // Vertical grid lines fanning out from the vanishing point.
  const fan: string[] = []
  for (let k = -12; k <= 12; k++) {
    fan.push(`<line x1="800" y1="${HORIZON}" x2="${800 + k * 170}" y2="900"/>`)
  }

  // Horizontal lines. The rolling ones fade in from the horizon and speed up
  // as they near the viewer; the still ones show while the car is parked, or
  // when motion is off (they hide once animations run).
  const rolling: string[] = []
  const still: string[] = []
  const count = 12
  const period = 6
  for (let i = 0; i < count; i++) {
    rolling.push(`<line class="roll" style="animation-delay:${phase(extra.t, period, (i * period) / count)}" x1="0" y1="${HORIZON}" x2="1600" y2="${HORIZON}"/>`)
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

  // The car, seen from behind: a fastback muscle car with tri-bar taillights and quad exhausts.
  const car = `<g transform="translate(0 -70)"><g class="car">
<ellipse cx="800" cy="868" rx="200" ry="14" fill="#000000" opacity="0.55"/>
<rect x="624" y="830" width="52" height="36" rx="7" fill="#05030a"/>
<rect x="924" y="830" width="52" height="36" rx="7" fill="#05030a"/>
<path d="M694 762 L724 712 Q800 699 876 712 L906 762 Z" fill="${p.mountain}" stroke="${p.second}" stroke-width="2" stroke-linejoin="round"/>
<path d="M711 757 L734 719 Q800 709 866 719 L889 757 Z" fill="#000000" opacity="0.6"/>
<path d="M618 852 L618 806 Q619 774 648 762 L952 762 Q981 774 982 806 L982 852 Q800 862 618 852 Z" fill="${p.surfaces[2]}" stroke="${p.accent}" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M656 764 L944 764 L952 756 L648 756 Z" fill="${p.surfaces[3]}" stroke="${p.accent}" stroke-width="1.5" stroke-linejoin="round"/>
<rect x="636" y="772" width="328" height="30" rx="6" fill="#05030a"/>
<ellipse class="tailglow" cx="670" cy="787" rx="70" ry="30" fill="url(#tailglow)"/>
<ellipse class="tailglow" cx="930" cy="787" rx="70" ry="30" fill="url(#tailglow)"/>
<rect class="tail" x="648" y="776" width="10" height="22" rx="3" fill="${p.accent}"/>
<rect class="tail" x="664" y="776" width="10" height="22" rx="3" fill="${p.accent}"/>
<rect class="tail" x="680" y="776" width="10" height="22" rx="3" fill="${p.accent}"/>
<rect class="tail" x="910" y="776" width="10" height="22" rx="3" fill="${p.accent}"/>
<rect class="tail" x="926" y="776" width="10" height="22" rx="3" fill="${p.accent}"/>
<rect class="tail" x="942" y="776" width="10" height="22" rx="3" fill="${p.accent}"/>
<rect x="770" y="810" width="60" height="16" rx="2" fill="#07040e" stroke="${p.third}" stroke-width="1"/>
<path d="M680 838 L920 838 L908 852 L692 852 Z" fill="#0a0612"/>
<circle cx="702" cy="846" r="6" fill="#140e1e" stroke="${p.third}" stroke-width="1.5"/>
<circle cx="720" cy="846" r="6" fill="#140e1e" stroke="${p.third}" stroke-width="1.5"/>
<circle cx="880" cy="846" r="6" fill="#140e1e" stroke="${p.third}" stroke-width="1.5"/>
<circle cx="898" cy="846" r="6" fill="#140e1e" stroke="${p.third}" stroke-width="1.5"/>
</g></g>`

  const motion = isBusy
    ? `.roll { opacity: 0; will-change: transform, opacity; animation: roll ${period}s cubic-bezier(0.45, 0, 0.8, 0.55) infinite; }
@keyframes roll { 0% { transform: translateY(0px); opacity: 0; } 15% { opacity: 0.9; } 100% { transform: translateY(300px); opacity: 0.9; } }
.still { opacity: 0.8; animation: hide 0.5s forwards; }
@keyframes hide { to { opacity: 0; } }
.car { will-change: transform; animation: sway 8s cubic-bezier(0.45, 0, 0.55, 1) ${phase(extra.t, 8)} infinite; }
@keyframes sway { 0%, 100% { transform: translate3d(-10px, 0, 0); } 50% { transform: translate3d(10px, 0, 0); } }
.tail { opacity: 1; }
.tailglow { opacity: 0.9; }
.sunglow { opacity: 1; }
.tw { animation: none; }`
    : `.still { opacity: 0.8; }
.tail { opacity: 0.45; }
.tailglow { opacity: 0.25; }
.sunglow { animation: breathe 10s ease-in-out ${phase(extra.t, 10)} infinite; transform-origin: 800px 500px; }`

  const season = seasonSvg(p, extra.season, extra.t)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="${p.sky[0]}"/>
<stop offset="0.55" stop-color="${p.sky[1]}"/>
<stop offset="0.85" stop-color="${p.sky[2]}"/>
<stop offset="1" stop-color="${p.sky[3]}"/>
</linearGradient>
<linearGradient id="sun" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="${p.sun[0]}"/>
<stop offset="0.5" stop-color="${p.sun[1]}"/>
<stop offset="1" stop-color="${p.sun[2]}"/>
</linearGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="${p.floor[0]}"/>
<stop offset="1" stop-color="${p.floor[1]}"/>
</linearGradient>
<radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
<stop offset="0" stop-color="${p.accent}" stop-opacity="${isBusy ? '0.85' : '0.55'}"/>
<stop offset="1" stop-color="${p.accent}" stop-opacity="0"/>
</radialGradient>
<radialGradient id="tailglow" cx="0.5" cy="0.5" r="0.5">
<stop offset="0" stop-color="${p.accent}" stop-opacity="0.7"/>
<stop offset="1" stop-color="${p.accent}" stop-opacity="0"/>
</radialGradient>
<mask id="cut">
<rect x="560" y="240" width="480" height="${HORIZON - 240}" fill="#ffffff"/>
${stripes.join('')}
</mask>
</defs>
<style>
.star { fill: #f3e9ff; opacity: 0.7; }
.tw { animation: twinkle 7s ease-in-out infinite; }
@keyframes twinkle { 0%, 100% { opacity: 0.75; } 50% { opacity: 0.2; } }
@keyframes breathe { 0%, 100% { opacity: 0.8; transform: scale(1); } 50% { opacity: 1; transform: scale(1.06); } }
.grid line { stroke: ${p.grid}; stroke-width: 1.6; }
.fan line { stroke: ${p.grid}; stroke-opacity: 0.55; stroke-width: 1.4; }
${motion}
${season.css}
</style>
<rect width="1600" height="900" fill="url(#sky)"/>
<g>${stars.join('')}</g>
${extra.auroraAgo === null ? '' : auroraSvg(p, extra.auroraAgo, extra.t)}
${guestsSvg(p, extra.t)}
${extra.isOnline ? satellite(p, extra.t) : ''}
<g transform="translate(0 ${Math.round(extra.sink * 250)})" opacity="${(1 - extra.sink * 0.25).toFixed(2)}">
<circle class="sunglow" cx="800" cy="500" r="330" fill="url(#glow)"/>
</g>
<circle cx="800" cy="${460 + Math.round(extra.sink * 250)}" r="200" fill="url(#sun)" mask="url(#cut)" opacity="${(1 - extra.sink * 0.15).toFixed(2)}"/>
${moonSvg(p, extra.hour, extra.moonAge)}
<path d="M0 ${HORIZON} L120 540 L230 575 L360 500 L470 560 L560 530 L640 ${HORIZON} Z" fill="${p.mountain}" stroke="${p.peaks[0]}" stroke-width="2" stroke-linejoin="round"/>
<path d="M960 ${HORIZON} L1050 520 L1150 565 L1260 490 L1380 555 L1480 515 L1600 560 L1600 ${HORIZON} Z" fill="${p.mountain}" stroke="${p.peaks[1]}" stroke-width="2" stroke-linejoin="round"/>
${skylineSvg(p, extra.lit)}
${radioTower(p, extra.t, extra.mcpAgo)}
${billboard(p, extra.editing, isBusy, extra.command, extra.t, extra.ads)}
<rect y="${HORIZON}" width="1600" height="${900 - HORIZON}" fill="url(#floor)"/>
<g class="grid fan">${fan.join('')}</g>
<g class="grid still">${still.join('')}</g>
${isBusy ? `<g class="grid">${rolling.join('')}</g>` : ''}
<line x1="0" y1="${HORIZON}" x2="1600" y2="${HORIZON}" stroke="${extra.sink >= 0.85 ? '#ff4d6d' : p.horizon}" stroke-width="${extra.sink >= 0.85 ? 3.5 : 2.5}"/>
${weeklyGauge(p, extra.weekly, isBusy)}
${fuelGauge(p, extra.fuel, extra.t)}
${car}
${season.svg}
</svg>`
}

// The scene for this moment: cheap to build, and built again only when what it shows changes.
function sceneFor(p: Palette, isBusy: boolean, x: SceneExtras): string {
  return buildScene(p, isBusy, x)
}

// Session state, kept across reloads of the mod.
const litWindows = atom({ plugin: 'synthwave-night', key: 'litWindows' } as const, 0)
const seasonMode = atom({ plugin: 'synthwave-night', key: 'seasonMode' } as const, 'auto')
const SEASON_STORE = 'season'
// The billboard's file: the one Claude is editing, or edited last.
const editingFile = atom({ plugin: 'synthwave-night', key: 'editingFile' } as const, null)
// The billboard ticker's command: the shell command Claude is running now.
const runningCommand = atom({ plugin: 'synthwave-night', key: 'runningCommand' } as const, null)

// Runs a shell call with its command on the billboard, and takes it down when the call ends,
// unless another command has taken its place meanwhile.
// The aurora: how the last test command of this turn went, and when one last ended passing.
const turnTests = atom({ plugin: 'synthwave-night', key: 'turnTests' } as const, 'none' as 'none' | 'pass' | 'fail')
const auroraAt = atom({ plugin: 'synthwave-night', key: 'auroraAt' } as const, 0)

// A shell command that runs a test suite, by the usual runners.
const TEST_COMMAND = /\b(npm|pnpm|yarn|bun)\s+(run\s+)?test\b|\b(pytest|jest|vitest|mocha|rspec|phpunit|ctest|tox)\b|\b(cargo|go|dotnet|mvn|gradle|gradlew|deno|make|plugin)\s+test\b/i

// Records how a test command went: it passed when it ran to the end without an error and no
// test failure was found in its output. A test command left running in the background says
// nothing yet, and is skipped.
async function recordTestRun($: EngineInterface, command: string, ran: ToolCallResult): Promise<void> {
  if (!TEST_COMMAND.test(command) || ran.deny !== undefined) {
    return
  }
  const result = ran.result as { interrupted?: boolean; backgroundTaskId?: unknown; hiddenRunFailure?: unknown } | undefined
  if (typeof result?.backgroundTaskId === 'string') {
    return
  }
  const passed = ran.isError !== true && result?.interrupted !== true && result?.hiddenRunFailure === undefined
  await update($, turnTests, () => (passed ? 'pass' : 'fail'))
}

// The satellite's count of web searches and fetches running now.
const webCalls = atom({ plugin: 'synthwave-night', key: 'webCalls' } as const, 0)

// Runs a web search or fetch with the satellite up, and brings it down when the last one ends.
async function withSatellite<T>($: EngineInterface, run: () => Promise<T>): Promise<T> {
  await update($, webCalls, n => n + 1).catch(() => undefined)
  try {
    return await run()
  } finally {
    await update($, webCalls, n => Math.max(0, n - 1)).catch(() => undefined)
  }
}

async function withTicker<T>($: EngineInterface, command: string, run: () => Promise<T>): Promise<T> {
  await update($, runningCommand, () => command).catch(() => undefined)
  try {
    return await run()
  } finally {
    await update($, runningCommand, current => (current === command ? null : current)).catch(() => undefined)
  }
}
// The context horizon: how far the sun has sunk, by how full the context window is.
const horizon = atom({ plugin: 'synthwave-night', key: 'horizon' } as const, 0)
// The fuel gauge: what is left of the five-hour plan window, in 5% steps.
const fuel = atom({ plugin: 'synthwave-night', key: 'fuel' } as const, null)
// The radio tower's pulse: when Claude last called an MCP tool.
const lastMcpAt = atom({ plugin: 'synthwave-night', key: 'lastMcpAt' } as const, 0)
// The dashboard's big dial: how much of the seven-day plan window is used.
const weekly = atom({ plugin: 'synthwave-night', key: 'weekly' } as const, null)

// What is left of the five-hour window, in 5% steps, or null when there is none (an API key).
function fuelOf(limits: readonly { kind: string; percentUsed: number }[]): number | null {
  const window = limits.find(r => r.kind.startsWith('five_hour'))
  return window === undefined ? null : Math.round(Math.min(100, Math.max(0, 100 - window.percentUsed)) / 5) / 20
}

async function setFuel($: EngineInterface, limits: readonly { kind: string; percentUsed: number }[]): Promise<void> {
  if (limits.length === 0) {
    return
  }
  const level = fuelOf(limits)
  if ((await read($, fuel)) !== level) {
    await update($, fuel, () => level)
  }
  const week = limits.find(r => r.kind.startsWith('seven_day'))
  const used = week === undefined ? null : Math.round(week.percentUsed)
  if ((await read($, weekly)) !== used) {
    await update($, weekly, () => used)
  }
}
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
// Whether the pane has opened itself this session: it opens once as a session starts, and a
// reload of the mod (which runs session.start again) leaves it as the person left it.
const isPaneAutoOpened = atom({ plugin: 'synthwave-night', key: 'isPaneAutoOpened' } as const, false)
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

// Lights a skyline window for each file edited, written only when the count changes.
async function countLit($: EngineInterface): Promise<void> {
  const n = (await read($, stats)).files.length
  if ((await read($, litWindows)) !== n) {
    await update($, litWindows, () => n)
  }
}

// The band's mood: cool cyan at a turn's start, through violet and pink, to hot red after ten minutes.
const MOOD: [number, string][] = [
  [0, '#2de2e6'],
  [30, '#7aa2ff'],
  [60, '#b967ff'],
  [120, '#ff3ea5'],
  [300, '#ff8c1a'],
  [600, '#ff2a4d'],
]
function moodColor(seconds: number): string {
  const hex = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16)
  for (let k = 1; k < MOOD.length; k++) {
    const [s1, c1] = MOOD[k] ?? [0, '#2de2e6']
    const [s0, c0] = MOOD[k - 1] ?? [0, '#2de2e6']
    if (seconds <= s1) {
      const f = (seconds - s0) / (s1 - s0)
      return `#${[0, 1, 2].map(i => Math.round(hex(c0, i) + (hex(c1, i) - hex(c0, i)) * f).toString(16).padStart(2, '0')).join('')}`
    }
  }
  return MOOD[MOOD.length - 1]?.[1] ?? '#ff2a4d'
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

// A subscription (Pro or Max) reports its five-hour and weekly windows; a session billed
// through an API key reports none, and a gateway reports its own spend limit instead.
function isPlanLimits(limits: readonly { kind: string }[]): boolean {
  return limits.some(r => r.kind.startsWith('five_hour') || r.kind.startsWith('seven_day'))
}

// A plan window at 100% or more: the plan is used up until it resets, so any reply that
// still comes back is paid from extra usage credits.
function isPlanFull(limits: readonly { kind: string; percentUsed: number }[]): boolean {
  return limits.some(r => (r.kind.startsWith('five_hour') || r.kind.startsWith('seven_day')) && r.percentUsed >= 100)
}

type Billing = Pick<SessionSnapshot, 'isSubscription' | 'extraFrom' | 'extraTo' | 'extraUsd'>

// How the session is billed, carried from the last reading to this one. While a plan window
// is full, the cost estimate at the moment it filled is kept, and the one at each reading
// since. When the window resets, what the session spent between the two moves into the extra
// usage total: spend after the last full reading may already be the plan's again, so it stays out.
function billingOf(before: Billing | null, limits: readonly { kind: string; percentUsed: number }[], cost: number | null): Billing {
  const isSubscription = isPlanLimits(limits) || before?.isSubscription === true
  const from = before?.extraFrom ?? null
  const to = before?.extraTo ?? null
  let extraUsd = before?.extraUsd ?? 0
  let extraFrom: number | null = from
  let extraTo: number | null = to
  if (isPlanFull(limits)) {
    extraFrom = from ?? cost
    extraTo = cost ?? to
  } else if (limits.length > 0 && from !== null) {
    extraUsd += Math.max(0, (to ?? from) - from)
    extraFrom = null
    extraTo = null
  }
  return { isSubscription, extraFrom, extraTo, extraUsd }
}

// Extra usage this session so far: earlier full windows, and the one full now.
function extraSpent(snap: SessionSnapshot): number {
  const now = snap.extraFrom !== null && snap.extraFrom !== undefined && snap.costUsd !== null ? Math.max(0, snap.costUsd - snap.extraFrom) : 0
  return (snap.extraUsd ?? 0) + now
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
    ...billingOf(await read($, snapshot), usage.rateLimits, usage.cost?.usd ?? null),
    rateLimits: usage.rateLimits.map(r => ({ kind: r.kind, percentUsed: r.percentUsed, resetsAt: r.resetsAt ?? null })),
  }
  await update($, snapshot, () => snap)
  await setFuel($, usage.rateLimits)
  // The sun sinks toward the horizon as context fills: measured against the auto-compact
  // point when there is one, else the whole window. Kept in 5% steps so the scene redraws rarely.
  if (tokens !== null) {
    const limit = snap.autoCompactAt ?? snap.window
    const level = Math.round(Math.min(1, Math.max(0, tokens / Math.max(1, limit))) * 20) / 20
    if ((await read($, horizon)) !== level) {
      await update($, horizon, () => level)
    }
  }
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


function lookFor(p: Palette): { look: ThemeSetArgs; problems: readonly string[] } {
  const { theme, problems } = colorsFor(p)
  const look: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: 'sunset-grid', glass: { blur: 18, tint: p.surfaces[0], opacity: 0.55 } },
  style: {
    Text: { color: p.text[0] },
    Heading: { color: p.second, fontWeight: 'bold', letterSpacing: 1 },
    UserMessage: {
      backgroundColor: p.surfaces[3],
      borderColor: p.accent,
      borderWidth: 1,
      radius: 14,
      padding: 12,
      shadow: { blur: 14, color: `${p.accent}66` },
    },
    AssistantMessage: {
      backgroundColor: p.surfaces[1],
      borderColor: p.second,
      borderWidth: 1,
      radius: 14,
      padding: 14,
      shadow: { blur: 14, color: `${p.second}44` },
    },
    ToolUse: { color: p.text[1], backgroundColor: p.surfaces[1], borderColor: `${p.third}66`, borderWidth: 1, radius: 8, paddingX: 8 },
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
  return { look, problems }
}

// Applies a palette: the app's colors, message style, sound and backdrop.
async function applyPalette($: EngineInterface, p: Palette): Promise<void> {
  const { look, problems } = lookFor(p)
  const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
  if (unpainted !== undefined) {
    $.ui.toast(unpainted)
  }
  let set
  try {
    set = await $.theme.set(look)
  } catch (error) {
    // An older build may refuse sound or style: keep the colors and scene.
    $.ui.log(String(error))
    set = await $.theme.set({ colors: look.colors, backdrop: look.backdrop })
  }
  if (!set.isDrawn) {
    $.ui.status(set.reason)
  }
}

const palette = atom({ plugin: 'synthwave-night', key: 'palette' } as const, 'night')
const PALETTE_STORE = 'palette'

// Switches to a palette and keeps the choice for new sessions.
async function choosePalette($: EngineInterface, p: Palette): Promise<void> {
  await update($, palette, () => p.id)
  await $.store.set(PALETTE_STORE, p.id)
  await applyPalette($, p)
}

// A small picture of a palette for the pane's picker: its sky, sun and grid.
function swatch(p: Palette, isCurrent: boolean): string {
  const ring = isCurrent ? `<rect x="1.5" y="1.5" width="73" height="45" rx="9" fill="none" stroke="${p.accent}" stroke-width="3"/>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 76 48" width="76" height="48"><defs><linearGradient id="s${p.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sky[1]}"/><stop offset="1" stop-color="${p.sky[3]}"/></linearGradient><linearGradient id="u${p.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sun[0]}"/><stop offset="1" stop-color="${p.sun[2]}"/></linearGradient><clipPath id="c${p.id}"><rect x="4" y="4" width="68" height="40" rx="7"/></clipPath></defs><g clip-path="url(#c${p.id})"><rect x="4" y="4" width="68" height="26" fill="url(#s${p.id})"/><circle cx="38" cy="30" r="13" fill="url(#u${p.id})"/><rect x="4" y="30" width="68" height="14" fill="${p.floor[0]}"/><line x1="4" y1="30" x2="72" y2="30" stroke="${p.horizon}" stroke-width="1.5"/><g stroke="${p.grid}" stroke-width="1" stroke-opacity="0.8"><line x1="38" y1="30" x2="8" y2="44"/><line x1="38" y1="30" x2="24" y2="44"/><line x1="38" y1="30" x2="38" y2="44"/><line x1="38" y1="30" x2="52" y2="44"/><line x1="38" y1="30" x2="68" y2="44"/><line x1="4" y1="35" x2="72" y2="35"/><line x1="4" y1="40" x2="72" y2="40"/></g></g>${ring}</svg>`
}



// The Git section: branch, upstream, ahead and behind, and the changed files, read by running git.
const gitInfo = atom({ plugin: 'synthwave-night', key: 'git' } as const, null as GitInfo | null, { shape: 'git-1' })
const gitDiff = atom({ plugin: 'synthwave-night', key: 'gitDiff' } as const, null as GitDiff | null, { shape: 'gitdiff-1' })
const openFile = atom({ plugin: 'synthwave-night', key: 'openFile' } as const, null)
const DIFF_LINES = 80
// How many diff lines an opened file shows before its caret expands it.
const DIFF_PREVIEW = 8
// The session pane's sections, in their default order; the person can drag them into any other.
const SECTIONS: { id: string; label: string }[] = [
  { id: 'palette', label: 'Palette' },
  { id: 'background', label: 'Background' },
  { id: 'git', label: 'Git' },
  { id: 'context', label: 'Context' },
  { id: 'usage', label: 'Usage' },
  { id: 'connectors', label: 'Connectors' },
  { id: 'memory', label: 'Memory & tools' },
  { id: 'tools', label: 'Tool calls' },
  { id: 'files', label: 'Files edited' },
  { id: 'turns', label: 'Turn times' },
]
const SECTION_LABELS: Record<string, string> = Object.fromEntries(SECTIONS.map(x => [x.id, x.label]))
const DEFAULT_ORDER = SECTIONS.map(x => x.id)
const ORDER_STORE = 'sectionOrder'
const sectionOrder = atom({ plugin: 'synthwave-night', key: 'sectionOrder' } as const, DEFAULT_ORDER, { shape: 'order-1' })
const isArranging = atom({ plugin: 'synthwave-night', key: 'isArranging' } as const, false)

// A saved order made whole: known ids in the saved order, then any it lacks (a section
// a later version added) in their default places at the end.
function wholeOrder(saved: unknown): string[] {
  const known = Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string' && id in SECTION_LABELS) : []
  const unique = [...new Set(known)]
  return [...unique, ...DEFAULT_ORDER.filter(id => !unique.includes(id))]
}

async function saveOrder($: EngineInterface, order: string[]): Promise<void> {
  const whole = wholeOrder(order)
  await update($, sectionOrder, () => whole)
  await $.store.set(ORDER_STORE, whole).catch(() => undefined)
}

// Whether the Git section is folded to its heading, kept across sessions.
const gitCollapsed = atom({ plugin: 'synthwave-night', key: 'gitCollapsed' } as const, false)
const GIT_COLLAPSED_STORE = 'gitCollapsed'
// Whether the Files edited section is folded to its heading, kept across sessions.
const filesCollapsed = atom({ plugin: 'synthwave-night', key: 'filesCollapsed' } as const, false)
const FILES_COLLAPSED_STORE = 'filesCollapsed'
const diffExpanded = atom({ plugin: 'synthwave-night', key: 'diffExpanded' } as const, false)

function gitStatusLetter(xy: string): string {
  const x = xy.charAt(0)
  const y = xy.charAt(1)
  return x !== '.' ? x : y !== '.' ? y : 'M'
}

// Parses `git status --porcelain=v2 --branch`.
function parseStatus(text: string): Omit<GitInfo, 'state' | 'message' | 'repo' | 'worktree'> {
  let branch = ''
  let upstream: string | null = null
  let ahead = 0
  let behind = 0
  const files: GitFile[] = []
  for (const line of text.split('\n')) {
    if (line.startsWith('# branch.head ')) {
      branch = line.slice('# branch.head '.length)
    } else if (line.startsWith('# branch.upstream ')) {
      upstream = line.slice('# branch.upstream '.length)
    } else if (line.startsWith('# branch.ab ')) {
      const match = /\+(\d+) -(\d+)/.exec(line)
      ahead = Number(match?.[1] ?? 0)
      behind = Number(match?.[2] ?? 0)
    } else if (line.startsWith('1 ')) {
      const parts = line.split(' ')
      files.push({ path: parts.slice(8).join(' '), status: gitStatusLetter(parts[1] ?? '..'), added: null, removed: null })
    } else if (line.startsWith('2 ')) {
      const parts = line.split(' ')
      const path = parts.slice(9).join(' ').split('\t')[0] ?? ''
      files.push({ path, status: 'R', added: null, removed: null })
    } else if (line.startsWith('u ')) {
      const parts = line.split(' ')
      files.push({ path: parts.slice(10).join(' '), status: 'U', added: null, removed: null })
    } else if (line.startsWith('? ')) {
      files.push({ path: line.slice(2), status: '?', added: null, removed: null })
    }
  }
  return { branch, upstream, ahead, behind, files }
}

const GIT = ['git', '-c', 'core.quotepath=false'] as const

async function refreshGit($: EngineInterface): Promise<void> {
  let status
  try {
    status = await $.process.run([...GIT, 'status', '--porcelain=v2', '--branch', '--untracked-files=normal'], { timeoutMs: 10000 })
  } catch {
    await update($, gitInfo, () => ({ state: 'error', message: "Git isn't installed, or couldn't run here.", repo: '', worktree: null, branch: '', upstream: null, ahead: 0, behind: 0, files: [] }))
    return
  }
  if (status.exitCode !== 0) {
    const isRepo = !/not a git repository/i.test(status.stderr)
    await update($, gitInfo, () => ({
      state: isRepo ? 'error' : 'none',
      message: isRepo ? oneLine(status.stderr, 120) : 'Not a git repository.',
      repo: '',
      worktree: null,
      branch: '',
      upstream: null,
      ahead: 0,
      behind: 0,
      files: [],
    }))
    return
  }
  const parsed = parseStatus(status.stdout)
  // Lines added and removed against the last commit, staged and unstaged together.
  const numstat = await $.process.run([...GIT, 'diff', '--numstat', 'HEAD'], { timeoutMs: 10000 }).catch(() => null)
  if (numstat !== null && numstat.exitCode === 0) {
    const counts = new Map<string, { added: number | null; removed: number | null }>()
    for (const line of numstat.stdout.split('\n')) {
      const [a, r, ...rest] = line.split('\t')
      if (a === undefined || r === undefined || rest.length === 0) {
        continue
      }
      counts.set(rest.join('\t'), { added: a === '-' ? null : Number(a), removed: r === '-' ? null : Number(r) })
    }
    for (const f of parsed.files) {
      const c = counts.get(f.path)
      if (c !== undefined) {
        f.added = c.added
        f.removed = c.removed
      }
    }
  }
  // Which repository, and whether this is a linked worktree: there the git folder is
  // not the repository's common one.
  let repo = ''
  let worktree: string | null = null
  const where = await $.process.run([...GIT, 'rev-parse', '--path-format=absolute', '--show-toplevel', '--git-dir', '--git-common-dir'], { timeoutMs: 10000 }).catch(() => null)
  if (where !== null && where.exitCode === 0) {
    const [top = '', gitDir = '', common = ''] = where.stdout.split('\n').map(l => l.trim())
    const isLinked = gitDir !== '' && common !== '' && gitDir !== common
    repo = isLinked ? baseName(common.replace(/[\\/]\.git$/, '')) : baseName(top)
    worktree = isLinked ? baseName(top) : null
  }
  await update($, gitInfo, () => ({ state: 'repo', message: '', ...parsed, repo, worktree }))
}

// Reads one file's diff against the last commit; an untracked file shows as all new.
async function loadDiff($: EngineInterface, file: GitFile): Promise<void> {
  const argv = file.status === '?' ? [...GIT, 'diff', '--no-index', '--', '/dev/null', file.path] : [...GIT, 'diff', 'HEAD', '--', file.path]
  const ran = await $.process.run(argv, { timeoutMs: 10000 })
  const all = ran.stdout.split('\n')
  const start = all.findIndex(l => l.startsWith('@@'))
  const body = start === -1 ? [] : all.slice(start).filter((l, i, list) => !(i === list.length - 1 && l === ''))
  const lines = body.length === 0 ? [file.status === 'D' ? '(file deleted)' : '(no text changes: binary or mode only)'] : body.slice(0, DIFF_LINES)
  await update($, gitDiff, () => ({ path: file.path, lines, isTruncated: body.length > DIFF_LINES, total: body.length }))
}

const GIT_LOOK: Record<string, { color: string; word: string }> = {
  M: { color: '#ffb347', word: 'modified' },
  A: { color: '#3cf2a0', word: 'added' },
  D: { color: '#ff4d6d', word: 'deleted' },
  R: { color: '#b967ff', word: 'renamed' },
  C: { color: '#b967ff', word: 'copied' },
  U: { color: '#ff4d6d', word: 'conflict' },
  '?': { color: '#2de2e6', word: 'untracked' },
}
function gitLook(status: string): { color: string; word: string } {
  return GIT_LOOK[status] ?? { color: '#ad98cc', word: 'changed' }
}

function diffColor(line: string): string | undefined {
  if (line.startsWith('@@')) {
    return '#7aa2ff'
  }
  if (line.startsWith('+')) {
    return '#3cf2a0'
  }
  if (line.startsWith('-')) {
    return '#ff4d6d'
  }
  return undefined
}

function dirName(path: string): string {
  const cut = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))
  return cut === -1 ? '' : path.slice(0, cut + 1)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const kept = await $.store.get(PALETTE_STORE).catch(() => undefined)
    const chosen = paletteFor(typeof kept === 'string' ? kept : 'night')
    await update($, palette, () => chosen.id)
    await applyPalette($, chosen)

    // The cost meter is gone: drop a budget an earlier version kept.
    $.store.delete('budget').catch(() => undefined)

    // The session timer: start it once, and tick every 10 seconds so the band and durations redraw.
    const time = await $.clock.now()
    await update($, startedAt, value => value ?? time)
    await update($, now, () => time)
    $.clock.every(10000, async () => {
      const t = await $.clock.now()
      await update($, now, () => t)
    })
    const keptSeason = await $.store.get(SEASON_STORE).catch(() => undefined)
    await update($, seasonMode, () => (typeof keptSeason === 'string' ? keptSeason : 'auto'))

    await $.command.register({
      name: 'synthwave-stats',
      description: 'Open the Synthwave session pane: context, usage, connectors and activity',
    })
    await $.command.register({
      name: 'synthwave-palette',
      description: 'Switch the Synthwave palette: night, miami, outrun or cyber',
      argumentHint: '[night|miami|outrun|cyber]',
    })
    await $.command.register({
      name: 'synthwave-season',
      description: 'Set the seasonal sky: auto follows the calendar, or hold one, or turn it off',
      argumentHint: '[auto|snow|fireworks|spooky|hearts|petals|off]',
    })

    refreshSnapshot($).catch(error => $.ui.log(`snapshot: ${String(error)}`))
    loadLogos($).catch(() => undefined)
    refreshGit($).catch(error => $.ui.log(`git: ${String(error)}`))
    const keptFold = await $.store.get(GIT_COLLAPSED_STORE).catch(() => undefined)
    await update($, sectionOrder, () => wholeOrder(undefined))
    const keptOrder = await $.store.get(ORDER_STORE).catch(() => undefined)
    if (keptOrder !== undefined) {
      await update($, sectionOrder, () => wholeOrder(keptOrder))
    }
    await update($, gitCollapsed, () => keptFold === true)
    const keptFilesFold = await $.store.get(FILES_COLLAPSED_STORE).catch(() => undefined)
    await update($, filesCollapsed, () => keptFilesFold === true)

    const result = await next(e)
    // Open the session pane beside the chat, once per session, without taking the keyboard.
    if (!(await read($, isPaneAutoOpened))) {
      await update($, isPaneAutoOpened, () => true)
      await $.ui.open({ id: PANE, title: PANE_TITLE }).catch(error => $.ui.log(`pane: ${String(error)}`))
    }
    return result
  })

  // Keep the context and usage figures live between full refreshes.
  on('session.measure', async ($, e, next) => {
    await setFuel($, e.rateLimits).catch(() => undefined)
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
        ...billingOf(snap, e.rateLimits, e.cost?.usd ?? snap.costUsd),
        rateLimits: e.rateLimits.map(r => ({ kind: r.kind, percentUsed: r.percentUsed, resetsAt: r.resetsAt ?? null })),
      }
    }).catch(() => undefined)
    return next(e)
  })

  on('ui.message', async ($, e, next) => {
    if (e.element !== 'arrange-list') {
      return next(e)
    }
    const data = e.data as { order?: unknown } | null
    if (data !== null && typeof data === 'object' && Array.isArray(data.order)) {
      await saveOrder($, data.order as string[])
    }
    return {}
  })

  on('command.run', { command: 'synthwave-stats' }, async $ => {
    await refreshSnapshot($).catch(error => $.ui.log(`snapshot: ${String(error)}`))
    await refreshAgents($).catch(() => undefined)
    await refreshGit($).catch(error => $.ui.log(`git: ${String(error)}`))
    const opened = await $.ui.open({ id: PANE, title: PANE_TITLE })
    return { text: opened.isPlaced ? 'Synthwave session pane opened.' : 'Synthwave session pane is ready, but no surface here can show a pane.' }
  })

  on('command.run', { command: 'synthwave-palette' }, async ($, e) => {
    const wanted = e.args.trim().toLowerCase()
    const current = await read($, palette)
    if (wanted === '') {
      const list = PALETTES.map(p => `${p.id === current ? '●' : '○'} ${p.id.padEnd(7)} ${p.label}`).join('\n')
      return { text: `Palettes:\n${list}\n\nSwitch with /synthwave-palette <name>.` }
    }
    const chosen = PALETTES.find(p => p.id === wanted || p.label.toLowerCase() === wanted)
    if (chosen === undefined) {
      return { text: `No palette "${wanted}". Choose ${PALETTES.map(p => p.id).join(', ')}.` }
    }
    await choosePalette($, chosen)
    return { text: `Palette set to ${chosen.label}. It stays for new sessions too.` }
  })

  on('command.run', { command: 'synthwave-season' }, async ($, e) => {
    const wanted = e.args.trim().toLowerCase()
    const mode = await read($, seasonMode)
    const today = seasonOn(new Date(await $.clock.now()))
    const todaySky = today === null ? 'an ordinary sky' : today
    if (wanted === '') {
      return { text: `Seasonal sky: ${mode}. The calendar calls for ${todaySky} today.\nChoose with /synthwave-season auto, off, or one of ${SEASONS.join(', ')}.` }
    }
    if (wanted !== 'auto' && wanted !== 'off' && !(SEASONS as string[]).includes(wanted)) {
      return { text: `No season "${wanted}". Choose auto, off, or one of ${SEASONS.join(', ')}.` }
    }
    await update($, seasonMode, () => wanted)
    await $.store.set(SEASON_STORE, wanted).catch(() => undefined)
    const said = wanted === 'auto' ? `following the calendar (${todaySky} today)` : wanted === 'off' ? 'off' : `held at ${wanted}`
    return { text: `Seasonal sky ${said}. It stays for new sessions too.` }
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      await update($, isWorking, () => true)
      const t = await $.clock.now()
      await update($, turnStartedAt, () => t)
      await update($, turnTests, () => 'none')
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      await update($, isWorking, () => false)
      await update($, runningCommand, () => null)
      await update($, webCalls, () => 0)
      const t = await $.clock.now()
      // A turn that ends with its last test run passing lights the aurora.
      if ((await read($, turnTests)) === 'pass') {
        await update($, auroraAt, () => t)
      }
      await update($, turnTests, () => 'none')
      await update($, now, () => t)
      const began = await read($, turnStartedAt)
      if (began !== null) {
        const seconds = Math.max(0, Math.round((t - began) / 1000))
        await update($, stats, s => ({ ...s, turns: [...s.turns, seconds].slice(-30) }))
        await update($, turnStartedAt, () => null)
      }
      await refreshSnapshot($).catch(error => $.ui.log(`snapshot: ${String(error)}`))
      refreshGit($).catch(error => $.ui.log(`git: ${String(error)}`))
    }
    return next(e)
  })

  on('tool.call', ($, e, next) => {
    // Count without holding up the call; a failed write is ignored.
    update($, tools, n => n + 1).catch(() => undefined)
    const label = tagFor(e.tool)?.label ?? 'OTHER'
    const path = label === 'EDIT' && 'file_path' in e && typeof e.file_path === 'string' ? e.file_path : undefined
    update($, stats, s => recordCall(s, label, path))
      .then(() => (path === undefined ? undefined : countLit($)))
      .catch(() => undefined)
    if (path !== undefined) {
      // Written only when the file changes, so the backdrop redraws only then.
      read($, editingFile)
        .then(current => (current === path ? undefined : update($, editingFile, () => path)))
        .catch(() => undefined)
    }
    if (label === 'MCP') {
      $.clock.now().then(ms => update($, lastMcpAt, () => ms)).catch(() => undefined)
    }
    return next(e)
  })

  on('tool.call', { tool: 'WebSearch' }, ($, e, next) => withSatellite($, () => next(e)))
  on('tool.call', { tool: 'WebFetch' }, ($, e, next) => withSatellite($, () => next(e)))

  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const ran = await withTicker($, e.command, () => next(e))
    await recordTestRun($, e.command, ran).catch(() => undefined)
    trackShell($, e.command, e.description, ran).catch(error => $.ui.log(`background: ${String(error)}`))
    return ran
  })

  on('tool.call', { tool: 'PowerShell' }, async ($, e, next) => {
    const ran = await withTicker($, e.command, () => next(e))
    await recordTestRun($, e.command, ran).catch(() => undefined)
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
    const pal = paletteFor(await read($, palette))
    const git = await read($, gitInfo)
    const diffShown = await read($, gitDiff)
    const fileOpen = await read($, openFile)
    const isDiffExpanded = await read($, diffExpanded)
    const isGitCollapsed = await read($, gitCollapsed)
    const isFilesCollapsed = await read($, filesCollapsed)
    const freshen = async () => {
      const t = await $.clock.now()
      await update($, now, () => t)
    }
    const servers = (await $.state.get({ plugin: 'engine', key: 'servers' })).value ?? []

    const heading = (label: string) => (
      <Text color={pal.second} bold>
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

    const sections: Record<string, RenderNode | false> = {
      background: (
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
      ),
      git: (
        <Box flexDirection="column">
          <Button
            key="git-fold"
            plain
            label={isGitCollapsed ? 'Expand the Git section' : 'Collapse the Git section'}
            onPress={async () => {
              const folded = !isGitCollapsed
              await update($, gitCollapsed, () => folded)
              $.store.set(GIT_COLLAPSED_STORE, folded).catch(() => undefined)
            }}
          >
            <Text color={pal.second} bold>
              {`${isGitCollapsed ? '▸' : '▾'} ${git !== null && git.state === 'repo' ? `GIT · ${git.files.length} changed` : 'GIT'}`}
            </Text>
          </Button>
          {isGitCollapsed ? null : git === null ? (
            <Text dimColor>Reading git…</Text>
          ) : git.state !== 'repo' ? (
            <Text dimColor>{git.message}</Text>
          ) : (
            <Box flexDirection="column">
              <Text>
                <Text color={pal.accent} bold>
                  {`⎇ ${git.branch}`}
                </Text>
                {git.upstream === null ? (
                  <Text dimColor> · no upstream</Text>
                ) : (
                  <Text>
                    <Text dimColor>{` → ${git.upstream} `}</Text>
                    <Text color={git.ahead > 0 ? '#3cf2a0' : undefined} dimColor={git.ahead === 0}>
                      {`↑${git.ahead} `}
                    </Text>
                    <Text color={git.behind > 0 ? '#ffb347' : undefined} dimColor={git.behind === 0}>
                      {`↓${git.behind}`}
                    </Text>
                  </Text>
                )}
              </Text>
              {git.files.length === 0 ? (
                <Text dimColor>Working tree clean.</Text>
              ) : (
                <Text dimColor>
                  {`+${git.files.reduce((n, f) => n + (f.added ?? 0), 0)} −${git.files.reduce((n, f) => n + (f.removed ?? 0), 0)} across ${git.files.length} ${git.files.length === 1 ? 'file' : 'files'}`}
                </Text>
              )}
              {git.files.slice(0, 15).map(f => {
                const look = gitLook(f.status)
                const isOpen = fileOpen === f.path
                const diff = isOpen && diffShown !== null && diffShown.path === f.path ? diffShown : null
                return (
                  <Box flexDirection="column">
                    <Button
                      key={`git-${f.path}`}
                      plain
                      label={`${isOpen ? 'Hide' : 'Show'} the diff of ${f.path}`}
                      onPress={async () => {
                        if (isOpen) {
                          await update($, openFile, () => null)
                          return
                        }
                        await update($, openFile, () => f.path)
                        await update($, diffExpanded, () => false)
                        await update($, gitDiff, () => null)
                        loadDiff($, f).catch(error => $.ui.log(`git diff: ${String(error)}`))
                      }}
                    >
                      <Text wrap="truncate-middle">
                        <Text dimColor>{isOpen ? '▾ ' : '▸ '}</Text>
                        <Text color={look.color} bold>
                          {f.status === '?' ? '?' : f.status}
                        </Text>{' '}
                        {baseName(f.path)}
                        <Text dimColor>{dirName(f.path) === '' ? '' : `  ${dirName(f.path)}`}</Text>
                        {f.added !== null && <Text color="#3cf2a0">{`  +${f.added}`}</Text>}
                        {f.removed !== null && <Text color="#ff4d6d">{` −${f.removed}`}</Text>}
                      </Text>
                    </Button>
                    {isOpen && (
                      <Box flexDirection="column" paddingLeft={2} borderStyle="round" borderColor={look.color}>
                        <Text color={look.color} bold>
                          {`${look.word.toUpperCase()} · ${f.path}`}
                        </Text>
                        {diff === null ? (
                          <Text dimColor>Reading the diff…</Text>
                        ) : (
                          (isDiffExpanded ? diff.lines : diff.lines.slice(0, DIFF_PREVIEW)).map(l => {
                            const color = diffColor(l)
                            return (
                              <Text mono wrap="truncate-end" color={color} dimColor={color === undefined}>
                                {l === '' ? ' ' : l}
                              </Text>
                            )
                          })
                        )}
                        {diff !== null && diff.lines.length > DIFF_PREVIEW && (
                          <Button
                            key="git-diff-more"
                            plain
                            label={isDiffExpanded ? 'Show less of the diff' : `Show all ${diff.total} lines of the diff`}
                            onPress={() => update($, diffExpanded, current => !current)}
                          >
                            <Text color={look.color}>
                              {isDiffExpanded ? '▾ Show less' : `▸ Show ${diff.lines.length - DIFF_PREVIEW} more ${diff.lines.length - DIFF_PREVIEW === 1 ? 'line' : 'lines'}`}
                            </Text>
                          </Button>
                        )}
                        {diff !== null && isDiffExpanded && diff.isTruncated && (
                          <Text dimColor>{`… ${diff.total - diff.lines.length} more lines not shown`}</Text>
                        )}
                      </Box>
                    )}
                  </Box>
                )
              })}
              {git.files.length > 15 && <Text dimColor>and {git.files.length - 15} more files</Text>}
            </Box>
          )}
        </Box>
      ),
      context: (
        <Box flexDirection="column">
          {heading('CONTEXT')}
          {contextView}
        </Box>
      ),
      usage: (
        snap !== null && (snap.costUsd !== null || snap.rateLimits.length > 0) && (
          <Box flexDirection="column">
            {heading('USAGE')}
            {snap.isSubscription === true
              ? snap.extraFrom !== null && snap.extraFrom !== undefined
                ? line('Cost', `Plan limit reached · extra usage ≈ $${extraSpent(snap).toFixed(2)} est.`, '#ffb347')
                : extraSpent(snap) >= 0.005
                  ? line('Cost', `Included in your plan · earlier extra usage ≈ $${extraSpent(snap).toFixed(2)} est.`, '#3cf2a0')
                  : line('Cost', 'Included in your plan', '#3cf2a0')
              : snap.costUsd !== null && line('API cost', `$${snap.costUsd.toFixed(2)} est.`, '#3cf2a0')}
            {snap.rateLimits.map(r =>
              line(rateLabel(r.kind), `${Math.round(r.percentUsed)}% used`, r.percentUsed >= 80 ? '#ff4d6d' : '#f7eeff'),
            )}
          </Box>
        )
      ),
      connectors: (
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
      ),
      memory: (
        snap !== null && (
          <Box flexDirection="column">
            {heading('MEMORY & TOOLS')}
            {line('Memory', `${snap.memoryFiles} ${snap.memoryFiles === 1 ? 'file' : 'files'}`)}
            {line('Skills', String(snap.skills))}
            {line('MCP tools', String(snap.mcpTools))}
            {line('Agents', String(snap.agents))}
          </Box>
        )
      ),
    }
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

    // The palette picker: a swatch per palette; the current one is ringed.
    let pickerView
    if (e.surface === 'desktop' || e.surface === 'mobile') {
      const { Svg } = $.ui.resolve(e)
      pickerView = (
        <Box flexDirection="row" flexWrap="wrap" gap={1}>
          {PALETTES.map(p => (
            <Button key={`palette-${p.id}`} plain label={`Use the ${p.label} palette`} onPress={() => choosePalette($, p)}>
              <Box flexDirection="column" alignItems="center">
                <Svg source={swatch(p, p.id === pal.id)} alt={`${p.label} palette${p.id === pal.id ? ', in use' : ''}`} width={76} height={48} />
                <Text color={p.id === pal.id ? p.accent : undefined} dimColor={p.id !== pal.id} bold={p.id === pal.id} size="caption">
                  {p.label}
                </Text>
              </Box>
            </Button>
          ))}
        </Box>
      )
    } else {
      pickerView = (
        <Box flexDirection="column">
          {PALETTES.map(p => (
            <Button key={`palette-${p.id}`} plain label={`Use the ${p.label} palette`} onPress={() => choosePalette($, p)}>
              <Text>
                <Text color={p.id === pal.id ? p.accent : undefined} dimColor={p.id !== pal.id}>
                  {p.id === pal.id ? '◉ ' : '○ '}
                </Text>
                <Text color={p.accent}>██</Text>
                <Text color={p.second}>██</Text>
                <Text color={p.third}>██</Text>
                <Text bold={p.id === pal.id} dimColor={p.id !== pal.id}>{` ${p.label}`}</Text>
              </Text>
            </Button>
          ))}
        </Box>
      )
    }

    sections.palette = (
        <Box flexDirection="column">
          {heading('PALETTE')}
          {pickerView}
        </Box>
    )
    sections.tools = (
        <Box flexDirection="column">
          <Text color={pal.second} bold>
            TOOL CALLS · {total}
          </Text>
          {total === 0 ? <Text dimColor>No tool calls yet.</Text> : tagView}
        </Box>
    )
    sections.files = (
        <Box flexDirection="column">
          <Button
            key="files-fold"
            plain
            label={isFilesCollapsed ? 'Expand the Files edited section' : 'Collapse the Files edited section'}
            onPress={async () => {
              const folded = !isFilesCollapsed
              await update($, filesCollapsed, () => folded)
              $.store.set(FILES_COLLAPSED_STORE, folded).catch(() => undefined)
            }}
          >
            <Text color={pal.second} bold>
              {`${isFilesCollapsed ? '▸' : '▾'} FILES EDITED · ${s.files.length}`}
            </Text>
          </Button>
          {isFilesCollapsed ? null : s.files.length === 0 ? (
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
          {!isFilesCollapsed && s.files.length > 12 && <Text dimColor>and {s.files.length - 12} more</Text>}
        </Box>
    )
    sections.turns = (
        <Box flexDirection="column">
          <Text color={pal.second} bold>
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
    )

    const order = await read($, sectionOrder)
    const arranging = await read($, isArranging)
    const { Client } = $.ui.resolve(e) as { Client?: ElementConstructor<ClientProps> }
    const canDrag = (e.surface === 'terminal' || e.surface === 'desktop') && Client !== undefined
    const move = (id: string, step: number) => async () => {
      const at = order.indexOf(id)
      const to = at + step
      if (at === -1 || to < 0 || to >= order.length) {
        return
      }
      const next = order.slice()
      next.splice(at, 1)
      next.splice(to, 0, id)
      await saveOrder($, next)
    }
    const arrangeView = (
      <Box flexDirection="column">
        <Button
          key="arrange"
          plain
          label={arranging ? 'Done arranging the pane' : 'Arrange the pane sections'}
          onPress={() => update($, isArranging, current => !current)}
        >
          <Text color={pal.accent} bold>
            {arranging ? '▾ ⇅ ARRANGE · done' : '▸ ⇅ ARRANGE'}
          </Text>
        </Button>
        {arranging && (
          <Box flexDirection="column" borderStyle="round" borderColor={pal.accent} paddingLeft={1} paddingRight={1}>
            <Text dimColor>{canDrag ? 'Drag a section up or down. Or click one, then shift+↑ and shift+↓.' : 'Move a section with its arrows.'}</Text>
            {canDrag && Client !== undefined ? (
              <Client
                key="arrange-list"
                module="./arrange.tsx"
                props={{ order, labels: SECTION_LABELS, accent: pal.accent, second: pal.second }}
              />
            ) : (
              order.map((id, i) => (
                <Box flexDirection="row" gap={1}>
                  <Button key={`up-${id}`} plain label={`Move ${SECTION_LABELS[id] ?? id} up`} onPress={move(id, -1)}>
                    <Text dimColor={i === 0}>↑</Text>
                  </Button>
                  <Button key={`down-${id}`} plain label={`Move ${SECTION_LABELS[id] ?? id} down`} onPress={move(id, 1)}>
                    <Text dimColor={i === order.length - 1}>↓</Text>
                  </Button>
                  <Text>{SECTION_LABELS[id] ?? id}</Text>
                </Box>
              ))
            )}
            <Button key="arrange-reset" plain label="Put the sections back in their first order" onPress={() => saveOrder($, DEFAULT_ORDER)}>
              <Text color={pal.second}>↺ Reset order</Text>
            </Button>
          </Box>
        )}
      </Box>
    )

    return (
      <Box flexDirection="column" gap={1} padding={isGraphic ? 1 : 0}>
        {arrangeView}
        {order.map(id => sections[id] ?? null)}
        <Button
          key="refresh"
          label="Refresh"
          onPress={() => {
            refreshSnapshot($).catch(error => $.ui.log(`snapshot: ${String(error)}`))
            refreshAgents($).catch(() => undefined)
            refreshGit($).catch(error => $.ui.log(`git: ${String(error)}`))
          }}
        />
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
    const pal = paletteFor(await read($, palette))
    const weekUsed = await read($, weekly)
    const lit = await read($, litWindows)
    const mode = await read($, seasonMode)
    const ms = await $.clock.now()
    const sink = await read($, horizon)
    const editing = await read($, editingFile)
    const command = await read($, runningCommand)
    const fuelLeft = await read($, fuel)
    const isOnline = (await read($, webCalls)) > 0
    const auroraEnded = await read($, auroraAt)
    const auroraAgo = auroraEnded > 0 && ms - auroraEnded < AURORA_SECONDS * 1000 ? (ms - auroraEnded) / 1000 : null
    const mcpAt = await read($, lastMcpAt)
    const mcpAgo = mcpAt > 0 && ms - mcpAt < TOWER_PULSE * 1000 ? (ms - mcpAt) / 1000 : null
    const local = new Date(ms)
    // The hour in 15-minute steps, so the moon moves only a little at each redraw.
    const hour = local.getHours() + Math.floor(local.getMinutes() / 15) / 4
    // The idle ads read the session's figures only while idle, so a busy turn's tool calls
    // do not redraw the backdrop for them.
    const ads = busy
      ? []
      : adsFor({ tools: await read($, tools), files: lit, contextPercent: Math.round(sink * 100), file: editing === null ? null : baseName(editing) })
    const season = mode === 'off' ? null : mode === 'auto' ? seasonOn(new Date(ms)) : (SEASONS as string[]).includes(mode) ? (mode as Season) : null
    return (
      <Svg
        source={sceneFor(pal, busy, { weekly: weekUsed, lit, editing: editing === null ? null : baseName(editing), command, ads, fuel: fuelLeft, mcpAgo, isOnline, auroraAgo, hour, moonAge: Math.round(moonAgeAt(ms) * 100) / 100, season, sink, t: ms / 1000 })}
        alt={busy ? 'A synthwave sunset: a neon car drives over a rolling grid' : 'A synthwave sunset: a neon car parked on the grid below a striped sun'}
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
    const pal = paletteFor(await read($, palette))
    const git = await read($, gitInfo)
    const began = await read($, turnStartedAt)
    const turnSeconds = working && began !== null ? Math.max(0, Math.round((tick - began) / 1000)) : 0
    const mood = working ? moodColor(turnSeconds) : undefined
    const isGraphicBand = e.surface === 'desktop' || e.surface === 'mobile'
    const elapsed = start === null ? '0m' : formatElapsed(tick - start)
    let eq
    if (e.surface === 'desktop' || e.surface === 'mobile') {
      const { Svg } = $.ui.resolve(e)
      eq = <Svg source={working ? EQ_ON : EQ_OFF} alt={working ? 'Equalizer, bouncing' : 'Equalizer, resting'} width={37} height={16} />
    } else {
      eq = <Text color={pal.accent}>{working ? '▃▆█▅▇' : '▁▂▃▂▁'}</Text>
    }

    return (
      <Box
        flexDirection="row"
        alignItems="center"
        gap={2}
        borderStyle={isGraphicBand ? 'round' : undefined}
        borderColor={isGraphicBand ? (mood ?? pal.surfaces[3]) : undefined}
        paddingLeft={isGraphicBand ? 1 : 0}
        paddingRight={isGraphicBand ? 1 : 0}
      >
        {eq}
        <Text color={pal.accent} bold>
          SYNTHWAVE
        </Text>
        <Text color={pal.second}>⏱ {elapsed}</Text>
        <Text color={pal.third}>
          ⚡ {count} {count === 1 ? 'tool' : 'tools'}
        </Text>
        {working ? <Text color={mood}>{`● working${turnSeconds >= 10 ? ` ${formatSeconds(turnSeconds)}` : ''}`}</Text> : <Text dimColor>○ idle</Text>}
        {git !== null && git.state === 'repo' && git.repo !== '' && <Text color={pal.third}>{`◆ ${git.repo}`}</Text>}
        {git !== null && git.state === 'repo' && (git.worktree !== null || git.branch !== '') && (
          <Text color={pal.second}>
            {git.worktree !== null ? `⑂ ${git.worktree}` : `⎇ ${git.branch}`}
          </Text>
        )}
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
