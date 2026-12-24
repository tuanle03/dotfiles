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
  ['in tmux', '/tmp/tmux,1,0', 1, ['new-window']],
  ['outside tmux', undefined, 0, []],
] as const

for (const [name, tmux, count, opened] of CASES) {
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

// 20 x 5 cells a picture; this screen has room for two.
const viewport = { columns: 60, rows: 35, isFullscreen: true }
const group = (id: string, onScreen: OnScreen | null) => ({
  ...GROUP,
  requestId: id,
  viewport,
  props: { ...GROUP.props, onScreen, calls: [{ ...GROUP.props.calls[0], tool_use_id: id }] },
})
const SEEN = { first: 0, last: 6, of: 7 }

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
  const look = async (id: string, onScreen: OnScreen | null) => {
    const ui = await $.ui.mount(group(id, onScreen))
    const image = await ui.find({ type: 'Image' })
    const box = await ui.find({ type: 'Text', text: /bấm để xem/ })
    await ui.unmount()

    return image ? 'picture' : box ? 'box' : 'cut'
  }
  expect(await look('a', null)).toBe('cut')
  expect(await look('a', { first: 4, last: 6, of: 7 })).toBe('cut')
  expect(await look('a', { first: 0, last: 5, of: 7 })).toBe('cut')
  expect(await look('a', { first: 2, last: 6, of: 7 })).toBe('picture')
  expect(await look('b', SEEN)).toBe('picture')
  expect(await look('c', SEEN)).toBe('box')
  expect(await look('a', SEEN)).toBe('picture')
  expect(await look('b', null)).toBe('cut')
  expect(await look('c', SEEN)).toBe('picture')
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
