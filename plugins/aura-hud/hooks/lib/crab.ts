import type { Tier } from '../../types'

import { importedCostumes } from './generated-costumes'
import type { ImportedCostumeArt } from './generated-costumes'
import { posedCostumes } from './generated-poses'
import { tierClass } from './palette'
import type { Costume } from './runs'
import { stableIndex } from './runs'

const CLAY = '#d97757'
const INK = '#1f1e1d'
const TIER = 'tier'

type Fill = (x: number, y: number, w: number, h: number, color: string, group?: string) => void
type Draw = (f: Fill) => void

type Rect = { x: number; y: number; w: number; h: number }

const mergedRuns = (runs: string): Rect[] => {
  const rects = runs
    .split(' ')
    .map(run => {
      const [x = 0, y = 0, w = 0] = run.split(',').map(Number)
      return { x, y, w, h: 1 }
    })
    .sort((a, b) => a.x - b.x || a.w - b.w || a.y - b.y)
  const merged: Rect[] = []
  for (const rect of rects) {
    const last = merged.at(-1)
    if (last && last.x === rect.x && last.w === rect.w && last.y + last.h === rect.y) last.h += 1
    else merged.push({ ...rect })
  }
  return merged
}

const drawImported = (f: Fill, art: ImportedCostumeArt, group?: string): void => {
  for (const [color, runs] of art) {
    for (const r of mergedRuns(runs)) f(r.x, r.y, r.w, r.h, color === '#00ffff' ? TIER : color, group)
  }
}

const stamp = (
  f: Fill,
  x: number,
  y: number,
  rows: readonly string[],
  map: Readonly<Record<string, string>>,
  group?: string,
): void => {
  rows.forEach((row, dy) => {
    let start = 0
    while (start < row.length) {
      const ch = row[start] ?? ''
      let end = start + 1
      while (end < row.length && row[end] === ch) end += 1
      const color = map[ch]
      if (color) f(x + start, y + dy, end - start, 1, color, group)
      start = end
    }
  })
}

const crabBody = (f: Fill, armFront = 0, armGroup?: string): void => {
  f(7, 10, 16, 12, CLAY)
  f(3, 14, 4, 4, CLAY)
  f(23, 14 + armFront, 4, 4, CLAY, armGroup)
  f(9, 12, 2, 2, INK, 'ey')
  f(19, 12, 2, 2, INK, 'ey')
  f(7, 22, 2, 4, CLAY, 'la')
  f(17, 22, 2, 4, CLAY, 'la')
  f(11, 22, 2, 4, CLAY, 'lb')
  f(21, 22, 2, 4, CLAY, 'lb')
}

