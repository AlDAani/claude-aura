import type { AgentRun, AgentStatus, Look, Tier } from '../../types'

import { crab, crabCss, crabPhase, tierOfCostume } from './crab'
import type { SectionKey } from './panel'
import { fitBold, fitText, fmtCost, fmtSpan, fmtTokens, fmtUsd, textWidth, xml } from './format'
import { modelName, modelTone } from './model'
import { inkCss, paletteOf, tierClass } from './palette'
import type { InkClass } from './palette'
import type { Costume, ModelShare, Planned, Totals } from './runs'
import { costumeOf, ctxOf, kindOf, progressOf, showsSteps, tierOf } from './runs'
import { S } from './strings'
import type { Group, Phase } from './workflows'

const TEXT_CSS = "text{font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Segoe UI',sans-serif;font-variant-numeric:tabular-nums}"

const MAX_PANE_W = 2400
export const ROW_H = 68
export const DONE_H = 50
export const CRAB_W = 42
const BODY_TWO_H = 38
const BODY_ONE_H = 20
const BODY_TOP = 2
const CRAB_TOP = 7
const BAR_MAX = 120
const BAR_SHARE = 0.3
const PULSE_MS = 1600

const COLUMN_W = 8.8
const SMALLEST_FONT = 0.85

export const paneWidth = (bodyColumns: number): number => Math.max(240, Math.min(MAX_PANE_W, Math.floor((bodyColumns || 40) * COLUMN_W)))
export const PLANNED_H = 46
export const COMPACT_H = 32
export const STRIP_CELL_W = 34
const STRIP_TEXT = 12
const STRIP_TOGGLE_TEXT = 14
const STRIP_TOGGLE_PAD = 8
const STRIP_GAP = 12
const STRIP_MIN_ICONS = 4
const SUMMARY_SEP = ' · '
const STAT_GAP = 12
const CHIP_H = 16
const CHIP_TEXT_X = 16
const CHIP_PAD = 8
const CHIP_GAP = 7
const CHIP_ROOM = 1.06
const CHIP_TINT = '.16'
const STEP_Y = 31
const COST_COL = 47
const CTX_COL = 52
const ROW_METER = 36
const ROW_METER_MIN_W = 400
const SHARES_H = 44
const SHARE_BAR_H = 6
const SHARE_GAP = 14
const SHARE_DOT = 12
const SAME_TONE = ['1', '.62', '.38'] as const
const LEAD_MIN = 48
const TEXT_ROOM = 1.04
export const GROUP_BODY_H = 30
export const GROUP_H = 56
export const RAIL_W = 24
export const PHASE_H = 30
const RAIL_X = 15
const BADGE = 24
const SEGMENT_H = 4
const SEGMENT_GAP = 2
const SEGMENT_MIN = 3
const PHASE_GAP = 8
const DOT = 6
const DOT_GAP = 3
const RUNNING_TINT = '.32'
const RAIL_OPACITY = '.45'
const FAN_OUT =
  '<circle cx="10.5" cy="12" r="2.6"/><rect x="12" y="11.2" width="4.4" height="1.6"/>' +
  '<rect x="15.6" y="6.2" width="1.6" height="11.6"/><rect x="16.4" y="6.2" width="3.6" height="1.6"/>' +
  '<rect x="16.4" y="16.2" width="3.6" height="1.6"/><circle cx="21.5" cy="7" r="2.6"/><circle cx="21.5" cy="17" r="2.6"/>'

const CRAB_SCALE = 1
const VALUE_SIZE = 17
const CELL_H = 54
const CELL_PAD = 12
const HEADER_GAP = 10
const METER_MIN = 24
const METER_MAX = 64
const MIN_TILE = 92
const HOT_CONTEXT = 80
export const LIVE = '.live{animation:p 1.6s ease-in-out infinite}@keyframes p{50%{opacity:.3}}@media (prefers-reduced-motion: reduce){.live{animation:none}}'
const SEP = '\u0001'
const CACHE_LIMIT = 400
const HEADER_INK: readonly InkClass[] = ['t', 's', 'tile', 'ln', 'lf', 'k', 'er']
const ROW_INK: readonly InkClass[] = ['t', 's', 'm', 'k', 'er']
const PLANNED_INK: readonly InkClass[] = ['s', 'm', 'id']
const BADGE_INK: readonly InkClass[] = ['go', 'er', 's']
const GROUP_INK: readonly InkClass[] = ['s', 'm', 'k', 'er']
const SECTION_INK: readonly InkClass[] = ['ok', 'id']

export const SECTION_H = 22
export const SECTION_ICON_W = CRAB_W - 4

const SECTION_ICON: Readonly<Record<SectionKey, string>> = {
  running: '<circle class="th" cx="16" cy="11" r="7" opacity=".22"/><circle class="th" cx="16" cy="11" r="3.6"/>',
  finished: '<path class="ok" d="M11.2 11.3l3.3 3.3 6.3-6.8" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  planned:
    '<circle class="id" cx="16" cy="11" r="5.6" fill="none" stroke-width="1.5"/>' +
    '<path class="id" d="M16 8.2v3.1l2 1.3" fill="none" stroke-width="1.5" stroke-linecap="round"/>',
}

