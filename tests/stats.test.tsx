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

test('the timeline records each turn and opens it to show what it did', async ($, on) => {
  let clock = 0
  on('clock.now', () => ({ value: (clock += 20000) }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: {} }))
  on('ui.log', () => ({ value: undefined }))

  await $.turn.start({ text: 'go', turnId: 't1' })
  await $.tool.call({ tool: 'Write', file_path: '/proj/src/app.ts', content: 'x' })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await $.tool.call({ tool: 'Bash', command: 'pwd' })
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /^TIMELINE/ }))?.text).toBe('TIMELINE · 1')
    await ui.press({ key: 'turn-1' })
    expect((await ui.find({ type: 'Text', text: /^TURN 1/ }))?.text).toMatch(/^TURN 1 · \d+s · 3 tool calls$/)
    expect((await ui.find({ type: 'Text', text: /^SHELL/ }))?.text).toBe('SHELL 2  ')
    expect((await ui.find({ type: 'Text', text: /app\.ts/ }))?.text).toBe('◆ app.ts')
    await ui.press({ key: 'turn-1' })
    expect(await ui.find({ type: 'Text', text: /^TURN 1/ })).toBeUndefined()
    await ui.unmount()
  }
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
