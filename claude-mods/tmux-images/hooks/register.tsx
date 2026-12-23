import type { EngineInterface, Register } from 'claude-code'

import { findPictures, fit, pngSize } from './pictures'
import type { Picture } from './pictures'

type Drawn = { png: string; width: number; height: number }

const THUMB = { pixels: 560, columns: 34, rows: 12 }
const PER_ROW = 3
const MAX_BASE64 = 2_600_000 // the engine takes 2 MiB of pictures in one drawing
const KEPT = 60

const thumbs = new Map<string, Promise<Drawn | null>>()
let made = 0

// sips, macOS's own converter: any format to PNG, small enough to redraw fast.
async function shrink($: EngineInterface, picture: Picture): Promise<Drawn | null> {
  const folder = (await $.env.get('TMPDIR')) ?? '/tmp' // macOS empties it of what a killed session leaves
  made += 1
  const base = `${folder}/tmux-images-${await $.clock.now()}-${made}`
  const from = `${base}.in`
  const to = `${base}.png`

  try {
    await $.fs.write(from, { base64: picture.base64 })
    const ran = await $.process.run(
      ['/usr/bin/sips', '-s', 'format', 'png', '-Z', String(THUMB.pixels), from, '--out', to],
      { timeoutMs: 5000 },
    )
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

type Shown = { picture: Picture; png: string; columns: number; rows: number }

/** Thumbnails of the last pictures; none outside tmux, where Claude Code draws its own. */
async function latest($: EngineInterface, pictures: Picture[]): Promise<Shown[]> {
  if (pictures.length === 0 || !(await $.env.get('TMUX'))) return []
  const last = pictures.slice(-PER_ROW)
  const all = await Promise.all(last.map(one => thumbOf($, one)))
  const shown: Shown[] = []
  let room = MAX_BASE64
  all.forEach((thumb, index) => {
    if (!thumb || thumb.png.length > room) return
    room -= thumb.png.length
    shown.push({ picture: last[index]!, png: thumb.png, ...fit(thumb, THUMB.columns, THUMB.rows) })
  })

  return shown
}

/**
 * The picture itself in a tmux window of its own (bin/view). Not in a Pane: an
 * Image that large is more than tmux takes at once, and it drops the picture.
 */
async function enlarge($: EngineInterface, picture: Picture) {
  const folder = (await $.env.get('TMPDIR')) ?? '/tmp'
  made += 1
  const file = `${folder}/tmux-images-${await $.clock.now()}-${made}.view`
  await $.fs.write(file, { base64: picture.base64 })
  const ran = await $.process.run(['tmux', 'new-window', '-n', 'ảnh', `${$.plugin.root}/bin/view`, file])
  if (ran.exitCode !== 0) {
    await $.fs.remove(file).catch(() => undefined)
    $.ui.toast(`Không mở được ảnh: ${ran.stderr.trim()}`)
  }
}

export const register: Register = on => {
  on('ui.render', { component: 'ToolGroup' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || e.props.isExpanded) return next(e)
    const pictures = e.props.calls.flatMap(call => findPictures(call.output, call.tool_use_id))
    const shown = await latest($, pictures)
    if (shown.length === 0) return next(e)
    const { Box, Button, Image } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        {await next(e)}
        <Box flexDirection="row" gap={1} paddingLeft={2}>
          {shown.map(one => (
            <Button key={one.picture.id} label="Phóng to ảnh" plain onPress={() => enlarge($, one.picture)}>
              <Image source={{ png: one.png }} columns={one.columns} rows={one.rows} alt="[ảnh]" />
            </Button>
          ))}
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.surface !== 'terminal') return next(e)
    const shown = await latest($, findPictures(e.props.output, e.props.tool_use_id))
    if (shown.length === 0) return next(e)
    const { Box, Button, Image } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        {await next(e)}
        <Box flexDirection="row" gap={1} paddingLeft={2}>
          {shown.map(one => (
            <Button key={one.picture.id} label="Phóng to ảnh" plain onPress={() => enlarge($, one.picture)}>
              <Image source={{ png: one.png }} columns={one.columns} rows={one.rows} alt="[ảnh]" />
            </Button>
          ))}
        </Box>
      </Box>
    )
  })
}