export const TIER_EFFORT: Readonly<Record<Tier, string>> = {
  fable: 'high',
  heavy: 'xhigh',
  careful: 'high',
  medium: 'medium',
  light: 'low',
  other: '',
}

const cache = new Map<string, string>()

const remember = (key: string, value: string): string => {
  if (cache.size >= CACHE_LIMIT) cache.clear()
  cache.set(key, value)
  return value
}

const painting = { surface: '' }
const paints = new Map<string, number>()
const shownAt = new Map<string, { surface: string; paint: number }>()
const sprites = new Map<string, string>()

const forgetUnseen = (): void => {
  for (const [slot, seen] of shownAt) {
    if ((paints.get(seen.surface) ?? 0) - seen.paint > 1) {
      shownAt.delete(slot)
      sprites.delete(slot)
    }
  }
  if (shownAt.size < CACHE_LIMIT) return
  shownAt.clear()
  sprites.clear()
}

export const nextPaint = (surface: string): void => {
  painting.surface = surface
  paints.set(surface, (paints.get(surface) ?? 0) + 1)
  if (shownAt.size >= CACHE_LIMIT) forgetUnseen()
}

const slotOf = (key: string): string => [painting.surface, key].join(SEP)

const mountedHit = (slot: string, isAnimated: boolean): string | undefined => {
  const now = paints.get(painting.surface) ?? 0
  const last = shownAt.get(slot)?.paint
  shownAt.set(slot, { surface: painting.surface, paint: now })
  return isAnimated && (last === undefined || last < now - 1) ? undefined : sprites.get(slot)
}

const keepSprite = (slot: string, value: string): string => {
  sprites.set(slot, value)
  return value
}

const r1 = (n: number): number => Math.round(n * 10) / 10

export const FLUID_W = MAX_PANE_W
export const EDGE = 6

type Len = { share: number; px: number }

const calc = ({ share, px }: Len): string => `calc(${+(share * 100).toFixed(3)}% ${px < 0 ? '-' : '+'} ${r1(Math.abs(px))}px)`

const span = (x: Len, width: Len): string => `style="x:${calc(x)};width:${calc(width)}"`

export const atRight = (inset: number, body: string): string =>
  body ? `<svg x="100%" overflow="visible"><g transform="translate(${-inset} 0)">${body}</g></svg>` : ''

export const leftOf = (inset: number, body: string): string => (body ? `<svg x="${-r1(inset)}" width="100%" height="100%"><g transform="translate(${r1(inset)} 0)">${body}</g></svg>` : '')

export const fluidSvg = (H: number, css: string, body: string): string => {
  const style = (body.includes('<text') ? TEXT_CSS : '') + css
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="${H}">${style ? `<style>${style}</style>` : ''}${body}</svg>`
}

export const svg = (W: number, H: number, css: string, body: string): string => {
  const style = (body.includes('<text') ? TEXT_CSS : '') + css
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${style ? `<style>${style}</style>` : ''}${body}</svg>`
}

const ALL_TIERS: readonly Tier[] = ['fable', 'heavy', 'careful', 'medium', 'light', 'other']

const accentOf = (type: string, costume: Costume): Tier => {
  const tier = tierOf(type)
  return tier === 'other' ? tierOfCostume(costume) : tier
}

export const accentOfRun = (a: AgentRun): Tier => accentOf(a.type, costumeOf(a.type, a.model, a.id, a.costume))

const liveClass = (tier: Tier): string => (tier === 'other' ? 's' : tierClass(tier))

const plannedMark = (x: number, y: number): string =>
  `<circle class="id" cx="${x}" cy="${y}" r="5" fill="none" stroke-width="1.4"/>` +
  `<path class="id" d="M${x} ${y - 2.5}v2.8l1.8 1.2" fill="none" stroke-width="1.4" stroke-linecap="round"/>`

export type StripState = AgentStatus | 'planned'

const BADGE_DX = 28.5
const BADGE_DY = 23.5

const footBadge = (x0: number, y0: number, state: StripState, accent: Tier): string => {
  const x = x0 + BADGE_DX
  const y = y0 + BADGE_DY
  if (state === 'running') return `<circle class="live ${liveClass(accent)}" cx="${x}" cy="${y}" r="3.2"/>`
  if (state === 'done')
    return (
      `<circle class="go" cx="${x}" cy="${y}" r="4.5"/>` +
      `<path d="M${x - 2.2} ${y}l1.5 1.5 2.9-3.1" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`
    )
  if (state === 'failed')
    return (
      `<circle class="er" cx="${x}" cy="${y}" r="4.5"/>` +
      `<path d="M${x - 1.8} ${y - 1.8}l3.6 3.6M${x + 1.8} ${y - 1.8}l-3.6 3.6" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>`
    )
  return ''
}

const tilesOf = (t: Totals, total: number | null, context: number | null): (readonly [string, string])[] => {
  const tiles: (readonly [string, string])[] = [
    [S.cost, '≈' + fmtUsd(t.cost)],
    [S.tokens, fmtTokens(t.tokens)],
  ]
  if (total !== null) tiles.push([S.session, `≈${fmtUsd(total)}`])
  if (context !== null) tiles.push([S.context, `${context}%`])
  return tiles
}

const columnsOf = (W: number, count: number): number => {
  const fits = Math.max(1, Math.floor(W / MIN_TILE))
  return count <= fits ? count : Math.max(2, Math.min(fits, Math.ceil(count / 2)))
}

