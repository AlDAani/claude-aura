#!/usr/bin/env node

import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { inflateSync } from 'node:zlib'

const here = dirname(new URL(import.meta.url).pathname)
const input = resolve(process.argv[2] ?? join(here, 'astra', 'encore', 'motion'))
const library = resolve(here, '..', '..', 'plugins', 'aura-hud', 'hooks', 'lib')
const output = join(library, 'generated-poses.ts')
const CRAB = [
  [8, 16, 16, 12, '#d97757'],
  [4, 20, 4, 4, '#d97757'],
  [24, 20, 4, 4, '#d97757'],
  [8, 28, 2, 4, '#d97757'],
  [18, 28, 2, 4, '#d97757'],
  [12, 28, 2, 4, '#d97757'],
  [22, 28, 2, 4, '#d97757'],
  [10, 18, 2, 2, '#1f1e1d'],
  [20, 18, 2, 2, '#1f1e1d'],
]

const readPixels = data => {
  if (data.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('not a PNG')
  const chunks = []
  let header
  for (let offset = 8; offset < data.length; ) {
    const length = data.readUInt32BE(offset)
    const type = data.subarray(offset + 4, offset + 8).toString('ascii')
    const body = data.subarray(offset + 8, offset + 8 + length)
    if (type === 'IHDR') header = body
    if (type === 'IDAT') chunks.push(body)
    offset += 12 + length
  }
  const [width, height] = [header.readUInt32BE(0), header.readUInt32BE(4)]
  const size = { 2: 3, 6: 4 }[header[9]]
  if (header[8] !== 8 || !size || header[12] !== 0) throw new Error('expected a plain 8-bit RGB or RGBA PNG')
  const raw = inflateSync(Buffer.concat(chunks))
  const stride = width * size
  const pixels = Buffer.alloc(stride * height)
  const byte = (x, y) => (x < 0 || y < 0 ? 0 : pixels[y * stride + x])
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x += 1) {
      const [a, b, c] = [byte(x - size, y), byte(x, y - 1), x < size ? 0 : byte(x - size, y - 1)]
      const [pa, pb, pc] = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)]
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      pixels[y * stride + x] = raw[y * (stride + 1) + 1 + x] + [0, a, b, (a + b) >> 1, paeth][filter]
    }
  }
  return { width, height, at: (x, y) => `#${pixels.subarray(y * stride + x * size, y * stride + x * size + 3).toString('hex')}` }
}

const crabAt = (x, y) => CRAB.findLast(([left, top, w, h]) => x >= left && x < left + w && y >= top && y < top + h)?.[4]

const isCostumeZone = (x, y) => (y >= 6 && y <= 15 && x >= 3 && x <= 28) || (y >= 16 && y <= 25 && (x <= 3 || x >= 28))

const artOf = cells => {
  const byColour = new Map()
  for (const { x, y, colour } of cells) {
    const runs = byColour.get(colour) ?? []
    byColour.set(colour, runs)
    const last = runs.at(-1)
    if (last && last.y === y && last.x + last.w === x) last.w += 1
    else runs.push({ x, y, w: 1 })
  }
  return [...byColour].sort(([a], [b]) => a.localeCompare(b)).map(([colour, runs]) => [colour, runs.map(({ x, y, w }) => `${x - 1},${y - 6},${w}`).join(' ')])
}

const atlas = JSON.parse(await readFile(join(input, 'atlas.json'), 'utf8'))
const image = readPixels(await readFile(join(input, atlas.atlas)))
if (atlas.cellSize !== 32 || image.height % 32 || image.width < atlas.cast.length * 32) throw new Error('the atlas is not on a 32×32 grid')
if (atlas.stepMs * atlas.frames !== 4800 || atlas.stepMs % 200) throw new Error("the timing does not fit the panel's 4.8-second loop of 200 ms beats")

const imported = atlas.cast.map(({ id, column, rows }) => {
  const poses = Array.from({ length: Math.max(...rows) + 1 }, () => [])
  if (rows.length !== atlas.frames) throw new Error(`${id}: ${rows.length} beats, expected ${atlas.frames}`)
  if (rows[0] !== 0) throw new Error(`${id}: the loop has to start on the resting pose`)
  poses.forEach((cells, pose) => {
    for (let y = 0; y < 32; y += 1) {
      for (let x = 0; x < 32; x += 1) {
        const colour = image.at(column * 32 + x, pose * 32 + y)
        const crab = crabAt(x, y)
        if (crab && colour !== crab) throw new Error(`${id} pose ${pose}: the crab changed at ${x},${y}`)
        if (crab || colour === '#ff00ff') continue
        if (!isCostumeZone(x, y)) throw new Error(`${id} pose ${pose}: ${x},${y} is outside the costume zones`)
        cells.push({ x, y, colour, key: `${x},${y},${colour}` })
      }
    }
  })
  const keys = poses.map(cells => new Set(cells.map(cell => cell.key)))
  const isShared = cell => keys.every(set => set.has(cell.key))
  return [id, { still: artOf(poses[0].filter(isShared)), poses: poses.map(cells => artOf(cells.filter(cell => !isShared(cell)))), beats: rows.join('') }]
})

await writeFile(
  output,
  [
    "import type { ImportedCostumeArt } from './generated-costumes'",
    '',
    'export type PosedCostumeArt = Readonly<{ still: ImportedCostumeArt; poses: readonly ImportedCostumeArt[]; beats: string }>',
    '',
    'export const posedCostumes: Readonly<Record<string, PosedCostumeArt>> = {',
    ...imported.map(([id, art]) => `  ${JSON.stringify(id)}: ${JSON.stringify(art)},`),
    '}',
    '',
  ].join('\n'),
)
console.log(`Imported ${imported.length} costumes with poses from ${input}`)
