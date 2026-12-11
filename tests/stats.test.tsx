import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'synthwave-night',
  component: 'Pane',
  requestId: 'synthwave-stats',
  props: {
    title: 'Synthwave stats',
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