const ruleAt = (y: number): string => `<rect class="lf" ${span({ share: 0, px: CELL_PAD }, { share: 1, px: -CELL_PAD * 2 })} y="${y - 0.5}" height="1"/>`

const hasShares = (shares: readonly ModelShare[]): boolean => shares.length > 1

const sharesOfWidth = (W: number, top: number, shares: readonly ModelShare[]): string => {
  const inner = W - CELL_PAD * 2
  const sum = shares.reduce((n, sh) => n + sh.cost, 0)
  const seen = new Map<Tier, number>()
  const inks = shares.map(sh => {
    const nth = seen.get(sh.tone) ?? 0
    seen.set(sh.tone, nth + 1)
    return `class="${tierClass(sh.tone)}" fill-opacity="${SAME_TONE[Math.min(nth, SAME_TONE.length - 1)]}"`
  })
  const room = inner - SEGMENT_GAP * (shares.length - 1)
  const widths = shares.map(sh => Math.max(SEGMENT_MIN, (room * sh.cost) / sum))
  const scale = room / widths.reduce((n, w) => n + w, 0)
  const fixed = CELL_PAD * 2 + SEGMENT_GAP * (shares.length - 1)
  let before = 0
  const bar = widths
    .map((w, i) => {
      const share = (w * scale) / room
      const x = { share: before, px: CELL_PAD - before * fixed + i * SEGMENT_GAP }
      before += share
      return `<rect ${inks[i]} ${span(x, { share, px: -share * fixed })} y="${top + 10}" height="${SHARE_BAR_H}" rx="${r1(Math.min(SHARE_BAR_H, w * scale) / 2)}"/>`
    })
    .join('')
  const costs = shares.map(sh => `≈${fmtCost(sh.cost)}`)
  const wide = shares.map((sh, i) => SHARE_DOT + textWidth(`${sh.name} ${costs[i]}`, 11) * CHIP_ROOM)
  const moreText = (n: number): string => (n ? `+${n}` : '')
  const spanOf = (n: number): number =>
    wide.slice(0, n).reduce((w, one) => w + one + SHARE_GAP, -SHARE_GAP) + (n < shares.length ? SHARE_GAP + textWidth(moreText(shares.length - n), 11) * CHIP_ROOM : 0)
  let fit = shares.length
  while (fit > 0 && spanOf(fit) > inner) fit -= 1
  let at = CELL_PAD
  const legend = shares
    .slice(0, fit)
    .map((sh, i) => {
      const part =
        `<circle ${inks[i]} cx="${r1(at + 3.5)}" cy="${top + 29}" r="3.5"/>` +
        `<text x="${r1(at + SHARE_DOT)}" y="${top + 33}" font-size="11"><tspan class="s">${xml(sh.name)}</tspan><tspan class="t" font-weight="500"> ${xml(costs[i] ?? '')}</tspan></text>`
      at += (wide[i] ?? 0) + SHARE_GAP
      return part
    })
    .join('')
  const more = fit > 0 && fit < shares.length ? `<text class="s" x="${r1(at)}" y="${top + 33}" font-size="11">${moreText(shares.length - fit)}</text>` : ''
  return ruleAt(top) + bar + leftOf(CELL_PAD, legend + more)
}

export const headerHeight = (W: number, title: string, total: number | null, context: number | null, shares: readonly ModelShare[] = []): number => {
  const count = 2 + (total === null ? 0 : 1) + (context === null ? 0 : 1)
  return (title ? 28 : 0) + Math.ceil(count / columnsOf(W * SMALLEST_FONT, count)) * CELL_H + (hasShares(shares) ? SHARES_H : 0) + HEADER_GAP
}

const valueSize = (value: string, maxW: number): number =>
  Math.floor(Math.max(10, Math.min(VALUE_SIZE, (VALUE_SIZE * maxW) / Math.max(1, textWidth(value, VALUE_SIZE)))) * 2) / 2

export type SummaryPart = { text: string; isHot: boolean }

const summariesOf = (t: Totals, total: number | null, context: number | null): SummaryPart[][] => {
  const part = (text: string, isHot = false): SummaryPart => ({ text, isHot })
  const cost = part(`≈${fmtUsd(t.cost)}`)
  const tokens = part(fmtTokens(t.tokens))
  const session = total === null ? null : part(`${S.sessionWord} ≈${fmtUsd(total)}`)
  const ctx = context === null ? null : part(`${S.contextWord} ${context}%`, context >= HOT_CONTEXT)
  const ladder = [[cost, tokens, session, ctx], [cost, session, ctx], [cost, ctx], ctx?.isHot ? [ctx] : [cost]]
  return ladder.map(parts => parts.filter((x): x is SummaryPart => x !== null))
}

export const summaryText = (parts: readonly SummaryPart[]): string => parts.map(x => x.text).join(SUMMARY_SEP)

const iconsFit = (room: number, count: number): number => {
  for (let fit = Math.min(count, Math.floor(room / STRIP_CELL_W)); fit > 0; fit -= 1) {
    const more = count - fit
    if (fit * STRIP_CELL_W + (more ? STRIP_GAP + textWidth(`+${more}`, STRIP_TEXT) * TEXT_ROOM : 0) <= room) return fit
  }
  return 0
}

