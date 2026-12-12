import { expect, test } from 'claude-code/testing'
import Arrange from '../hooks/arrange'

const PANE = {
  plugin: 'synthwave-night',
  component: 'Pane',
  requestId: 'synthwave-stats',
  props: {
    title: 'Synthwave session',
    isFocused: false,
    bodyColumns: 40,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

test('the pane counts tool calls by type and lists edited files, on every surface', async ($, on) => {
  on('command.register', () => ({ value: { command: 'synthwave-stats' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'theme' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await $.tool.call({ tool: 'Bash', command: 'pwd' })
  await $.tool.call({ tool: 'Write', file_path: '/proj/src/app.ts', content: 'x' })
  await $.tool.call({ tool: 'Write', file_path: '/proj/src/app.ts', content: 'y' })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })

    expect((await ui.find({ type: 'Text', text: /TOOL CALLS/ }))?.text).toBe('TOOL CALLS · 4')
    expect((await ui.find({ type: 'Text', text: /FILES EDITED/ }))?.text).toBe('▾ FILES EDITED · 1')
    expect((await ui.find({ type: 'Text', text: /app\.ts/ }))?.text).toBe('◆ app.ts ×2')
    expect(await ui.find({ type: 'Text', text: /TURN TIMES|No finished turns/ })).toBeUndefined()
    await ui.unmount()
  }
})

test('an empty session shows the empty states', async $ => {
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  expect((await ui.find({ type: 'Text', text: /No tool calls/ }))?.text).toBe('No tool calls yet.')
  expect((await ui.find({ type: 'Text', text: /No files/ }))?.text).toBe('No files edited yet.')
  await ui.unmount()
})

test('the session sections show context, usage and connectors, but no environment, on every surface', async ($, on) => {
  on('command.register', () => ({ value: { command: 'synthwave-stats' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      rateLimits: [{ kind: 'five_hour', percentUsed: 34 }],
      cost: { usd: 1.5 },
      context: {
        tokens: 184000,
        window: 400000,
        breakdown: {
          categories: [
            { id: 'messages', name: 'Messages', tokens: 78200, color: 'x', isDeferred: false, kind: 'used' },
            { id: 'mcp_tools', name: 'MCP tools', tokens: 53600, color: 'x', isDeferred: false, kind: 'used' },
            { id: 'mcp_tools_deferred', name: 'MCP tools (deferred)', tokens: 847200, color: 'x', isDeferred: true, kind: 'used' },
          ],
          totalTokens: 184000,
          maxTokens: 400000,
          rawMaxTokens: 400000,
          autocompactSource: 'model-default',
          percentage: 46,
          gridRows: [],
          model: 'claude-opus-5-5',
          modelLabel: 'Opus 5.5',
          memoryFiles: [{ path: 'MEMORY.md', type: 'user', tokens: 219 }],
          mcpTools: [],
          agents: [],
          isAutoCompactEnabled: true,
          autoCompactThreshold: 400000,
          apiUsage: null,
        },
      },
    },
  }))
  on('state.get', { plugin: 'engine', key: 'servers' }, () => ({
    value: {
      value: [
        { name: 'Slack', scope: 'user', state: 'connected' },
        { name: 'Notion', scope: 'user', state: 'needs-auth' },
        { name: 'claude.ai WordPress', scope: 'claudeai', state: 'needs-auth' },
        { name: 'plugin:productivity:slack', scope: 'dynamic', state: 'needs-auth' },
      ],
      version: 1,
    },
  }))

  const ran: string[] = []
  const toasts: string[] = []
  on('command.run', { command: 'mcp' }, (_, e) => {
    ran.push(e.command)
    return { text: '' }
  })
  on('ui.toast', (_, e) => {
    toasts.push(String(e.text))
    return { value: undefined }
  })

  await $.command.run({
    command: 'synthwave-stats',
    args: '',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 80 },
  })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })

    expect((await ui.find({ type: 'Text', text: /% used  /}))?.text).toBe('46% used  184.0K / 400.0K')
    expect((await ui.find({ type: 'Text', text: /Messages/ }))?.text).toContain('78.2K')
    expect((await ui.find({ type: 'Text', text: /to reconnect/ }))?.text).toBe('▸ ▲ 2 to reconnect')
    expect(await ui.find({ type: 'Text', text: /Notion/ })).toBeUndefined()
    await ui.press({ key: 'connectors-needs-auth' })
    expect((await ui.find({ type: 'Text', text: /to reconnect/ }))?.text).toBe('▾ ▲ 2 to reconnect')
    expect((await ui.find({ type: 'Text', text: /TO RECONNECT/ }))?.text).toBe(' · TO RECONNECT · 2')
    expect((await ui.find({ type: 'Text', text: /^Notion$/ }))?.text).toBe('Notion')
    expect((await ui.find({ type: 'Text', text: /Local MCP server/ }))?.text).toBe('Local MCP server · user')
    expect(await ui.find({ type: 'Text', text: /Sign-in expired/ })).toBeUndefined()
    expect((await ui.find({ type: 'Link' }))?.props.href).toBe('https://claude.ai/settings/connectors')
    if (surface === 'terminal') {
      expect((await ui.find({ type: 'Button', key: 'reconnect-Notion' }))?.props.label).toBe('Reconnect')
      ran.length = 0
      await ui.press({ key: 'reconnect-Notion' })
      expect(ran).toEqual(['mcp'])
      expect(toasts.at(-1)).toBe('Opening /mcp to reconnect Notion…')
    } else {
      expect(await ui.find({ type: 'Button', key: 'reconnect-Notion' })).toBeUndefined()
      expect((await ui.find({ type: 'Text', text: /Sign in from a terminal/ }))?.text).toBe(' Sign in from a terminal ')
    }
    expect(await ui.find({ type: 'Text', text: /Slack/ })).toBeUndefined()
    await ui.press({ key: 'connectors-close' })
    expect(await ui.find({ type: 'Text', text: /^Notion$/ })).toBeUndefined()
    await ui.press({ key: 'connectors-copy' })
    expect((await ui.find({ type: 'Text', text: /PLUGIN COPIES/ }))?.text).toBe(' · PLUGIN COPIES · 1')
    expect((await ui.find({ type: 'Text', text: /from the productivity plugin/ }))?.text).toBe('MCP server · from the productivity plugin')
    await ui.press({ key: 'connectors-copy' })
    await ui.press({ key: 'connectors-connected' })
    expect((await ui.find({ type: 'Text', text: /^Slack$/ }))?.text).toBe('Slack')
    await ui.press({ key: 'connectors-connected' })
    expect(await ui.find({ type: 'Text', text: /^Slack$/ })).toBeUndefined()
    // A Max or Pro plan reports its five-hour window: no dollars are charged.
    expect((await ui.find({ type: 'Text', text: /^Cost/ }))?.text).toContain('Included in your plan')
    expect(await ui.find({ type: 'Text', text: /\$1\.50/ })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: /ENVIRONMENT|^Folder|^Model|^Platform/ })).toBeUndefined()
    await ui.unmount()
  }
})

