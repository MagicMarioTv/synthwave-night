import { expect, test } from 'claude-code/testing'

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
    expect((await ui.find({ type: 'Text', text: /FILES EDITED/ }))?.text).toBe('FILES EDITED · 1')
    expect((await ui.find({ type: 'Text', text: /app\.ts/ }))?.text).toBe('◆ app.ts ×2')
    expect((await ui.find({ type: 'Text', text: /No finished turns/ }))?.text).toBe('No finished turns yet.')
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
    expect((await ui.find({ type: 'Text', text: /^Cost/ }))?.text).toContain('$1.50')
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
  const tile = await ui.find({ type: 'Svg' })
  expect(tile?.props.alt).toBe('Browser logo')
  await ui.unmount()
})
