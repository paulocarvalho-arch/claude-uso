import { expect, test } from 'claude-code/testing'

const AGORA = Date.parse('2026-12-14T02:00:00Z')
const USO = {
  startedAt: AGORA,
  context: { tokens: 160_000, window: 1_000_000, percent: 16 },
  rateLimits: [
    { kind: 'five_hour', percentUsed: 10, resetsAt: '2026-12-14T06:30:00Z' },
    { kind: 'seven_day', percentUsed: 92, resetsAt: '2026-12-16T10:00:00Z' },
  ],
  cost: { usd: 4.09 },
}

const banda = (bodyColumns: number) =>
  ({
    plugin: 'painel-de-uso',
    component: 'AbovePrompt',
    props: {
      hasSurvey: false, isCollapsed: false, isWorking: false,
      maxRows: 10, bodyColumns, scroll: { offset: 0, bodyRows: 10 }, view: {},
    },
  }) as const

test('barras numa linha ou empilhadas, em cada tela', async ($, on) => {
  on('command.register', () => ({ value: { command: 'uso' } }))
  on('session.usage', () => ({ value: USO }))
  on('clock.now', () => ({ value: AGORA }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of ['terminal', 'desktop'] as const) {
    for (const cols of [120, 50]) {
      const ui = await $.ui.mount({ ...banda(cols), surface })
      expect((await ui.find({ type: 'Text', text: /5h/ }))?.text).toBeDefined()
      expect((await ui.find({ type: 'Text', text: /↻4h30min/ }))?.text).toBeDefined()
      expect((await ui.find({ type: 'Text', text: /92%/ }))?.text).toBeDefined()
      expect((await ui.find({ type: 'Text', text: /↻2d8h/ }))?.text).toBeDefined()
      expect((await ui.find({ type: 'Text', text: /ctx/ }))?.text).toBeDefined()
      await ui.unmount()
    }
  }
})