export type StripLayout = { summary: readonly SummaryPart[]; fit: number }

export const stripLayout = (W: number, toggle: string, count: number, t: Totals, total: number | null, context: number | null): StripLayout => {
  const room = W - textWidth(toggle, STRIP_TOGGLE_TEXT) * TEXT_ROOM - STRIP_TOGGLE_PAD - STRIP_GAP
  const ladder = summariesOf(t, total, context)
  const fitWith = (summary: readonly SummaryPart[]): number => {
    const words = summaryText(summary)
    return iconsFit(room - (words ? textWidth(words, STRIP_TEXT) * TEXT_ROOM + STRIP_GAP : 0), count)
  }
  const want = Math.min(count, STRIP_MIN_ICONS)
  const last = ladder.at(-1) ?? []
  const pick = ladder.find(x => fitWith(x) === count) ?? ladder.find(x => fitWith(x) >= want) ?? (fitWith(last) > 0 ? last : [])
  return { summary: pick, fit: fitWith(pick) }
}

export const headerSvg = (
  W: number,
  title: string,
  t: Totals,
  total: number | null,
  context: number | null,
  lookId: Look,
  shares: readonly ModelShare[] = [],
): string => {
  const head = title
    ? `<text class="t" x="0" y="15" font-size="14" font-weight="600">${xml(fitBold(title, 14, W))}</text>`
    : ''
  const body = head + tilesCard(W, title ? 28 : 0, tilesOf(t, total, context), context, shares)
  return fluidSvg(headerHeight(W, title, total, context, shares), inkCss(paletteOf(lookId), body, HEADER_INK, ALL_TIERS), body)
}

const runTiles = (a: AgentRun, at: number): (readonly [string, string])[] => [
  [S.agentCost, `≈${fmtCost(a.costUsd)}`],
  [S.agentContext, `${ctxOf(a)}%`],
  [S.tokens, fmtTokens(a.tokens)],
  [S.agentTime, fmtSpan(Math.max(0, (a.endedAt ?? at) - a.startedAt))],
]

export const runCardHeight = (W: number): number => Math.ceil(4 / columnsOf(W * SMALLEST_FONT, 4)) * CELL_H

export const runCardSvg = (W: number, a: AgentRun, at: number, lookId: Look): string => {
  const body = tilesCard(W, 0, runTiles(a, at), ctxOf(a), [], accentOfRun(a))
  return fluidSvg(runCardHeight(W), inkCss(paletteOf(lookId), body, HEADER_INK, ALL_TIERS), body)
}

const tilesCard = (
  W: number,
  top: number,
  tiles: readonly (readonly [string, string])[],
  context: number | null,
  shares: readonly ModelShare[],
  accent: Tier = 'heavy',
): string => {
  const cols = columnsOf(W * SMALLEST_FONT, tiles.length)
  const rows = Math.ceil(tiles.length / cols)
  const cw = (W * SMALLEST_FONT) / cols
  const hot = context !== null && context >= HOT_CONTEXT
  const card =
    `<rect class="tile ln" ${span({ share: 0, px: 0.5 }, { share: 1, px: -1 })} y="${top + 0.5}" height="${rows * CELL_H + (hasShares(shares) ? SHARES_H : 0) - 1}" rx="12"/>` +
    Array.from({ length: rows - 1 }, (_, r) => ruleAt(top + (r + 1) * CELL_H)).join('')
  const cell = ([name, value]: readonly [string, string], i: number): string => {
    const col = i % cols
    const y = top + Math.floor(i / cols) * CELL_H
    const room = cw - CELL_PAD * 2
    const size = valueSize(value, room)
    const isContext = (name === S.context || name === S.agentContext) && context !== null
    const meterW = r1(Math.min(METER_MAX, room * 0.45))
    const at = (n: number): string => `${+((n * 100) / cols).toFixed(3)}%`
    const hasMeter = isContext && textWidth(value, size) * TEXT_ROOM + 10 + meterW <= room && meterW >= METER_MIN
    const meter = hasMeter
      ? `<svg x="${at(col + 1)}" overflow="visible"><g transform="translate(${r1(-CELL_PAD - meterW)} 0)">` +
        `<rect class="k" x="0" y="${y + 34}" width="${meterW}" height="4" rx="2"/>` +
        `<rect class="${hot ? 'er' : tierClass(accent)}" x="0" y="${y + 34}" width="${r1(Math.max(4, (meterW * Math.min(100, context ?? 0)) / 100))}" height="4" rx="2"/></g></svg>`
      : ''
    const divider = col ? `<line class="ln" x1="0" y1="${y + 12}" x2="0" y2="${y + CELL_H - 12}"/>` : ''
    return (
      `<svg x="${at(col)}" overflow="visible">` +
      divider +
      `<text class="s" x="${CELL_PAD}" y="${y + 20}" font-size="11">${xml(fitText(name, 11, room))}</text>` +
      `<text class="${isContext && hot ? 'er' : 't'}" x="${CELL_PAD}" y="${y + 41}" font-size="${size}" font-weight="600">${xml(value)}</text></svg>` +
      meter
    )
  }
  return card + tiles.map(cell).join('') + (hasShares(shares) ? sharesOfWidth(W, top + rows * CELL_H, shares) : '')
}