test('the background block lists a backgrounded shell and a running agent, and drops a stopped task', async ($, on) => {
  on('command.register', () => ({ value: { command: 'synthwave-stats' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('agent.list', () => ({
    value: [
      { id: 'a1', description: 'Review the diff', type: 'general-purpose', status: 'running', kind: 'local_agent', taskStatus: 'running', label: '', startTime: 0, cwd: '/', tokenCount: 0, tokenSamples: [], hasRow: true },
    ],
  }))
  on('tool.call', (_, e) =>
    e.tool === 'Bash'
      ? { result: { stdout: '', stderr: '', interrupted: false, backgroundTaskId: 'b7' } }
      : { result: { message: 'stopped' } },
  )

  on('ui.log', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1000 }))
  await $.tool.call({ tool: 'Bash', command: 'npm run dev', description: 'Start the dev server', run_in_background: true })
  await $.command.run({
    command: 'synthwave-stats',
    args: '',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 80 },
  })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /BACKGROUND/ }))?.text).toBe('BACKGROUND · 2')
    expect((await ui.find({ type: 'Button', text: /Start the dev server/ }))?.text).toContain('▸ ⌁ SHELL Start the dev server · running')
    expect(await ui.find({ type: 'Text', text: /npm run dev/ })).toBeUndefined()
    expect((await ui.find({ type: 'Button', text: /Review the diff/ }))?.text).toContain('▸ ◈ SUBAGENT Review the diff')
    await ui.press({ key: 'task-b7' })
    expect((await ui.find({ type: 'Text', text: /^npm run dev$/ }))?.text).toBe('npm run dev')
    expect((await ui.find({ type: 'Text', text: /^Running/ }))?.text).toMatch(/^Running {3}\d/)
    await ui.press({ key: 'task-b7' })
    expect(await ui.find({ type: 'Text', text: /^npm run dev$/ })).toBeUndefined()
    await ui.unmount()
  }

  await $.tool.call({ tool: 'TaskStop', task_id: 'b7' })

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /BACKGROUND/ }))?.text).toBe('BACKGROUND · 1')
  expect(await ui.find({ type: 'Text', text: /Start the dev server/ })).toBeUndefined()
  await ui.unmount()
})

test('the connector popup draws a kept logo, and a letter tile where there is none', async ($, on) => {
  const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
  on('ui.log', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1000 }))
  on('command.register', () => ({ value: { command: 'synthwave-stats' } }))
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'theme' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', () => ({ value: { 'slack.com': { png: PIXEL, checkedAt: 1000 } } }))
  on('store.set', () => ({ value: undefined }))
  on('state.get', { plugin: 'engine', key: 'servers' }, () => ({
    value: {
      value: [
        { name: 'claude.ai Slack', scope: 'claudeai', state: 'connected' },
        { name: 'Browser', scope: 'local', state: 'connected' },
      ],
      version: 1,
    },
  }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'connectors-connected' })
  const image = await ui.find({ type: 'Image' })
  expect(image?.props.alt).toBe('Slack logo')
  const tiles = (await ui.findAll({ type: 'Svg' })).map(n => n.props.alt)
  expect(tiles).toContain('Browser logo')
  await ui.unmount()
})

test('the palette command switches colors, backdrop and pane accents, and keeps the choice', async ($, on) => {
  const looks: { tint: unknown }[] = []
  const kept: unknown[] = []
  on('command.register', () => ({ value: { command: 'x' } }))
  on('theme.set', (_, e) => {
    const glass = e.backdrop?.glass
    looks.push({ tint: glass === false ? undefined : glass?.tint })
    return { value: { isDrawn: true, requestId: 'theme' } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', (_, e) => {
    kept.push(e)
    return { value: undefined }
  })
  on('clock.now', () => ({ value: 1000 }))
  on('clock.every', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(looks.at(-1)?.tint).toBe('#120a24')

  const run = (args: string) =>
    $.command.run({ command: 'synthwave-palette', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
  expect((await run('')).text).toContain('● night')
  expect((await run('vapor')).text).toBe('No palette "vapor". Choose night, miami, outrun, cyber.')
  expect((await run('miami')).text).toBe('Palette set to Miami. It stays for new sessions too.')
  expect(looks.at(-1)?.tint).toBe('#0d1530')
  expect(JSON.stringify(kept.at(-1))).toContain('miami')

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /^TOOL CALLS/ }))?.props.color).toBe('#00e5ff')
  await ui.unmount()
})