const COSTUMES = new Map<Costume, Draw>([
  [
    'fable',
    f => {
      crabBody(f)
      f(6, 7, 18, 1, '#e6e8ee')
      f(5, 8, 1, 14, '#e6e8ee')
      f(24, 8, 1, 14, '#e6e8ee')
      f(6, 22, 18, 1, '#c9ccd2')
      f(6, 8, 18, 14, 'rgba(169,214,245,.32)')
      f(8, 9, 2, 1, '#fff')
      f(8, 10, 1, 2, '#fff')
      f(14, 4, 2, 3, '#c9ccd2')
      f(14, 2, 2, 2, TIER, 'ant')
      f(13, 18, 4, 2, TIER)
      f(27, 3, 1, 3, '#f5c542', 'star')
      f(26, 4, 3, 1, '#f5c542', 'star')
    },
  ],
  [
    'heavy',
    f => {
      crabBody(f, -4, 'it')
      stamp(
        f,
        6,
        3,
        ['......bbbbbb......', '....bbcbbcbbbb....', '...bbbbbbbbbbbb...', '..bcbbcbbcbbcbbb..', '.bbbbbbbbbbbbbbbb.', 'dddddddddddddddddd'],
        { b: '#7a4a26', c: '#a0703f', d: '#5a3519' },
      )
      f(6, 9, 18, 1, TIER)
      stamp(f, 23, 1, ['.kkk.', 'k...k', 'k...k', 'k...k', '.kkk.'], { k: '#3a3a3c' }, 'it')
      f(24, 2, 3, 3, 'rgba(169,214,245,.7)', 'it')
      f(25, 6, 1, 4, '#7a4a26', 'it')
      f(24, 2, 1, 1, '#fff', 'gl')
    },
  ],
  [
    'careful',
    f => {
      crabBody(f)
      stamp(
        f,
        6,
        4,
        ['.....yyyyyyyy.....', '...yyyyyhhyyyyy...', '..yyyyyyhhyyyyyy..', '..yyyyyyhhyyyyyy..', '.yyyyyyyhhyyyyyyy.', 'dddddddddddddddddd'],
        { y: '#f5c542', h: '#fbe08a', d: '#c99a1e' },
      )
      f(13, 5, 4, 2, TIER)
      stamp(f, 0, 10, ['.s.s', 'sss.', '.s..', '.s..'], { s: '#8e929a' }, 'it')
    },
  ],
  [
    'medium',
    f => {
      crabBody(f, -4, 'pan')
      stamp(
        f,
        6,
        0,
        [
          '........lll.......',
          '.......lllll......',
          '.wwwwgwwwwwwgwwwww',
          'wwwwwwwwwwwwwwwwww',
          'wwwwwwwwwwwwwwwwww',
          'wwwwwgwwwwwggwwwww',
          '.wwwwgwwwwwggwwwww',
          '.dddbbbbbbbbbbbbb.',
          '.dddbbbbbbbbbbbbb.',
          '.dddbbbbbbbbbbbbb.',
        ],
        { w: '#f4f3ee', l: '#f7f6f2', g: '#d2d1c8', b: TIER, d: '#b45f43' },
      )
      f(22, 8, 7, 2, '#4a4a48', 'pan')
      f(26, 10, 1, 1, '#4a4a48', 'pan')
      f(24, 7, 3, 1, '#f5b731', 'egg')
    },
  ],
  [
    'light',
    f => {
      crabBody(f, -4)
      stamp(
        f,
        6,
        5,
        ['....rrrrrrrrrr....', '..rrrrrrwwrrrrrr..', '.rrrrrrrwwrrrrrrr.', '.rrrrrrrwwrrrrrrr.', '.rrrrrrrwwrrrrrrr.', '.kkkkkkkkkkkkkkkkr'],
        { r: TIER, w: '#f8f6f1', k: INK },
      )
      f(25, 1, 1, 9, '#8e929a')
      stamp(f, 26, 1, ['wkwk', 'kwkw', 'wkwk'], { w: '#f8f6f1', k: INK }, 'flag')
    },
  ],
  [
    'explore',
    f => {
      crabBody(f)
      stamp(
        f,
        5,
        3,
        ['.kk..............kk.', '.kkk....kkkk....kkk.', '..kkkkkkkwwkkkkkkk..', '..kkkkkkkkkkkkkkkk..', '.gggggggggggggggggg.'],
        { k: '#55514c', w: '#f8f6f1', g: '#f5c542' },
      )
      f(7, 11, 11, 1, INK)
      f(18, 11, 4, 3, INK)
      f(27, 6, 1, 9, '#c9ccd2', 'it')
      f(26, 15, 3, 1, '#7a4a26', 'it')
    },
  ],
])

const LEGACY_COSTUME_ART: Readonly<Record<string, Costume>> = {
  'fable-astronaut': 'fable',
  'opus-detective': 'heavy',
  'opus-engineer': 'careful',
  'sonnet-chef': 'medium',
  'haiku-racer': 'light',
  'haiku-pirate': 'explore',
}

for (const [name, legacy] of Object.entries(LEGACY_COSTUME_ART)) {
  const draw = COSTUMES.get(legacy)
  if (draw) COSTUMES.set(name as Costume, draw)
}

for (const [name, art] of Object.entries(importedCostumes)) {
  COSTUMES.set(name as Costume, f => {
    drawImported(f, art)
    crabBody(f)
  })
}

const OTHER_POSE = /^p[1-9]$/

for (const [name, { still, poses }] of Object.entries(posedCostumes)) {
  COSTUMES.set(name as Costume, f => {
    drawImported(f, still)
    poses.forEach((art, pose) => drawImported(f, art, `p${pose}`))
    crabBody(f)
  })
}

