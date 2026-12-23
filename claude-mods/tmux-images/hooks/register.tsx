import type { ElementTable, EngineInterface, OnScreen, Register, RenderViewport } from 'claude-code'

import { findPictures, fit, pngSize } from './pictures'
import type { Picture } from './pictures'

type Drawn = { png: string; width: number; height: number }

const THUMB = { pixels: 364, columns: 26, rows: 8 }
const PER_ROW = 3
const KEPT = 60
// Each step of a scroll writes every cell under a picture again, some 57 bytes a cell.
// With more than 8 bytes for each cell of the screen waiting, tmux throws all of it
// away, pictures included, and the bare cells show as letters. This stays well below.
const SCREEN_PER_PICTURE_CELL = 10

const thumbs = new Map<string, Promise<Drawn | null>>()
const taken = new Map<string, number>() // cells under the pictures of each message on the screen
let isAnyWaiting = false
let made = 0

async function freshName($: EngineInterface) {
  const mine = ++made // taken before any await: many pictures are made at once
  const folder = (await $.env.get('TMPDIR')) ?? '/tmp' // macOS empties it of what a killed session leaves

  return `${folder}/tmux-images-${await $.clock.now()}-${mine}`
}

async function shrink($: EngineInterface, picture: Picture): Promise<Drawn | null> {
  const base = await freshName($)
  const from = `${base}.in`
  const to = `${base}.png`

  try {
    await $.fs.write(from, { base64: picture.base64 })
    const ran = await $.process.run([`${$.plugin.root}/bin/thumb`, from, to, String(THUMB.pixels)], { timeoutMs: 10_000 })
    if (ran.exitCode !== 0) return null
    const { base64: png } = await $.fs.read(to, { as: 'bytes' })
    const size = pngSize(png)

    return size && { png, ...size }
  } catch {
    return null
  } finally {
    await $.fs.remove(from).catch(() => undefined)
    await $.fs.remove(to).catch(() => undefined)
  }
}

function thumbOf($: EngineInterface, picture: Picture) {
  const known = thumbs.get(picture.id)
  if (known) return known
  const thumb = shrink($, picture)
  thumbs.set(picture.id, thumb)
  if (thumbs.size > KEPT) thumbs.delete(thumbs.keys().next().value!)

  return thumb
}

type Shown = { picture: Picture; png: string; columns: number; rows: number; isDrawn: boolean }
type Site = { requestId: string; viewport?: RenderViewport; props: { onScreen?: OnScreen | null } }

/** Thumbnails of the last pictures; none outside tmux, where Claude Code draws its own. */
async function latest($: EngineInterface, site: Site, pictures: Picture[]): Promise<Shown[]> {
  if (pictures.length === 0 || !(await $.env.get('TMUX'))) return []
  const last = pictures.slice(-PER_ROW)
  const all = await Promise.all(last.map(one => thumbOf($, one)))
  const sized = all.flatMap((thumb, index) =>
    thumb ? [{ picture: last[index]!, png: thumb.png, ...fit(thumb, THUMB.columns, THUMB.rows) }] : [],
  )

  return share($, site, sized)
}

/**
 * Says which pictures are drawn: those of messages at least half on the screen, first
 * come, while there is room.
 */
function share($: EngineInterface, { requestId, viewport, props: { onScreen } }: Site, sized: Omit<Shown, 'isDrawn'>[]): Shown[] {
  // Only the fullscreen view says what is on the screen, and only it draws again on a scroll.
  if (!viewport?.isFullscreen) return sized.map(one => ({ ...one, isDrawn: true }))
  const before = taken.get(requestId) ?? 0
  taken.delete(requestId)
  let room = (viewport.columns * viewport.rows) / SCREEN_PER_PICTURE_CELL
  for (const cells of taken.values()) room -= cells
  const isSeen = Boolean(onScreen && (onScreen.last - onScreen.first + 1) * 2 >= onScreen.of)
  let mine = 0
  const shown = sized.map(one => {
    const cells = one.columns * one.rows
    const isDrawn = isSeen && mine + cells <= room
    if (isDrawn) mine += cells
    else if (isSeen) isAnyWaiting = true

    return { ...one, isDrawn }
  })
  if (mine) taken.set(requestId, mine)
  if (mine < before && isAnyWaiting) {
    isAnyWaiting = false
    $.ui.invalidate('ui.render')
  }

  return shown
}

/**
 * The picture itself (bin/view), over the screen; before tmux 3.8, which has no
 * floating panes, in a window of its own. Not in a Pane: an Image that large is more
 * than tmux takes at once, and it drops the picture.
 */
async function enlarge($: EngineInterface, picture: Picture) {
  const file = `${await freshName($)}.view`
  await $.fs.write(file, { base64: picture.base64 })
  const view = [`${$.plugin.root}/bin/view`, file]
  const over = ['-O', '-C', '-T', 'ảnh', '-x', '94%', '-y', '94%', '-X', '3%', '-Y', '3%']
  let ran = await $.process.run(['tmux', 'new-pane', ...over, ...view])
  if (ran.exitCode !== 0) ran = await $.process.run(['tmux', 'new-window', '-n', 'ảnh', ...view])
  if (ran.exitCode !== 0) {
    await $.fs.remove(file).catch(() => undefined)
    $.ui.toast(`Không mở được ảnh: ${ran.stderr.trim()}`)
  }
}

function row($: EngineInterface, { Box, Button, Image, Text }: ElementTable<'terminal'>, shown: Shown[]) {
  return (
    <Box flexDirection="row" gap={1} paddingLeft={2}>
      {shown.map(one => (
        <Button key={one.picture.id} label="Phóng to ảnh" plain onPress={() => enlarge($, one.picture)}>
          {one.isDrawn ? (
            <Image source={{ png: one.png }} columns={one.columns} rows={one.rows} alt="[ảnh]" />
          ) : (
            <Box width={one.columns} height={one.rows} alignItems="center" justifyContent="center" backgroundColor="userMessageBackground">
              <Text dimColor wrap="truncate">
                {one.columns < 12 ? 'ảnh' : 'bấm để xem'}
              </Text>
            </Box>
          )}
        </Button>
      ))}
    </Box>
  )
}

export const register: Register = on => {
  on('ui.render', { component: 'ToolGroup' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || e.props.isExpanded) return next(e)
    const pictures = e.props.calls.flatMap(call => findPictures(call.output, call.tool_use_id))
    const shown = await latest($, e, pictures)
    if (shown.length === 0) return next(e)
    const ui = $.ui.resolve(e)

    return (
      <ui.Box flexDirection="column">
        {await next(e)}
        {row($, ui, shown)}
      </ui.Box>
    )
  })

  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.surface !== 'terminal') return next(e)
    const shown = await latest($, e, findPictures(e.props.output, e.props.tool_use_id))
    if (shown.length === 0) return next(e)
    const ui = $.ui.resolve(e)

    return (
      <ui.Box flexDirection="column">
        {await next(e)}
        {row($, ui, shown)}
      </ui.Box>
    )
  })

  // A message that /clear, a compaction or a rewind took off the screen never says so.
  on('prompt.submit', ($, e, next) => {
    taken.clear()
    $.ui.invalidate('ui.render')

    return next(e)
  })
}