const hasBar = (a: AgentRun): boolean => a.status === 'running' && progressOf(a) !== null

const hasSecondLine = (a: AgentRun): boolean => hasBar(a) || showsSteps(a)

export const rowHeightOf = (a: AgentRun): number => (hasSecondLine(a) ? ROW_H : DONE_H)

export const bodyHeightOf = (a: AgentRun): number => (hasSecondLine(a) ? BODY_TWO_H : BODY_ONE_H)

const phaseOf = (at: number, periodMs: number): string => ((at % periodMs) / 1000).toFixed(3)

const liveCss = (at: number): string =>
  `.live{animation:p ${PULSE_MS / 1000}s ease-in-out infinite;animation-delay:-${phaseOf(at, PULSE_MS)}s}@keyframes p{50%{opacity:.3}}` +
  '@media (prefers-reduced-motion: reduce){.live{animation:none}}'

const chipOf = (name: string, tone: Tier): { width: number; body: string } => {
  const width = r1(CHIP_TEXT_X + textWidth(name, 11) * CHIP_ROOM + CHIP_PAD)
  const tc = tierClass(tone)
  return {
    width,
    body:
      `<rect class="${tc}" width="${width}" height="${CHIP_H}" rx="${CHIP_H / 2}" fill-opacity="${CHIP_TINT}"/>` +
      `<circle class="${tc}" cx="9" cy="${CHIP_H / 2}" r="3"/>` +
      `<text class="t" x="${CHIP_TEXT_X}" y="12" font-size="11" font-weight="500">${xml(name)}</text>`,
  }
}

const statsOf = (textW: number, a: AgentRun): { width: number; body: string }[] => {
  const cost = `≈${fmtCost(a.costUsd)}`
  const ctx = ctxOf(a)
  const ctxText = `${S.ctx} ${ctx}%`
  const isHot = ctx >= HOT_CONTEXT
  const costW = textWidth(cost, 11) * TEXT_ROOM
  const costBody = `<text class="s" x="0" y="12" text-anchor="end" font-size="11" font-weight="500">${xml(cost)}</text>`
  const isWide = textW >= ROW_METER_MIN_W
  const costCol = isWide ? Math.max(COST_COL, costW) : costW
  const ctxX = r1(-costCol - STAT_GAP)
  const ctxW = textWidth(ctxText, 11) * TEXT_ROOM
  const ctxCol = isWide ? Math.max(CTX_COL, ctxW) : ctxW
  const ctxBody = `<text class="${isHot ? 'er' : 'm'}" x="${ctxX}" y="12" text-anchor="end" font-size="11">${xml(ctxText)}</text>`
  const meterX = r1(ctxX - ctxCol - 8 - ROW_METER)
  const meterBody =
    `<rect class="k" x="${meterX}" y="6" width="${ROW_METER}" height="4" rx="2"/>` +
    (ctx > 0 ? `<rect class="${isHot ? 'er' : tierClass(modelTone(a.model))}" x="${meterX}" y="6" width="${r1(Math.max(4, (ROW_METER * ctx) / 100))}" height="4" rx="2"/>` : '')
  const both = costCol + STAT_GAP + ctxCol
  return [
    ...(isWide ? [{ width: both + 8 + ROW_METER, body: meterBody + ctxBody + costBody }] : []),
    { width: both, body: ctxBody + costBody },
    { width: costW, body: costBody },
    { width: 0, body: '' },
  ]
}

const detailsOf = (textW: number, a: AgentRun, tier: Tier, accent: Tier, hasStats: boolean): string => {
  const tc = liveClass(tier)
  const took = hasStats && a.status !== 'running' && a.endedAt ? fmtSpan(a.endedAt - a.startedAt) : ''
  const meta = [a.effort ?? '', a.round > 1 ? `${S.round} ${a.round}` : '', took].filter(Boolean)
  const progress = a.status === 'running' ? progressOf(a) : null
  const steps = showsSteps(a) ? `${a.stepDone ?? 0}/${a.stepTotal}${a.stepNote ? ' · ' + a.stepNote : ''}` : ''
  const barW = progress === null ? 0 : Math.round(Math.min(BAR_MAX, textW * BAR_SHARE))
  const stepsW = Math.max(0, textW - barW - (barW ? 12 : 0))
  const bar =
    progress === null
      ? ''
      : `<rect class="k" x="${-barW}" y="${STEP_Y - 5}" width="${barW}" height="4" rx="2"/>` +
        `<rect class="${tierClass(accent)}" x="${-barW}" y="${STEP_Y - 5}" width="${Math.max(2, Math.round(barW * progress))}" height="4" rx="2"/>`
  const kind = kindOf(a)
  const failed = a.status === 'failed' ? S.failed : ''
  const chip = a.model ? chipOf(modelName(a.model), modelTone(a.model)) : { width: 0, body: '' }
  const failedW = failed ? textWidth(` · ${failed}`, 11) * TEXT_ROOM : 0
  const need = chip.width + (chip.width ? CHIP_GAP : 0) + failedW
  const roomBy = (stats: { width: number }): number => textW - stats.width - (stats.width ? STAT_GAP : 0)
  const options = hasStats ? statsOf(textW, a) : []
  const stats = options.find(o => roomBy(o) >= Math.max(LEAD_MIN, need)) ?? options.at(-1) ?? { width: 0, body: '' }
  const hasChip = chip.width > 0 && need <= roomBy(stats)
  const x = hasChip ? chip.width + CHIP_GAP : 0
  const room = Math.max(0, roomBy(stats) - x - failedW) / TEXT_ROOM
  const kindText = kind && room >= LEAD_MIN / 2 ? fitText(kind, 11, room) : ''
  const metaW = room - (kindText ? textWidth(`${kindText} · `, 11) : 0)
  const metaText = meta.map((_, i) => meta.slice(0, meta.length - i).join(' · ')).find(text => textWidth(text, 11) <= metaW) ?? ''
  const words = [
    kindText ? `<tspan class="${tc}">${xml(kindText)}</tspan>` : '',
    metaText ? `<tspan class="s">${kindText ? ' · ' : ''}${xml(metaText)}</tspan>` : '',
    failed ? `<tspan class="er">${kindText || metaText ? ' · ' : ''}${failed}</tspan>` : '',
  ].join('')
  return (
    leftOf(EDGE + stats.width + STAT_GAP / 2, (hasChip ? chip.body : '') + (words ? `<text x="${r1(x)}" y="12" font-size="11">${words}</text>` : '')) +
    (steps && stepsW > 30 ? leftOf(EDGE + barW, `<text class="s" x="0" y="${STEP_Y}" font-size="11">${xml(fitText(steps, 11, stepsW))}</text>`) : '') +
    atRight(EDGE, stats.body + bar)
  )
}