test('the git section shows the branch, changed files and a file diff', async ($, on) => {
  on('store.set', () => ({ value: undefined }))
  const STATUS = [
    '# branch.oid 1234567',
    '# branch.head main',
    '# branch.upstream origin/main',
    '# branch.ab +2 -1',
    '1 .M N... 100644 100644 100644 aaa bbb src/app.ts',
    '1 A. N... 000000 100644 100644 000 ccc docs/new guide.md',
    '? notes.txt',
    '',
  ].join('\n')
  const DIFF = ['diff --git a/src/app.ts b/src/app.ts', '--- a/src/app.ts', '+++ b/src/app.ts', '@@ -1,2 +1,2 @@', ' keep', '-old line', '+new line', ''].join('\n')
  const ran: string[] = []
  on('command.register', () => ({ value: { command: 'x' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.log', () => ({ value: undefined }))
  on('process.run', (_, e) => {
    const args = e.argv.slice(3).join(' ')
    ran.push(args)
    const out = (stdout: string) => ({ value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
    if (args.startsWith('status')) {
      return out(STATUS)
    }
    if (args.startsWith('diff --numstat')) {
      return out('3\t1\tsrc/app.ts\n12\t0\tdocs/new guide.md\n')
    }
    if (args === 'diff HEAD -- src/app.ts') {
      return out(DIFF)
    }
    if (args === 'diff HEAD -- docs/new guide.md') {
      return out(['@@ -0,0 +1,12 @@', ...Array.from({ length: 12 }, (_, i) => `+line ${i + 1}`), ''].join('\n'))
    }
    return out('')
  })

  await $.command.run({ command: 'synthwave-stats', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Button', key: 'git-fold' }))?.text).toBe('▾ GIT · 3 changed')
    expect((await ui.find({ type: 'Text', text: /⎇/ }))?.text).toBe('⎇ main → origin/main ↑2 ↓1')
    expect((await ui.find({ type: 'Text', text: /across/ }))?.text).toBe('+15 −1 across 3 files')
    expect((await ui.find({ type: 'Button', key: 'git-src/app.ts' }))?.text).toBe('▸ M app.ts  src/  +3 −1')
    expect((await ui.find({ type: 'Button', key: 'git-docs/new guide.md' }))?.text).toBe('▸ A new guide.md  docs/  +12 −0')
    expect((await ui.find({ type: 'Button', key: 'git-notes.txt' }))?.text).toBe('▸ ? notes.txt')

    await ui.press({ key: 'git-src/app.ts' })
    expect((await ui.find({ type: 'Text', text: /^MODIFIED/ }))?.text).toBe('MODIFIED · src/app.ts')
    expect((await ui.find({ type: 'Text', text: /^\+new/ }))?.props.color).toBe('#3cf2a0')
    expect((await ui.find({ type: 'Text', text: /^-old/ }))?.props.color).toBe('#ff4d6d')
    expect(await ui.find({ type: 'Text', text: /^\+\+\+/ })).toBeUndefined()
    expect(await ui.find({ type: 'Button', key: 'git-diff-more' })).toBeUndefined()
    await ui.press({ key: 'git-src/app.ts' })
    await ui.press({ key: 'git-docs/new guide.md' })
    expect((await ui.findAll({ type: 'Text', text: /^\+line / })).length).toBe(7)
    expect((await ui.find({ type: 'Button', key: 'git-diff-more' }))?.text).toBe('▸ Show 5 more lines')
    await ui.press({ key: 'git-diff-more' })
    expect((await ui.findAll({ type: 'Text', text: /^\+line / })).length).toBe(12)
    expect((await ui.find({ type: 'Button', key: 'git-diff-more' }))?.text).toBe('▾ Show less')
    await ui.press({ key: 'git-diff-more' })
    expect((await ui.findAll({ type: 'Text', text: /^\+line / })).length).toBe(7)
    await ui.press({ key: 'git-docs/new guide.md' })
    expect(await ui.find({ type: 'Text', text: /^MODIFIED/ })).toBeUndefined()
    await ui.press({ key: 'git-fold' })
    expect((await ui.find({ type: 'Button', key: 'git-fold' }))?.text).toBe('▸ GIT · 3 changed')
    expect(await ui.find({ type: 'Text', text: /⎇/ })).toBeUndefined()
    expect(await ui.find({ type: 'Button', key: 'git-src/app.ts' })).toBeUndefined()
    await ui.press({ key: 'git-fold' })
    expect((await ui.find({ type: 'Text', text: /⎇/ }))?.text).toBe('⎇ main → origin/main ↑2 ↓1')
    await ui.unmount()
  }
  expect(ran).toContain('diff HEAD -- src/app.ts')
})

test('the git section says so outside a repository', async ($, on) => {
  on('command.register', () => ({ value: { command: 'x' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.log', () => ({ value: undefined }))
  on('process.run', () => ({
    value: { exitCode: 128, stdout: '', stderr: 'fatal: not a git repository (or any of the parent directories): .git', isStdoutTruncated: false, isStderrTruncated: false },
  }))
  await $.command.run({ command: 'synthwave-stats', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /^Not a git/ }))?.text).toBe('Not a git repository.')
  await ui.unmount()
})

test('the status band shows the repository and the worktree or branch', async ($, on) => {
  let where = '/code/sample\n/code/sample/.git\n/code/sample/.git\n'
  on('command.register', () => ({ value: { command: 'x' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.log', () => ({ value: undefined }))
  on('process.run', (_, e) => {
    const args = e.argv.slice(3).join(' ')
    const stdout = args.startsWith('status') ? '# branch.head main\n' : args.startsWith('rev-parse') ? where : ''
    return { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  const BAND = { plugin: 'synthwave-night', component: 'AbovePrompt', props: { isWorking: false, hasSurvey: false } } as never
  const open = () => $.command.run({ command: 'synthwave-stats', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })

  await open()
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...(BAND as object), surface } as never)
    expect((await ui.find({ type: 'Text', text: /^◆/ }))?.text).toBe('◆ sample')
    expect((await ui.find({ type: 'Text', text: /^⎇/ }))?.text).toBe('⎇ main')
    await ui.unmount()
  }

  where = '/code/sample/.claude/worktrees/worktree-sample\n/code/sample/.git/worktrees/worktree-sample\n/code/sample/.git\n'
  await open()
  const ui = await $.ui.mount({ ...(BAND as object), surface: 'desktop' } as never)
  expect((await ui.find({ type: 'Text', text: /^◆/ }))?.text).toBe('◆ sample')
  expect((await ui.find({ type: 'Text', text: /^⑂/ }))?.text).toBe('⑂ worktree-sample')
  await ui.unmount()
})

test('the pane palette picker switches palettes with one click', async ($, on) => {
  const tints: unknown[] = []
  const kept: string[] = []
  on('theme.set', (_, e) => {
    const glass = e.backdrop?.glass
    tints.push(glass === false ? undefined : glass?.tint)
    return { value: { isDrawn: true, requestId: 'theme' } }
  })
  on('store.set', (_, e) => {
    kept.push(JSON.stringify(e))
    return { value: undefined }
  })
  on('ui.log', () => ({ value: undefined }))

  const desk = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const alts = (await desk.findAll({ type: 'Svg' })).map(n => n.props.alt)
  expect(alts).toContain('Synthwave night palette, in use')
  expect(alts).toContain('Outrun red palette')
  await desk.press({ key: 'palette-outrun' })
  expect(tints.at(-1)).toBe('#140608')
  expect(kept.at(-1)).toContain('outrun')
  const after = (await desk.findAll({ type: 'Svg' })).map(n => n.props.alt)
  expect(after).toContain('Outrun red palette, in use')
  await desk.unmount()

  const term = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await term.find({ type: 'Button', key: 'palette-outrun' }))?.text).toBe('◉ ██████ Outrun red')
  expect((await term.find({ type: 'Button', key: 'palette-cyber' }))?.text).toBe('○ ██████ Cyber teal')
  await term.press({ key: 'palette-cyber' })
  expect(tints.at(-1)).toBe('#04121a')
  await term.unmount()
})

// The order the pane's section headings come in, by the words they start with.
const HEADS = /^(▾ )?(PALETTE|BACKGROUND|▸ GIT|▾ GIT|GIT|CONTEXT|CONNECTORS|TOOL CALLS|FILES EDITED|TURN TIMES)/
async function headings(ui: { findAll: (q: object) => Promise<{ text?: string }[]> }): Promise<string[]> {
  return (await ui.findAll({ type: 'Text', text: HEADS })).map(n => (n.text ?? '').replace(/^[▾▸] /, '').split(' ')[0] ?? '')
}

test('the pane draws its sections in the arranged order, and Reset puts them back', async ($, on) => {
  const kept: unknown[] = []
  on('store.set', (_, e) => {
    kept.push(e)
    return { value: undefined }
  })
  on('ui.log', () => ({ value: undefined }))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const before = await headings(ui)
  expect(before.indexOf('PALETTE')).toBeLessThan(before.indexOf('TOOL'))

  await ui.press({ key: 'arrange' })
  expect(await ui.find({ type: 'Client', key: 'arrange-list' })).toBeDefined()
  // Drag Tool calls (row 7) to the top.
  await ui.pointer({ type: 'down', x: 2, y: 7, button: 'left' })
  await ui.pointer({ type: 'move', x: 2, y: 3, button: 'left' })
  await ui.pointer({ type: 'move', x: 2, y: -2, button: 'left' })
  await ui.pointer({ type: 'up', x: 2, y: -2, button: 'left' })
  expect((await headings(ui))[0]).toBe('TOOL')
  // A post naming unknown sections keeps only the known ones.
  await ui.post({ order: ['tools', 'palette', 'nonsense'] })
  const after = await headings(ui)
  expect(after[0]).toBe('TOOL')
  expect(after[1]).toBe('PALETTE')
  expect(after).toContain('CONNECTORS')
  expect(JSON.stringify(kept.at(-1))).toContain('tools')
  expect(JSON.stringify(kept.at(-1))).not.toContain('nonsense')

  await ui.press({ key: 'arrange-reset' })
  expect((await headings(ui))[0]).toBe('PALETTE')
  await ui.unmount()
})

test('without a drag region the pane offers arrows to move a section', async ($, on) => {
  on('store.set', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  const ui = await $.ui.mount({ ...PANE, surface: 'mobile' })
  await ui.press({ key: 'arrange' })
  expect(await ui.find({ type: 'Client' })).toBeUndefined()
  await ui.press({ key: 'down-palette' })
  await ui.press({ key: 'arrange' })
  const order = await headings(ui)
  expect(order.indexOf('BACKGROUND')).toBeLessThan(order.indexOf('PALETTE'))
  await ui.unmount()
})

test('a saved order comes back in a new session', async ($, on) => {
  on('store.get', (_, e) => ({ value: (e as { key?: string }).key === 'sectionOrder' ? ['turns', 'files', 'git'] : undefined }))
  on('store.set', () => ({ value: undefined }))
  on('store.delete', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'x' } }))
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'theme' } }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('process.run', () => ({ value: { exitCode: 128, stdout: '', stderr: 'fatal: not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('clock.now', () => ({ value: 0 }))
  on('clock.every', () => ({ value: undefined }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const order = await headings(ui)
  // The Turn times section is gone, so its saved place is skipped.
  expect(order[0]).toBe('FILES')
  expect(order[1]).toBe('GIT')
  expect(order).not.toContain('TURN')
  await ui.unmount()
})

test('the drag list moves a row where the pointer lets go', () => {
  type Node = { tag: string; props: Record<string, unknown> }
  const make = (tag: string) => (props: Record<string, unknown>) => ({ tag, props }) as never
  let pointer: (e: object) => void = () => undefined
  const posts: unknown[] = []
  const surface = {
    elements: { Box: make('Box'), Text: make('Text') },
    state: undefined as unknown,
    setState(next: unknown) {
      surface.state = next
    },
    onPointer(fn: (e: object) => void) {
      pointer = fn
      return () => undefined
    },
    onKey() {
      return () => undefined
    },
    post(data: unknown) {
      posts.push(data)
    },
  }
  const props = { order: ['palette', 'git', 'context'], labels: { palette: 'Palette', git: 'Git', context: 'Context' }, accent: '#ff3ea5', second: '#2de2e6' }
  const draw = () => (Arrange(props as never, surface as never) as unknown as Node).props.children as Node[]
  draw()
  pointer({ type: 'down', button: 'left', x: 1, y: 0 })
  pointer({ type: 'move', button: 'left', x: 1, y: 2.4 })
  const mid = draw().map(n => n.props.children)
  expect(mid).toEqual(['⠿ Git', '⠿ Context', '▶ Palette'])
  pointer({ type: 'up', button: 'left', x: 1, y: 2.4 })
  expect(posts).toEqual([{ order: ['git', 'context', 'palette'] }])
})

test('the files edited heading folds the list away and back', async ($, on) => {
  on('store.set', () => ({ value: undefined }))
  on('tool.call', () => ({ result: {} }))
  await $.tool.call({ tool: 'Edit', file_path: '/src/app.ts', old_string: 'a', new_string: 'b' } as never)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Button', key: 'files-fold' }))?.text).toBe('▾ FILES EDITED · 1')
  expect(await ui.find({ type: 'Text', text: /app\.ts/ })).toBeDefined()
  await ui.press({ key: 'files-fold' })
  expect((await ui.find({ type: 'Button', key: 'files-fold' }))?.text).toBe('▸ FILES EDITED · 1')
  expect(await ui.find({ type: 'Text', text: /app\.ts/ })).toBeUndefined()
  await ui.press({ key: 'files-fold' })
  expect(await ui.find({ type: 'Text', text: /app\.ts/ })).toBeDefined()
  await ui.unmount()
})

const BACKDROP = {
  plugin: 'synthwave-night',
  component: 'Backdrop',
  props: { scene: 'synthwave', plugin: 'synthwave-night', glass: { blur: 14, opacity: 0.5 } },
  surface: 'desktop',
} as never
const DEC_11 = new Date(2026, 11, 11, 20, 0, 0).getTime()
const JUN_11 = new Date(2026, 5, 11, 20, 0, 0).getTime()

async function sceneSource($: { ui: { mount: (x: never) => Promise<{ find: (q: object) => Promise<{ props: Record<string, unknown> } | undefined>; unmount: () => Promise<void> }> } }): Promise<string> {
  const ui = await $.ui.mount(BACKDROP)
  const svg = await ui.find({ type: 'Svg' })
  await ui.unmount()
  return String(svg?.props.source ?? '')
}

test('the dashboard dial reads the seven-day plan limit, and is gone off a subscription', async ($, on) => {
  let limits: { kind: string; percentUsed: number }[] = [
    { kind: 'five_hour', percentUsed: 12 },
    { kind: 'seven_day', percentUsed: 51.4 },
  ]
  on('clock.now', () => ({ value: JUN_11 }))
  on('ui.log', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'x' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('process.run', () => ({ value: { exitCode: 128, stdout: '', stderr: 'fatal: not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('session.measure', () => ({ changed: [] }))
  on('session.usage', () => ({ value: { startedAt: 0, rateLimits: limits, cost: { usd: 1 }, context: { tokens: 1000, window: 400000 } } }))
  const open = () => $.command.run({ command: 'synthwave-stats', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
  expect(await sceneSource($)).not.toContain(' WEEKLY</tspan>')
  await open()
  let src = await sceneSource($)
  expect(src).toContain('>51%<tspan')
  expect(src).not.toContain('TOOLS/MIN')
  limits = [
    { kind: 'five_hour', percentUsed: 12 },
    { kind: 'seven_day', percentUsed: 86 },
  ]
  await open()
  src = await sceneSource($)
  expect(src).toContain('>86%<tspan')
  expect(src).toContain('stroke="#ff4d6d" stroke-width="3.5"')
  // Live readings between refreshes move the dial too.
  await $.session.measure({ context: { tokens: 1000, window: 400000 }, rateLimits: [{ kind: 'seven_day', percentUsed: 90 }] } as never)
  expect(await sceneSource($)).toContain('>90%<tspan')
})

test('the skyline lights a window for each file edited', async ($, on) => {
  on('clock.now', () => ({ value: JUN_11 }))
  on('tool.call', () => ({ result: {} }))
  const lit = (src: string) => (src.match(/width="7" height="8" fill="#(?!2a1d40)[0-9a-f]{6}"\/>/g) ?? []).length
  const before = lit(await sceneSource($))
  await $.tool.call({ tool: 'Edit', file_path: '/a.ts', old_string: 'a', new_string: 'b' } as never)
  await $.tool.call({ tool: 'Edit', file_path: '/b.ts', old_string: 'a', new_string: 'b' } as never)
  await $.tool.call({ tool: 'Edit', file_path: '/a.ts', old_string: 'b', new_string: 'c' } as never)
  const src = await sceneSource($)
  expect(lit(src) - before).toBe(2)
})

test('the seasonal sky follows the calendar and the season command', async ($, on) => {
  let clock = DEC_11
  on('clock.now', () => ({ value: clock }))
  on('store.set', () => ({ value: undefined }))
  expect(await sceneSource($)).toContain('class="fall"')
  clock = JUN_11
  expect(await sceneSource($)).not.toContain('class="fall"')
  const run = (args: string) => $.command.run({ command: 'synthwave-season', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
  expect((await run('fireworks')).text).toBe('Seasonal sky held at fireworks. It stays for new sessions too.')
  expect(await sceneSource($)).toContain('class="burst"')
  expect((await run('off')).text).toBe('Seasonal sky off. It stays for new sessions too.')
  expect(await sceneSource($)).not.toMatch(/class="(fall|burst|bat|rise)"/)
  expect((await run('rain')).text).toBe('No season "rain". Choose auto, off, or one of snow, fireworks, spooky, hearts, petals.')
  clock = DEC_11
  expect((await run('auto')).text).toBe('Seasonal sky following the calendar (snow today). It stays for new sessions too.')
})

test('a redrawn scene carries its animations on from where the clock puts them', async ($, on) => {
  let clock = JUN_11
  on('clock.now', () => ({ value: clock }))
  on('turn.start', (_, e) => ({ turnId: (e as { turnId?: string }).turnId ?? 't1' }))
  await $.turn.start({ text: 'go', turnId: 't1' } as never)
  const first = await sceneSource($)
  clock += 2500
  const second = await sceneSource($)
  const sway = (src: string) => Number(/sway 8s cubic-bezier\([^)]*\) -([\d.]+)s/.exec(src)?.[1])
  expect(Math.abs(sway(second) - sway(first) - 2.5) < 0.001).toBe(true)
})

test('the band glows cool at a turn start and hot after a long turn', async ($, on) => {
  let clock = JUN_11
  on('clock.now', () => ({ value: clock }))
  on('clock.every', () => ({ value: undefined }))
  on('turn.start', (_, e) => ({ turnId: (e as { turnId?: string }).turnId ?? 't1' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'x' } }))
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'theme' } }))
  on('ui.log', () => ({ value: undefined }))
  on('process.run', () => ({ value: { exitCode: 128, stdout: '', stderr: 'fatal: not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.turn.start({ text: 'go', turnId: 't1' } as never)
  const BAND = { plugin: 'synthwave-night', component: 'AbovePrompt', props: { isWorking: true, hasSurvey: false }, surface: 'desktop' } as never
  let ui = await $.ui.mount(BAND)
  expect((await ui.find({ type: 'Box' }))?.props.borderColor).toBe('#2de2e6')
  await ui.unmount()
  clock += 700000
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  ui = await $.ui.mount(BAND)
  expect((await ui.find({ type: 'Box' }))?.props.borderColor).toBe('#ff2a4d')
  expect((await ui.find({ type: 'Text', text: /working/ }))?.text).toBe('● working 11m 40s')
  await ui.unmount()
})

test('the sun sinks toward the horizon as the context window fills toward auto-compact', async ($, on) => {
  let tokens = 0
  on('clock.now', () => ({ value: JUN_11 }))
  on('ui.log', () => ({ value: undefined }))
  on('turn.start', (_, e) => ({ turnId: (e as { turnId?: string }).turnId ?? 't1' }))
  on('turn.complete', () => ({ text: 'done' }))
  on('process.run', () => ({ value: { exitCode: 128, stdout: '', stderr: 'fatal: not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      rateLimits: [],
      context: {
        tokens,
        window: 400000,
        breakdown: {
          categories: [],
          totalTokens: tokens,
          maxTokens: 400000,
          rawMaxTokens: 400000,
          autocompactSource: 'model-default',
          percentage: 0,
          gridRows: [],
          model: 'claude-opus-5-5',
          modelLabel: 'Opus 5.5',
          memoryFiles: [],
          mcpTools: [],
          agents: [],
          isAutoCompactEnabled: true,
          autoCompactThreshold: 300000,
          apiUsage: null,
        },
      },
    },
  }))
  const turn = async () => {
    await $.turn.start({ text: 'go', turnId: 't1' } as never)
    await $.turn.complete({ answer: 'done', durationMs: 1000, isAborted: false, turnId: 't1', reason: 'answer' } as never)
  }
  const drop = (src: string) => Number(/<g transform="translate\(0 (\d+)\)" opacity/.exec(src)?.[1])

  await turn()
  expect(drop(await sceneSource($))).toBe(0)
  // Half way to auto-compact at 300,000 tokens.
  tokens = 150000
  await turn()
  let src = await sceneSource($)
  expect(drop(src)).toBe(125)
  expect(src).not.toContain('stroke="#ff4d6d" stroke-width="3.5"')
  // Near auto-compact the horizon line turns red.
  tokens = 270000
  await turn()
  src = await sceneSource($)
  expect(drop(src)).toBe(225)
  expect(src).toContain('stroke="#ff4d6d" stroke-width="3.5"')
})

test('the session pane opens itself once when a session starts, not again on a reload', async ($, on) => {
  const opens: unknown[] = []
  on('ui.open', (_, e) => {
    opens.push(e)
    return { value: { isPlaced: true } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'x' } }))
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'theme' } }))
  on('clock.every', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('clock.now', () => ({ value: JUN_11 }))
  on('process.run', () => ({ value: { exitCode: 128, stdout: '', stderr: 'fatal: not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(opens).toEqual([{ id: 'synthwave-stats', title: 'Synthwave session' }])
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(opens.length).toBe(1)
})

test('the usage block shows an API cost estimate only for a session billed through the API', async ($, on) => {
  on('ui.log', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'x' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('process.run', () => ({ value: { exitCode: 128, stdout: '', stderr: 'fatal: not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('session.usage', () => ({
    value: { startedAt: 0, rateLimits: [], cost: { usd: 3.49 }, context: { tokens: 1000, window: 400000 } },
  }))
  await $.command.run({ command: 'synthwave-stats', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /^API cost/ }))?.text).toContain('$3.49 est.')
  expect(await ui.find({ type: 'Text', text: /Included in your plan/ })).toBeUndefined()
  await ui.unmount()
})

test('past a full plan window the cost line counts extra usage, and keeps it after the reset', async ($, on) => {
  let reading = { five: 92, cost: 3.49 }
  on('ui.log', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'x' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('process.run', () => ({ value: { exitCode: 128, stdout: '', stderr: 'fatal: not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      rateLimits: [
        { kind: 'five_hour', percentUsed: reading.five },
        { kind: 'seven_day', percentUsed: 40 },
      ],
      cost: { usd: reading.cost },
      context: { tokens: 1000, window: 400000 },
    },
  }))
  const open = () => $.command.run({ command: 'synthwave-stats', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
  const costLine = async () => {
    const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
    const text = (await ui.find({ type: 'Text', text: /^Cost/ }))?.text
    await ui.unmount()
    return text
  }

  await open()
  expect(await costLine()).toContain('Included in your plan')
  // The five-hour window fills at $4.00 of estimated cost.
  reading = { five: 100, cost: 4 }
  await open()
  expect(await costLine()).toContain('Plan limit reached · extra usage ≈ $0.00 est.')
  // Replies keep coming: they are extra usage.
  reading = { five: 100, cost: 4.82 }
  await open()
  expect(await costLine()).toContain('Plan limit reached · extra usage ≈ $0.82 est.')
  // The window resets; the plan covers replies again and the extra stays listed.
  reading = { five: 3, cost: 5.1 }
  await open()
  expect(await costLine()).toContain('Included in your plan · earlier extra usage ≈ $0.82 est.')
})

test('the billboard names the file Claude is editing, then the last one edited', async ($, on) => {
  on('clock.now', () => ({ value: JUN_11 }))
  on('tool.call', () => ({ result: {} }))
  on('turn.start', (_, e) => ({ turnId: (e as { turnId?: string }).turnId ?? 't1' }))
  on('turn.complete', () => ({ text: 'done' }))
  on('ui.log', () => ({ value: undefined }))
  on('process.run', () => ({ value: { exitCode: 128, stdout: '', stderr: 'fatal: not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }))
  expect(await sceneSource($)).toContain('>0 TOOLS SERVED<')

  await $.turn.start({ text: 'go', turnId: 't1' } as never)
  await $.tool.call({ tool: 'Edit', file_path: '/src/a&b <x>.ts', old_string: 'a', new_string: 'b' } as never)
  let src = await sceneSource($)
  expect(src).toContain('>NOW EDITING<')
  expect(src).toContain('>a&amp;b &lt;x&gt;.ts<')

  await $.tool.call({ tool: 'Write', file_path: '/src/components/a-really-long-component-name.tsx', content: '' } as never)
  src = await sceneSource($)
  expect(src).toContain('>a-really…ent-name.tsx<')

  await $.turn.complete({ answer: 'done', durationMs: 1000, isAborted: false, turnId: 't1', reason: 'answer' } as never)
  src = await sceneSource($)
  expect(src).toContain('>LAST EDIT<')
  expect(src).toContain('>a-really…ent-name.tsx<')
})

test('the billboard scrolls the shell command while it runs, then goes back to the file', async ($, on) => {
  let during = ''
  on('clock.now', () => ({ value: JUN_11 }))
  on('ui.log', () => ({ value: undefined }))
  on('process.run', () => ({ value: { exitCode: 128, stdout: '', stderr: 'fatal: not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('turn.start', (_, e) => ({ turnId: (e as { turnId?: string }).turnId ?? 't1' }))
  on('tool.call', async (_, e) => {
    if ((e as { tool: string }).tool === 'Bash') {
      during = await sceneSource($)
    }
    return { result: {} }
  })
  await $.turn.start({ text: 'go', turnId: 't1' } as never)
  await $.tool.call({ tool: 'Edit', file_path: '/src/app.ts', old_string: 'a', new_string: 'b' } as never)
  await $.tool.call({ tool: 'Bash', command: 'npm   test\n  -- --watch=false && echo "<ok>"' } as never)
  expect(during).toContain('>NOW RUNNING<')
  expect(during).toContain('npm test -- --watch=false &amp;&amp; echo &quot;&lt;ok&gt;&quot;')
  expect(during).toContain('class="tick"')
  const after = await sceneSource($)
  expect(after).not.toContain('class="tick"')
  expect(after).toContain('>NOW EDITING<')
  expect(after).toContain('>app.ts<')
})

test('while idle the billboard rotates ads from the session, and while busy it does not', async ($, on) => {
  on('clock.now', () => ({ value: JUN_11 }))
  on('ui.log', () => ({ value: undefined }))
  on('process.run', () => ({ value: { exitCode: 128, stdout: '', stderr: 'fatal: not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('turn.start', (_, e) => ({ turnId: (e as { turnId?: string }).turnId ?? 't1' }))
  on('turn.complete', () => ({ text: 'done' }))
  on('tool.call', () => ({ result: {} }))
  let src = await sceneSource($)
  expect(src).toContain('>0 TOOLS SERVED<')
  expect(src).not.toContain('>LAST EDIT<')
  expect(src).not.toContain('FILES EDITED')

  await $.turn.start({ text: 'go', turnId: 't1' } as never)
  await $.tool.call({ tool: 'Edit', file_path: '/src/app.ts', old_string: 'a', new_string: 'b' } as never)
  await $.tool.call({ tool: 'Read', file_path: '/src/app.ts' } as never)
  src = await sceneSource($)
  expect(src).not.toContain('class="ad"')
  expect(src).toContain('>NOW EDITING<')

  await $.turn.complete({ answer: 'done', durationMs: 1000, isAborted: false, turnId: 't1', reason: 'answer' } as never)
  src = await sceneSource($)
  expect(src).toContain('class="ad"')
  expect(src).toContain('>LAST EDIT<')
  expect(src).toContain('>app.ts<')
  expect(src).toContain('>2 TOOLS SERVED<')
  expect(src).toContain('>1 FILE EDITED<')
  expect(src).toContain('>SYNTHWAVE FM 88.8<')
  // At any moment exactly one ad sits inside its own slot of the loop, in order.
  const loops = [...src.matchAll(/class="ad" style="animation-duration: (\d+)s; animation-delay: -([\d.]+)s"/g)]
  const period = Number(loops[0]?.[1])
  const showing = (later: number) =>
    loops.map(m => (Number(m[2]) + later) % period).flatMap((progress, i) => (progress < 6 ? [i] : []))
  expect(showing(0).length).toBe(1)
  const first = showing(0)[0] ?? -1
  expect(showing(6)).toEqual([(first + 1) % loops.length])
  expect(showing(12)).toEqual([(first + 2) % loops.length])
})

test('the fuel gauge drains with the five-hour window and blinks its low-fuel light near the end', async ($, on) => {
  let used = 40
  on('clock.now', () => ({ value: JUN_11 }))
  on('ui.log', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'x' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('process.run', () => ({ value: { exitCode: 128, stdout: '', stderr: 'fatal: not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('session.usage', () => ({
    value: { startedAt: 0, rateLimits: [{ kind: 'five_hour', percentUsed: used }], cost: { usd: 1 }, context: { tokens: 1000, window: 400000 } },
  }))
  const open = () => $.command.run({ command: 'synthwave-stats', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
  expect(await sceneSource($)).not.toContain('>E</text>')
  await open()
  let src = await sceneSource($)
  expect(src).toContain('>E</text>')
  expect(src).not.toContain('class="lowfuel"')
  used = 90
  await open()
  src = await sceneSource($)
  expect(src).toContain('class="lowfuel"')
})

test('the moon shows its real phase at night and is gone by day', async ($, on) => {
  let when = new Date(2024, 0, 25, 23, 0).getTime()
  on('clock.now', () => ({ value: when }))
  on('ui.log', () => ({ value: undefined }))
  // Full moon on 25 January 2024: the whole disc is lit.
  expect(await sceneSource($)).toMatch(/<circle cx="\d+" cy="\d+" r="22" fill="#f4efff"\/>/)
  // New moon on 11 January 2024: only the dark disc.
  when = new Date(2024, 0, 11, 22, 0).getTime()
  let src = await sceneSource($)
  expect(src).toContain('r="22" fill="#2a1d40"')
  expect(src).not.toMatch(/r="22" fill="#f4efff"|<path d="M\d+ \d+ A22 22[^"]*" fill="#f4efff"/)
  // First quarter on 18 January 2024: half lit, drawn as a path.
  when = new Date(2024, 0, 18, 21, 0).getTime()
  expect(await sceneSource($)).toMatch(/<path d="M\d+ \d+ A22 22 0 0 1 [^"]*" fill="#f4efff"\/>/)
  // Noon: no moon.
  when = new Date(2024, 0, 25, 12, 0).getTime()
  expect(await sceneSource($)).not.toContain('#2a1d40')
})

test('the radio tower blinks always and pulses for a moment after an MCP call', async ($, on) => {
  let when = JUN_11
  on('clock.now', () => ({ value: when }))
  on('ui.log', () => ({ value: undefined }))
  on('process.run', () => ({ value: { exitCode: 128, stdout: '', stderr: 'fatal: not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('tool.call', () => ({ result: {} }))
  let src = await sceneSource($)
  expect(src).toContain('class="beacon"')
  expect(src).not.toContain('class="ping"')
  await $.tool.call({ tool: 'mcp__weather__forecast', city: 'x' } as never)
  when = JUN_11 + 500
  src = await sceneSource($)
  expect(src).toContain('class="ping"')
  expect(src).toContain('animation-delay: -0.50s')
  when = JUN_11 + 5000
  expect(await sceneSource($)).not.toContain('class="ping"')
})

test('a satellite crosses the sky while a web search or fetch runs, and only then', async ($, on) => {
  const seen: string[] = []
  on('clock.now', () => ({ value: JUN_11 }))
  on('ui.log', () => ({ value: undefined }))
  on('process.run', () => ({ value: { exitCode: 128, stdout: '', stderr: 'fatal: not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('tool.call', async () => {
    seen.push(await sceneSource($))
    return { result: {} }
  })
  expect(await sceneSource($)).not.toContain('class="sat"')
  await $.tool.call({ tool: 'WebSearch', query: 'synthwave' } as never)
  await $.tool.call({ tool: 'WebFetch', url: 'https://example.com', prompt: 'x' } as never)
  await $.tool.call({ tool: 'Read', file_path: '/a.ts' } as never)
  expect(seen[0]).toContain('class="sat"')
  expect(seen[1]).toContain('class="sat"')
  expect(seen[2]).not.toContain('class="sat"')
  expect(await sceneSource($)).not.toContain('class="sat"')
})

test('guest stars keep a rare schedule from the clock: a few seconds in view, then long gaps', async ($, on) => {
  let when = JUN_11
  on('clock.now', () => ({ value: when }))
  on('ui.log', () => ({ value: undefined }))
  const src = await sceneSource($)
  for (const id of ['ufo', 'comet', 'birds']) {
    expect(src).toContain(`class="guest-${id}"`)
  }
  // Each guest's loop runs for minutes and it is in view for well under 3% of it.
  const loops = [...src.matchAll(/@keyframes pass-(\w+) \{ 0% \{[^}]*\} [\d.]+% \{[^}]*\} ([\d.]+)% /g)]
  expect(loops.length).toBe(3)
  for (const m of loops) {
    expect(Number(m[2])).toBeLessThan(3)
  }
  const delay = (text: string) => Number(/class="guest-ufo" style="animation-delay: -([\d.]+)s"/.exec(text)?.[1])
  const before = delay(src)
  when = JUN_11 + 10000
  expect(delay(await sceneSource($))).toBe((before + 10) % (13 * 60))
})

test('the aurora ripples after a turn whose last test run passed, and not after a failing one', async ($, on) => {
  let when = JUN_11
  let failing = false
  on('clock.now', () => ({ value: when }))
  on('ui.log', () => ({ value: undefined }))
  on('process.run', () => ({ value: { exitCode: 128, stdout: '', stderr: 'fatal: not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('turn.start', (_, e) => ({ turnId: (e as { turnId?: string }).turnId ?? 't1' }))
  on('turn.complete', () => ({ text: 'done' }))
  on('tool.call', (_, e) => {
    const command = (e as { command?: string }).command ?? ''
    const isTest = command.includes('test')
    return failing && isTest
      ? { result: { stdout: '', stderr: '2 failed', interrupted: false }, isError: true }
      : { result: { stdout: 'ok', stderr: '', interrupted: false } }
  })
  const turn = async (id: string, commands: string[]) => {
    await $.turn.start({ text: 'go', turnId: id } as never)
    for (const command of commands) {
      await $.tool.call({ tool: 'Bash', command } as never)
    }
    await $.turn.complete({ answer: 'done', durationMs: 1000, isAborted: false, turnId: id, reason: 'answer' } as never)
  }

  // No tests run: no aurora.
  await turn('t1', ['ls'])
  expect(await sceneSource($)).not.toContain('class="aurora"')

  // A failing run, then a fix and a passing run: the last run passed, so the aurora shows.
  failing = true
  await $.turn.start({ text: 'go', turnId: 't2' } as never)
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  failing = false
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  await $.turn.complete({ answer: 'done', durationMs: 1000, isAborted: false, turnId: 't2', reason: 'answer' } as never)
  let src = await sceneSource($)
  expect(src).toContain('class="aurora"')
  expect(src).toContain('class="aurora" style="animation-delay: -0.00s"')

  // Thirty seconds on it is still fading in its own time; after ninety it is gone.
  when = JUN_11 + 30000
  expect(await sceneSource($)).toContain('class="aurora" style="animation-delay: -30.00s"')
  when = JUN_11 + 91000
  expect(await sceneSource($)).not.toContain('class="aurora"')

  // A turn whose last test run fails does not light it.
  failing = true
  await turn('t3', ['pytest -q'])
  expect(await sceneSource($)).not.toContain('class="aurora"')
})
