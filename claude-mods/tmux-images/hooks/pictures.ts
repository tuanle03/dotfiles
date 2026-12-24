export type Picture = { id: string; base64: string }

const CELL = 16 / 7 // height over width of a terminal cell (iTerm2, JetBrains Mono: 14x32)
const MOST = 255 // cells a side the engine takes

type Loose = Record<string, unknown>

/**
 * The pictures in a tool's stored result: Read keeps `{ type: 'image', file: {
 * base64 } }`, an MCP tool a list of blocks holding `{ type: 'image', source: {
 * data } }`.
 */
export function findPictures(output: unknown, callId = ''): Picture[] {
  const blocks: unknown[] = Array.isArray(output) ? output : [output]

  return blocks.flatMap((block, index) => {
    if (typeof block !== 'object' || block === null) return []
    const { type, file, source, data } = block as Loose
    if (type !== 'image') return []
    const base64 = (file as Loose)?.base64 ?? (source as Loose)?.data ?? data
    if (typeof base64 !== 'string' || base64 === '') return []

    return [{ id: `${callId || base64.slice(-64)}:${index}`, base64 }]
  })
}

/** A PNG's width and height in pixels; null when it is not a PNG. */
export function pngSize(png: string): { width: number; height: number } | null {
  const head = Uint8Array.fromBase64(png.slice(0, 32))
  if (head[1] !== 0x50 || head[2] !== 0x4e || head[3] !== 0x47) return null
  const view = new DataView(head.buffer, head.byteOffset)
  const width = view.getUint32(16)
  const height = view.getUint32(20)

  return width && height ? { width, height } : null
}

/** The largest box of cells within `columns` by `rows` that keeps the proportions. */
export function fit(size: { width: number; height: number }, columns: number, rows: number) {
  const perRow = (size.width / size.height) * CELL
  const tall = Math.min(rows, MOST, columns / perRow)

  return {
    rows: Math.max(1, Math.round(tall)),
    columns: Math.max(1, Math.min(Math.floor(columns), MOST, Math.round(tall * perRow))),
  }
}