const runKey = (kind: string, W: number, a: AgentRun, lookId: Look): string =>
  [kind, lookId, W, a.id, a.status, a.type, a.description, a.model, a.costume, a.effort, a.round, a.stepDone, a.stepTotal, a.stepNote, a.endedAt]
    .concat([ctxOf(a), fmtCost(a.costUsd), progressOf(a) ?? '', kindOf(a)])
    .join(SEP)

const spriteCss = (lookId: Look, body: string, costume: Costume, isRunning: boolean, id: string, at: number): string =>
  inkCss(paletteOf(lookId), body, BADGE_INK, ALL_TIERS) + (isRunning ? crabCss([costume], crabPhase(id, at)) + liveCss(at) : '')

export const rowCrabSvg = (a: AgentRun, lookId: Look, at: number, place = 'crab'): string => {
  const isRunning = a.status === 'running'
  const costume = costumeOf(a.type, a.model, a.id, a.costume)
  const H = rowHeightOf(a)
  const accent = accentOf(a.type, costume)
  const key = slotOf([place, lookId, a.id, costume, accent, a.status, H].join(SEP))
  const hit = mountedHit(key, isRunning)
  if (hit !== undefined) return hit
  const x = 4
  const body = crab(x, CRAB_TOP, costume, false, isRunning, CRAB_SCALE, accent) + footBadge(x, CRAB_TOP, a.status, accent)
  return keepSprite(key, svg(CRAB_W, H, spriteCss(lookId, body, costume, isRunning, a.id, at), body))
}

export const rowDetailsSvg = (W: number, a: AgentRun, lookId: Look, hasStats = true): string => {
  const key = runKey(hasStats ? 'details' : 'about', W, a, lookId)
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  const body = `<g transform="translate(0 ${BODY_TOP})">${detailsOf(W - EDGE, a, tierOf(a.type), accentOfRun(a), hasStats)}</g>`
  return remember(key, fluidSvg(bodyHeightOf(a), inkCss(paletteOf(lookId), body, ROW_INK, ALL_TIERS), body))
}

export const plannedSvg = (W: number, pl: Planned, lookId: Look): string => {
  const textW = W - CRAB_W - EDGE - 18
  const meta = [TIER_EFFORT[pl.tier] ? `${TIER_EFFORT[pl.tier]} ${S.effort}` : '']
  if (pl.after.length) meta.push(`${S.after} ${pl.after.join(', ')}`)
  const key = ['plan', lookId, W, pl.n, pl.title, pl.tier, meta.join(' ')].join(SEP)
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  const body =
    crab(4, 7, pl.tier, true, false, CRAB_SCALE) +
    leftOf(EDGE + 14, `<text class="s" x="${CRAB_W}" y="18" font-size="13" font-weight="600">${xml(fitBold(`${pl.n}. ${pl.title}`, 13, textW))}</text>`) +
    `<text x="${CRAB_W}" y="34" font-size="11"><tspan class="${tierClass(pl.tier)}">${xml(pl.tier)}</tspan>` +
    `<tspan class="m"> · ${xml(meta.filter(Boolean).join(' · '))}</tspan></text>` +
    atRight(EDGE + 6, plannedMark(0, 16))
  return remember(key, fluidSvg(PLANNED_H, inkCss(paletteOf(lookId), body, PLANNED_INK, ALL_TIERS), body))
}

export type StripIcon = { key: string; costume: Costume; accent: Tier; state: StripState; alt: string }

const STATE_RANK: Readonly<Record<StripState, number>> = { running: 0, failed: 1, done: 2, planned: 3 }

