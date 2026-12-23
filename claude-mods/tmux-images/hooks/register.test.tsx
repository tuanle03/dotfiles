import type { On, OnScreen } from 'claude-code'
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

const CASES = [
  ['in tmux', '/tmp/tmux,1,0', 1, ['new-pane']],
  ['in a tmux without floating panes', '/tmp/tmux,1,0', 1, ['new-pane', 'new-window']],
  ['outside tmux', undefined, 0, []],
] as const

for (const [name, tmux, count, opened] of CASES) {
  test(`a folded group draws ${count} picture ${name}`, async ($, on) => {
    const ran: (readonly string[])[] = []
    on('env.get', (_, e) => ({ value: e.name === 'TMUX' ? tmux : '/data' }))
    on('process.run', (_, e) => {
      ran.push(e.argv)
      const isUnknown = e.argv[1] === 'new-pane' && opened.length > 1

      return { value: { exitCode: isUnknown ? 1 : 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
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
    expect(ran.filter(argv => argv[0] === 'tmux').map(argv => argv[1])).toEqual([...opened])
  })
}

// Every engine call the module makes, in tmux; `ran` collects the files given to bin/thumb.
function engine(on: On, ran: string[] = []) {
  on('env.get', (_, e) => ({ value: e.name === 'TMUX' ? '/tmp/s,1,0' : '/data' }))
  on('process.run', (_, e) => {
    ran.push(e.argv[1]!)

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
}

// 26 x 6 cells a picture; this screen has room for two.
const viewport = { columns: 80, rows: 40, isFullscreen: true }
const group = (id: string, onScreen: OnScreen | null) => ({
  ...GROUP,
  requestId: id,
  viewport,
  props: { ...GROUP.props, onScreen, calls: [{ ...GROUP.props.calls[0], tool_use_id: id }] },
})
const SEEN = { first: 0, last: 7, of: 8 }

test('pictures made at the same moment do not share a file', async ($, on) => {
  const ran: string[] = []
  engine(on, ran)
  const calls = ['s1', 's2', 's3'].map(id => ({ ...GROUP.props.calls[0], tool_use_id: id }))
  const ui = await $.ui.mount({ ...GROUP, requestId: 's', props: { ...GROUP.props, calls } })
  await ui.find({ type: 'Image' })
  await ui.unmount()
  expect(ran.length).toBe(3)
  expect(new Set(ran).size).toBe(3)
})

test('draws the pictures on the screen while tmux has room for their cells', async ($, on) => {
  engine(on)
  const isDrawn = async (id: string, onScreen: OnScreen | null) => {
    const ui = await $.ui.mount(group(id, onScreen))
    const image = await ui.find({ type: 'Image' })
    const waiting = await ui.find({ type: 'Text', text: /bấm để xem/ })
    await ui.unmount()
    expect(Boolean(image)).toBe(!waiting)

    return Boolean(image)
  }
  expect(await isDrawn('a', null)).toBe(false)
  expect(await isDrawn('a', { first: 6, last: 7, of: 8 })).toBe(false)
  expect(await isDrawn('a', SEEN)).toBe(true)
  expect(await isDrawn('b', SEEN)).toBe(true)
  expect(await isDrawn('c', SEEN)).toBe(false)
  expect(await isDrawn('a', SEEN)).toBe(true)
  expect(await isDrawn('b', null)).toBe(false)
  expect(await isDrawn('c', SEEN)).toBe(true)
})

test('a new prompt gives back the room of messages that are gone', async ($, on) => {
  engine(on)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  for (const id of ['gone1', 'gone2']) await (await $.ui.mount(group(id, SEEN))).unmount()
  const before = await $.ui.mount(group('late', SEEN))
  expect(await before.find({ type: 'Image' })).toBeFalsy()
  await before.unmount()
  await $.prompt.submit({ text: 'tiếp', wait: true, origin: { kind: 'composer' } })
  const after = await $.ui.mount(group('late', SEEN))
  expect(await after.find({ type: 'Image' })).toBeTruthy()
  await after.unmount()
})