export const tierOfCostume = (costume: Costume): Tier => {
  if (costume.startsWith('fable-')) return 'fable'
  if (costume.startsWith('opus-')) return 'heavy'
  if (costume.startsWith('sonnet-')) return 'medium'
  if (costume.startsWith('haiku-')) return 'light'
  return costume === 'explore' ? 'other' : (costume as Tier)
}

type Layer = Map<string, string[]>

const innerCache = new Map<string, string>()

const innerOf = (costume: Costume, accent: Tier, isWalking: boolean): string => {
  const cacheKey = [costume, accent, isWalking].join('|')
  const hit = innerCache.get(cacheKey)
  if (hit !== undefined) return hit
  const groups = new Map<string, Layer>([['bd', new Map()]])
  const f: Fill = (x, y, w, h, color, group = 'bd') => {
    const layer = groups.get(group) ?? new Map<string, string[]>()
    groups.set(group, layer)
    const segs = layer.get(color) ?? []
    layer.set(color, segs)
    segs.push(`M${x} ${y}h${w}v${h}h${-w}z`)
  }
  const draw = COSTUMES.get(costume) ?? crabBody
  draw(f)
  const tier = tierClass(accent)
  const paint = (name: string): string =>
    [...(groups.get(name) ?? new Map<string, string[]>())]
      .map(([color, segs]) => `<path ${color === TIER ? `class="${tier}"` : `fill="${color}"`} d="${segs.join('')}"/>`)
      .join('')
  const group = (name: string): string => `<g class="${name}"${OTHER_POSE.test(name) ? ' visibility="hidden"' : ''}>${paint(name)}</g>`
  const props = [...groups.keys()].filter(k => k !== 'bd' && k !== 'la' && k !== 'lb' && (isWalking || !OTHER_POSE.test(k)))
  const inner = `<g class="bd">${paint('bd')}${props.map(group).join('')}</g>${group('la')}${group('lb')}`
  innerCache.set(cacheKey, inner)
  return inner
}

export const crab = (
  x: number,
  y: number,
  costume: Costume,
  isDim: boolean,
  isWalking: boolean,
  scale: number,
  accent: Tier = tierOfCostume(costume),
): string =>
  `<g transform="translate(${x},${y}) scale(${scale})"${isDim ? ' opacity="0.45"' : ''} shape-rendering="crispEdges">` +
  `<g class="c-${costume}${isWalking ? ' run' : ''}">${innerOf(costume, accent, isWalking)}</g></g>`

export const LOOP_MS = 4800
const BEAT_MS = 400

export const crabPhase = (id: string, at: number): number =>
  (((at + stableIndex(id, LOOP_MS / BEAT_MS) * BEAT_MS) % LOOP_MS) + LOOP_MS) % LOOP_MS

const loop = (name: string, ms: number): string => `${name} ${ms / 1000}s steps(1) infinite`

const keys = (name: string, frames: readonly (readonly [number, string])[], ms = LOOP_MS): string =>
  `@keyframes ${name}{${frames.map(([t, v]) => `${+((t / ms) * 100).toFixed(3)}%{transform:${v}}`).join('')}}`

const UP = (n: number): string => (n ? `translateY(${-n}px)` : 'none')

const WALK =
  `.run{animation:${loop('hop', LOOP_MS)}}.run g{transform-box:fill-box}` +
  `.run .bd{animation:${loop('sq', LOOP_MS)}}` +
  `.run .ey{transform-origin:50% 100%;animation:${loop('bl', LOOP_MS)}}` +
  `.run .la{animation:${loop('sa', 800)}}.run .lb{animation:${loop('sb', 800)}}` +
  keys('hop', [[0, UP(0)], [1600, UP(1)], [1800, UP(2)], [2000, UP(1)], [2200, UP(0)], [4000, UP(1)], [4200, UP(0)]]) +
  keys('sq', [[0, 'none'], [1400, 'translateY(1px)'], [1600, 'none'], [2200, 'translateY(1px)'], [2400, 'none'], [4200, 'translateY(1px)'], [4400, 'none']]) +
  keys('bl', [[0, 'none'], [3000, 'scaleY(.5)'], [3200, 'none']]) +
  keys('sa', [[0, 'none'], [400, UP(1)]], 800) +
  keys('sb', [[0, UP(1)], [400, 'none']], 800)