export const stripIconsOf = (list: readonly AgentRun[], planned: readonly Planned[]): StripIcon[] => {
  const runIcon = (a: AgentRun): StripIcon => {
    const costume = costumeOf(a.type, a.model, a.id, a.costume)
    return { key: a.id, costume, accent: accentOf(a.type, costume), state: a.status, alt: `${a.description || a.type}: ${a.status}` }
  }
  const planIcon = (pl: Planned): StripIcon => ({
    key: `plan-${pl.n}`,
    costume: pl.tier,
    accent: pl.tier,
    state: 'planned',
    alt: `${pl.n}. ${pl.title}: ${S.isPlanned}`,
  })
  return [...[...list].reverse().map(runIcon), ...planned.map(planIcon)].sort((a, b) => STATE_RANK[a.state] - STATE_RANK[b.state])
}

const GHOST = '<filter id="gh"><feColorMatrix type="saturate" values="0"/></filter>'

export const stripCrabSvg = (ic: StripIcon, lookId: Look, at: number): string => {
  const isRunning = ic.state === 'running'
  const key = slotOf(['strip', lookId, ic.key, ic.costume, ic.accent, ic.state].join(SEP))
  const hit = mountedHit(key, isRunning)
  if (hit !== undefined) return hit
  const sprite = crab(1, 4, ic.costume, false, isRunning, 1, ic.accent)
  const body = (ic.state === 'planned' ? `${GHOST}<g filter="url(#gh)" opacity=".4">${sprite}</g>` : sprite) + footBadge(1, 4, ic.state, ic.accent)
  return keepSprite(key, svg(STRIP_CELL_W, COMPACT_H, spriteCss(lookId, body, ic.costume, isRunning, ic.key, at), body))
}

const STRIP_ORDER: readonly AgentStatus[] = ['done', 'failed', 'running']

const segmentOf = (status: AgentStatus, tc: string): string =>
  status === 'failed' ? 'class="er"' : status === 'running' ? `class="${tc}" fill-opacity="${RUNNING_TINT}"` : `class="${tc}"`

type Strip = { from: Len; width: Len; about: number }

const stripOf = ({ from, width, about }: Strip, y: number, statuses: readonly AgentStatus[], tc: string, clip = 'strip'): string => {
  const n = statuses.length
  if (!n || about < 12) return ''
  const sorted = STRIP_ORDER.flatMap(s => statuses.filter(t => t === s))
  const gaps = SEGMENT_GAP * (n - 1)
  const each = (about - gaps) / n
  const along = (k: number, px: number): Len => ({ share: from.share + width.share * k, px: from.px + width.px * k + px })
  if (each >= SEGMENT_MIN) {
    const rx = r1(Math.min(SEGMENT_H / 2, each / 2))
    const one = { share: width.share / n, px: (width.px - gaps) / n }
    return sorted
      .map((s, i) => `<rect ${segmentOf(s, tc)} ${span(along(i / n, (i * SEGMENT_GAP) / n), one)} y="${y}" height="${SEGMENT_H}" rx="${rx}"/>`)
      .join('')
  }
  let done = 0
  const parts = STRIP_ORDER.map(s => {
    const k = statuses.filter(t => t === s).length / n
    const part = k > 0 ? `<rect ${segmentOf(s, tc)} ${span(along(done, 0), { share: width.share * k, px: width.px * k })} y="${y}" height="${SEGMENT_H}"/>` : ''
    done += k
    return part
  }).join('')
  return (
    `<clipPath id="${clip}"><rect ${span(from, width)} y="${y}" height="${SEGMENT_H}" rx="${SEGMENT_H / 2}"/></clipPath>` +
    `<g clip-path="url(#${clip})"><rect class="k" ${span(from, width)} y="${y}" height="${SEGMENT_H}"/>${parts}</g>`
  )
}

export const sectionIconSvg = (key: SectionKey, lookId: Look): string => {
  const cacheKey = ['section', lookId, key].join(SEP)
  const hit = cache.get(cacheKey)
  if (hit !== undefined) return hit
  const body = SECTION_ICON[key]
  return remember(cacheKey, svg(SECTION_ICON_W, SECTION_H, inkCss(paletteOf(lookId), body, SECTION_INK, ALL_TIERS), body))
}

export const groupIconSvg = (tone: Tier, hasRail: boolean, lookId: Look): string => {
  const key = ['group-icon', lookId, tone, hasRail].join(SEP)
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  const tc = tierClass(tone)
  const body =
    `<rect class="${tc}" x="4" y="0" width="${BADGE}" height="${BADGE}" rx="7" opacity=".16"/>` +
    `<g class="${tc}">${FAN_OUT}</g>` +
    (hasRail ? `<rect class="${tc}" x="${RAIL_X}" y="${BADGE + 5}" width="2" height="${GROUP_H - BADGE - 5}" opacity="${RAIL_OPACITY}"/>` : '')
  return remember(key, svg(CRAB_W, GROUP_H, inkCss(paletteOf(lookId), body, [], ALL_TIERS), body))
}

const groupCounts = (g: Group): (readonly [string, boolean])[] =>
  (
    [
      [g.done ? `${g.done} ${S.isFinished}` : '', false],
      [g.failed ? `${g.failed} ${S.isFailed}` : '', true],
      [g.running ? `${g.running} ${S.isRunning}` : '', false],
    ] as const
  ).filter(([text]) => Boolean(text))

