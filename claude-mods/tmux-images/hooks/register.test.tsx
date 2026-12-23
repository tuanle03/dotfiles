import { expect, test } from 'claude-code/testing'

import { findPictures, fit, pngSize } from './pictures'

// A PNG of 560x317 with no pixels in it: enough for its size to be read.
const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAjAAAAE9CAYAAAAVh1gsAAAAAElFTkSuQmCC'
const SHOT = [{ type: 'text', text: 'ok' }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } }]

const GROUP = {
  plugin: 'tmux-images',
  surface: 'terminal',
  component: 'ToolGroup',
  requestId: 'g1',
  props: {
    calls: [{ tool_use_id: 't1', tool: 'mcp__x__shot', input: {}, isRunning: false, isErrored: false, isInterrupted: false, output: SHOT }],
    isActive: false,
    isExpanded: false,
  },
} as const

test('finds the pictures Read and MCP tools keep', () => {
  expect(findPictures(SHOT, 't1')).toEqual([{ id: 't1:1', base64: 'AAAA' }])
  expect(findPictures({ type: 'image', file: { base64: 'BBBB' } }, 't2')).toEqual([{ id: 't2:0', base64: 'BBBB' }])
  expect(findPictures({ stdout: 'x' }, 't3')).toEqual([])
  expect(findPictures(undefined)).toEqual([])
})

test('a picture keeps its proportions in the box it is given', () => {
  expect(pngSize(PNG)).toEqual({ width: 560, height: 317 })
  expect(pngSize('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBD')).toBe(null)
  expect(fit({ width: 560, height: 317 }, 34, 12)).toEqual({ rows: 8, columns: 34 })
  expect(fit({ width: 560, height: 317 }, 122, 66)).toEqual({ rows: 30, columns: 122 })
  expect(fit({ width: 300, height: 1200 }, 34, 12)).toEqual({ rows: 12, columns: 7 })
})

for (const [name, tmux, count] of [['in tmux', '/tmp/tmux,1,0', 1], ['outside tmux', undefined, 0]] as const) {
  test(`a folded group draws ${count} picture ${name}`, async ($, on) => {
    const ran: (readonly string[])[] = []
    on('env.get', (_, e) => ({ value: e.name === 'TMUX' ? tmux : '/data' }))
    on('process.run', (_, e) => {
      ran.push(e.argv)

      return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    })
    on('fs.write', () => ({ value: undefined }))
    on('fs.remove', () => ({ value: undefined }))
    on('fs.read', () => ({ value: { base64: PNG } }))
    on('clock.now', () => ({ value: 1 }))
    on('ui.render', ($, e) => {
      const { Text } = $.ui.resolve(e)

      return <Text>engine row</Text>
    })
    const ui = await $.ui.mount(GROUP)
    expect((await ui.find({ type: 'Text', text: /engine row/ }))?.text).toBe('engine row')
    expect((await ui.find({ type: 'Image' })) ? 1 : 0).toBe(count)
    if (count) await ui.press({ key: 't1:1' })
    await ui.unmount()
    const views = ran.filter(argv => argv[0] === 'tmux')
    expect(views.length).toBe(count)
    if (count) expect(views[0]!.slice(0, 2)).toEqual(['tmux', 'new-window'])
  })
}