const FADE = '@keyframes blink{0%{opacity:1}50%{opacity:.15}}'

const REDUCED = '@media (prefers-reduced-motion: reduce){.run,.run g{animation:none!important}}'

const PROPS: Readonly<Record<string, string>> = {
  fable:
    `.c-fable.run{animation:${loop('float', LOOP_MS)}}` +
    '.c-fable.run .la,.c-fable.run .lb,.c-fable.run .bd{animation:none}' +
    `.c-fable.run .ant{animation:${loop('blink', 1200)}}.c-fable.run .star{animation:${loop('blink', 800)}}` +
    keys('float', [[0, UP(0)], [1200, UP(1)], [2400, UP(2)], [3600, UP(1)]]),
  heavy:
    `.c-heavy.run .it{animation:${loop('scan', 2400)}}.c-heavy.run .gl{animation:${loop('blink', 1200)}}` +
    keys('scan', [[0, 'none'], [600, 'translate(-1px,1px)'], [1200, 'translate(-2px,2px)'], [1800, 'translate(-1px,1px)']], 2400),
  careful:
    `.c-careful.run .it{transform-origin:50% 50%;animation:${loop('twist', 1200)}}` +
    keys('twist', [[0, 'none'], [600, 'scaleX(-1)']], 1200),
  medium:
    `.c-medium.run .pan{animation:${loop('tilt', 2400)}}.c-medium.run .egg{animation:${loop('flip', 2400)}}` +
    keys('tilt', [[0, 'none'], [200, UP(1)], [400, 'none']], 2400) +
    keys('flip', [[0, 'none'], [200, UP(2)], [400, UP(5)], [600, UP(4)], [800, UP(2)], [1000, 'none']], 2400),
  light:
    `.c-light.run .la{animation:${loop('sa', 400)}}.c-light.run .lb{animation:${loop('sb', 400)}}` +
    `.c-light.run .flag{transform-origin:0 50%;animation:${loop('wave', 800)}}` +
    keys('wave', [[0, 'none'], [400, 'scaleX(.75)']], 800),
  explore:
    `.c-explore.run .it{animation:${loop('fence', 2400)}}` +
    keys('fence', [[0, 'none'], [1200, UP(1)], [1400, UP(2)], [1600, UP(1)], [1800, 'none']], 2400),
  other: '',
}

const poseCss = (costume: Costume): string => {
  const posed = posedCostumes[costume]
  if (!posed) return ''
  const beats = [...posed.beats].map(Number)
  const beatMs = LOOP_MS / beats.length
  return posed.poses
    .map((_, pose) => {
      const shown = beats.map(beat => (beat === pose ? 'visible' : 'hidden'))
      const frames = shown.flatMap((v, i) => (i === 0 || v !== shown[i - 1] ? [`${+(((i * beatMs) / LOOP_MS) * 100).toFixed(3)}%{visibility:${v}}`] : []))
      return `.c-${costume}.run .p${pose}{animation:${loop(`${costume}-${pose}`, LOOP_MS)}}@keyframes ${costume}-${pose}{${frames.join('')}}`
    })
    .join('')
}

const animatedAs = (costume: Costume): Costume => LEGACY_COSTUME_ART[costume] ?? costume

const phaseCss = (phaseMs: number): string =>
  phaseMs > 0 ? `.run,.run *{animation-delay:-${(phaseMs / 1000).toFixed(3)}s!important}` : ''

export const crabCss = (walking: Iterable<Costume>, phaseMs = 0): string => {
  const kinds = new Set(walking)
  if (!kinds.size) return ''
  const animatedKinds = new Set([...kinds].map(animatedAs))
  const blink = animatedKinds.has('fable') || animatedKinds.has('heavy') ? FADE : ''
  const propCss = [...kinds]
    .map(costume => {
      const original = animatedAs(costume)
      return (PROPS[original] ?? '').replaceAll(`.c-${original}`, `.c-${costume}`) + poseCss(costume)
    })
    .join('')
  return WALK + propCss + blink + phaseCss(phaseMs) + REDUCED
}