const phasedStripOf = (about: number, y: number, phases: readonly Phase[], tc: string): string => {
  const n = phases.reduce((sum, ph) => sum + ph.runs.length, 0)
  const fixed = (n - phases.length) * SEGMENT_GAP + (phases.length - 1) * PHASE_GAP
  let before = 0
  let gaps = 0
  return phases
    .map((ph, i) => {
      const k = ph.runs.length / n
      const own = (ph.runs.length - 1) * SEGMENT_GAP
      const from = { share: before, px: -before * (EDGE + fixed) + gaps }
      const width = { share: k, px: -k * (EDGE + fixed) + own }
      before += k
      gaps += own + PHASE_GAP
      return stripOf({ from, width, about: k * (about - fixed) + own }, y, ph.runs.map(a => a.status), tc, `strip${i}`)
    })
    .join('')
}

export const groupBodySvg = (W: number, g: Group, lookId: Look): string => {
  const statuses = g.runs.map(a => a.status)
  const cost = `≈${fmtCost(g.cost)}`
  const shape = g.phases.length ? g.phases.map(ph => ph.runs.map(a => a.status).join(',')).join('|') : statuses.join(',')
  const key = ['group', lookId, W, g.tone, cost, shape].join(SEP)
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  const textW = W - EDGE
  const room = textW - textWidth(cost, 11) * TEXT_ROOM - 12
  const counts = groupCounts(g)
  const full = counts.map(([text]) => text).join(' · ')
  const line =
    textWidth(full, 11) <= room
      ? counts.map(([text, isBad], i) => `<tspan class="${isBad ? 'er' : 's'}">${i ? ' · ' : ''}${xml(text)}</tspan>`).join('')
      : `<tspan class="s">${xml(fitText(full, 11, room))}</tspan>`
  const body =
    leftOf(EDGE + textWidth(cost, 11) * TEXT_ROOM, `<text x="0" y="12" font-size="11">${line}</text>`) +
    atRight(EDGE, `<text class="m" x="0" y="12" text-anchor="end" font-size="11">${xml(cost)}</text>`) +
    (g.phases.length ? phasedStripOf(textW, 20, g.phases, tierClass(g.tone)) : stripOf({ from: { share: 0, px: 0 }, width: { share: 1, px: -EDGE }, about: textW }, 20, statuses, tierClass(g.tone)))
  return remember(key, fluidSvg(GROUP_BODY_H, inkCss(paletteOf(lookId), body, GROUP_INK, ALL_TIERS), body))
}

export const ruleSvg = (inset: number, lookId: Look): string => {
  const body = `<rect class="lf" ${span({ share: 0, px: inset }, { share: 1, px: -inset })} y="0" height="1"/>`
  return fluidSvg(1, inkCss(paletteOf(lookId), body, ['lf'], []), body)
}

export const railOf = (heights: readonly number[]): { height: number; end: number } => {
  const height = heights.reduce((h, n) => h + n, 0)
  const last = heights.at(-1)
  return { height, end: last ? r1(height - last / 2 - 1.5) : 0 }
}

export const phaseHeadSvg = (W: number, ph: Phase, tone: Tier, lookId: Look): string => {
  const statuses = ph.runs.map(a => a.status)
  const key = ['phase', lookId, W, tone, ph.name, statuses.join(',')].join(SEP)
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  const tc = tierClass(tone)
  const count = `${ph.done + ph.failed}/${ph.runs.length}`
  const failed = ph.failed ? ` · ${ph.failed} ${S.isFailed}` : ''
  const right = textWidth(`${count}${failed}`, 11) * TEXT_ROOM
  const nameW = Math.max(0, W - EDGE - right - 16)
  const name = fitBold(ph.name, 12, nameW)
  const dotsX = 4 + textWidth(name, 12) * 1.08 + 8
  const dotsRoom = W - EDGE - right - 12 - dotsX
  const sorted = STRIP_ORDER.flatMap(st => statuses.filter(t => t === st))
  const dots =
    sorted.length * (DOT + DOT_GAP) <= dotsRoom
      ? sorted.map((st, i) => `<rect ${segmentOf(st, tc)} x="${r1(dotsX + i * (DOT + DOT_GAP))}" y="${17 - DOT / 2}" width="${DOT}" height="${DOT}" rx="1.5"/>`).join('')
      : ''
  const body =
    leftOf(EDGE + right, `<text class="${tc}" x="4" y="21" font-size="12" font-weight="600">${xml(name)}</text>${dots}`) +
    atRight(EDGE, `<text x="0" y="21" text-anchor="end" font-size="11"><tspan class="s">${xml(count)}</tspan>${failed ? `<tspan class="er">${xml(failed)}</tspan>` : ''}</text>`)
  return remember(key, fluidSvg(PHASE_H, inkCss(paletteOf(lookId), body, GROUP_INK, ALL_TIERS), body))
}

export const railSvg = (height: number, end: number, tone: Tier, lookId: Look): string => {
  const key = ['rail', lookId, height, end, tone].join(SEP)
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  const body = `<path class="${tierClass(tone)}" opacity="${RAIL_OPACITY}" d="M${RAIL_X} 0h2v${r1(end - 1)}a1 1 0 0 1-2 0z"/>`
  return remember(key, svg(RAIL_W, height, inkCss(paletteOf(lookId), body, [], ALL_TIERS), body))
}
