import { describe, expect, test } from 'claude-code/testing'

import type { SessionMessage } from 'claude-code'

import type { AgentRun } from '../types'

import { importedCostumes } from '../hooks/lib/generated-costumes'
import { posedCostumes } from '../hooks/lib/generated-poses'
import {
  CRAB_W,
  bodyHeightOf,
  DONE_H,
  groupBodySvg,
  headerHeight,
  headerSvg,
  paneWidth,
  plannedSvg,
  PHASE_H,
  phaseHeadSvg,
  railOf,
  ROW_H,
  nextPaint,
  rowCrabSvg,
  rowDetailsSvg,
  rowHeightOf,
  stripCrabSvg,
  stripIconsOf,
  stripLayout,
  summaryText,
} from '../hooks/lib/draw-pane'
import { crabCss, crabPhase, LOOP_MS } from '../hooks/lib/crab'
import { blank, label, merge, readProgress, readStep } from '../hooks/lib/flow'
import { fitBold, fitText, fmtCost, fmtSpan, textWidth } from '../hooks/lib/format'
import { toolsHeight, toolsSvg } from '../hooks/lib/draw-history'
import { briefOf, commandLine, historyOf, toolName } from '../hooks/lib/history'
import { agentLogPaths, extendedLog, logToExtend, messagesIn, NO_LOG, spansOf, withoutImages } from '../hooks/lib/transcript'
import type { ToolItem } from '../hooks/lib/history'
import { compactWindowsOf, contextPercentOf, costOf, modelName, modelTone, ratesOf, windowOf } from '../hooks/lib/model'
import { lookOfTheme, paletteCss, paletteOf } from '../hooks/lib/palette'
import { COSTUMES_BY_MODEL, addRun, applyStep, costumeOf, crewOf, finishRun, newCostumeOf, sharesOf, tierOf, totalsOf } from '../hooks/lib/runs'
import type { Costume } from '../hooks/lib/runs'
import { plural } from '../hooks/lib/strings'
import { groupsOf, isGroupOpen, linesOf, noteWorkflow, phaseNameOf, readWorkflowCall, readWorkflowResult, sectionsOf, shortTitleOf, withOpen, workflowIdOf } from '../hooks/lib/workflows'
import type { Item } from '../hooks/lib/workflows'
import { isEndLost, NO_PLACE, placeAfter, samePlace } from '../hooks/lib/place'

const run = (over: Partial<AgentRun>): AgentRun => ({
  id: 'a1',
  agentId: 'a1',
  type: 'aura-flow:aura-careful',
  description: 'Fix the thing',
  model: 'claude-opus-5-5',
  status: 'running',
  startedAt: 0,
  contextTokens: 12_000,
  contextMax: 1_000_000,
  tokens: 50_000,
  costUsd: 0.42,
  steps: 3,
  round: 1,
  ...over,
})

const tool = (over: Partial<ToolItem>): ToolItem => ({
  kind: 'tool',
  tool: 'Read',
  title: '',
  isCode: true,
  detail: '',
  outcome: '',
  meta: '',
  plus: 0,
  minus: 0,
  state: 'ok',
  error: '',
  count: 1,
  ...over,
})

const segmentsOf = (drawing: string, W: number): { from: number; to: number }[] => {
  const px = (share?: string, sign?: string, n?: string): number => (Number(share) * W) / 100 + (sign === '-' ? -1 : 1) * Number(n)
  return [...drawing.matchAll(/x:calc\(([\d.]+)% ([+-]) ([\d.]+)px\);width:calc\(([\d.]+)% ([+-]) ([\d.]+)px\)/g)].map(m => {
    const from = px(m[1], m[2], m[3])
    return { from, to: from + px(m[4], m[5], m[6]) }
  })
}

const cents = (usd: number): number => Math.round(usd * 1e7)

describe('prices and context windows', () => {
  test('current models carry the current rates', () => {
    expect(ratesOf('claude-opus-5-5')).toEqual([4, 20, 0.2, 5])
    expect(ratesOf('claude-fable-5-1')).toEqual([10, 50, 0.25, 12.5])
    expect(ratesOf('claude-fable-5-2')).toEqual([8, 40, 0.2, 10])
    expect(ratesOf('claude-mythos-5-2')).toEqual([8, 40, 0.2, 10])
    expect(ratesOf('global.anthropic.claude-fable-5-2')).toEqual([8, 40, 0.2, 10])
    expect(ratesOf('claude-fable-5')).toEqual([10, 50, 1, 12.5])
    expect(ratesOf('claude-sonnet-5-5')).toEqual([2, 10, 0.1, 2.5])
    expect(ratesOf('claude-sonnet-5')).toEqual([2, 10, 0.2, 2.5])
    expect(ratesOf('claude-sonnet-4-6')).toEqual([3, 15, 0.3, 3.75])
    expect(ratesOf('claude-opus-4-5-20251101')).toEqual([5, 25, 0.5, 6.25])
    expect(ratesOf('claude-opus-4-1-20250805')).toEqual([15, 75, 1.5, 18.75])
    expect(ratesOf('claude-haiku-4-5-20251001')).toEqual([1, 5, 0.1, 1.25])
    expect(ratesOf('claude-3-5-haiku-20241022')).not.toEqual(ratesOf('claude-haiku-5-5'))
  })

  test('cost prices each token kind once, and an hour-long cache write at twice the input rate', () => {
    const M = 1_000_000
    expect(cents(costOf('claude-opus-5-5', { input_tokens: M, output_tokens: M, cache_read_input_tokens: M, cache_creation_input_tokens: M }))).toBe(cents(29.2))
    expect(cents(costOf('claude-opus-5-5', { cache_creation_input_tokens: M, ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: M }))).toBe(cents(8))
    expect(cents(costOf('claude-opus-5-5', { cache_creation_input_tokens: M, ephemeral_5m_input_tokens: M / 2, ephemeral_1h_input_tokens: M / 2 }))).toBe(cents(6.5))
    expect(cents(costOf('claude-haiku-5-5', { input_tokens: 100_000 }))).toBe(cents(0.01))
    expect(cents(costOf('claude-haiku-5-5', { input_tokens: 100_001 }))).toBe(cents(0.0500005))
    expect(cents(costOf('claude-haiku-5-5', { input_tokens: 300_000 }, true))).toBe(cents(0.03))
    const ended = finishRun(run({ steps: 0, model: 'claude-haiku-5-5' }), true, 9, { model: 'claude-haiku-5-5', input_tokens: 300_000 })
    expect(cents(ended.costUsd)).toBe(cents(0.03))
  })

  test('the 5.6 models are priced, named, toned and dressed like their line', () => {
    expect(ratesOf('claude-opus-5-6')).toEqual([4, 20, 0.2, 5])
    expect(ratesOf('claude-sonnet-5-6')).toEqual([2, 10, 0.1, 2.5])
    expect(windowOf('claude-opus-5-6')).toBe(1_000_000)
    expect(windowOf('claude-sonnet-5-6')).toBe(1_000_000)
    expect(modelName('global.anthropic.claude-opus-5-6')).toBe('Opus 5.6')
    expect(['claude-opus-5-6', 'claude-sonnet-5-6', 'claude-mythos-5-2', 'claude-3-5-haiku-20241022', 'mystery'].map(modelTone)).toEqual(['heavy', 'medium', 'fable', 'light', 'other'])
    expect(newCostumeOf('Explore', 'claude-mythos-5-2', () => 0)).toBe('fable-wizard')
    expect(newCostumeOf('Explore', 'global.anthropic.claude-sonnet-5-6', () => 0)).toBe('sonnet-chef')
  })

  test("Claude Code's own agent cost wins over the price table and survives a restart of its count", () => {
    const step = { input_tokens: 1_000_000 }
    const first = applyStep(run({ steps: 0, costUsd: 0 }), 'claude-opus-5-6', undefined, step, {}, { usd: 8, window: 500_000 })
    expect(first.costUsd).toBe(8)
    expect(first.contextMax).toBe(500_000)
    const second = applyStep(first, 'claude-opus-5-6', undefined, step, {}, { usd: 16 })
    expect(second.costUsd).toBe(16)
    const restarted = applyStep(second, 'claude-opus-5-6', undefined, step, {}, { usd: 3 })
    expect(restarted.costUsd).toBe(19)
    expect(finishRun(restarted, true, 9, undefined, { usd: 4 }).costUsd).toBe(20)
    expect(finishRun(restarted, true, 9).costUsd).toBe(19)
    const priced = applyStep(run({ steps: 0, costUsd: 0 }), 'claude-opus-5-6', undefined, step, {}, { usd: undefined })
    expect(priced.costUsd).toBe(4)
  })

  test('Haiku 5.5 bills long prompts at the higher tier', () => {
    expect(ratesOf('claude-haiku-5-5', 20_000)[0]).toBe(0.1)
    expect(ratesOf('claude-haiku-5-5', 150_000)[0]).toBe(0.5)
  })

  test('windows follow the model generation', () => {
    expect(windowOf('claude-haiku-5-5')).toBe(1_000_000)
    expect(windowOf('claude-haiku-4-5')).toBe(200_000)
    expect(windowOf('claude-sonnet-4-5')).toBe(200_000)
    expect(windowOf('claude-sonnet-4-5[1m]')).toBe(1_000_000)
    expect(windowOf('claude-opus-4-6')).toBe(1_000_000)
    expect(windowOf('claude-fable-5-1')).toBe(1_000_000)
    const limits = compactWindowsOf({ 'claude-opus-5-5': { effortLevel: 'high', autoCompactWindow: 300_000 }, 'claude-haiku-4-5': { autoCompactWindow: 900_000 }, x: 'y' })
    expect(limits).toEqual({ 'claude-opus-5-5': 300_000, 'claude-haiku-4-5': 900_000 })
    expect(windowOf('claude-opus-5-5', limits)).toBe(300_000)
    expect(windowOf('claude-opus-5-5[1m]', limits)).toBe(300_000)
    expect(windowOf('us.anthropic.claude-opus-5-5-v1:0', limits)).toBe(300_000)
    expect(windowOf('claude-haiku-4-5', limits)).toBe(200_000)
    expect(windowOf('claude-sonnet-5-5', limits)).toBe(1_000_000)
    expect(compactWindowsOf(undefined)).toEqual({})
  })
})

describe('model input is checked', () => {
  test('totals, tasks and titles are capped', () => {
    const input = readProgress({
      title: '  Big job  ',
      total: 1e9,
      done: -4,
      tasks: Array.from({ length: 80 }, (_, i) => ({ title: `Task ${i}`, tier: 'light' })),
    })
    expect(input.title).toBe('Big job')
    expect(input.total).toBe(50)
    expect(input.done).toBe(0)
    expect(input.tasks).toHaveLength(50)
  })

  test('malformed fields are dropped instead of throwing', () => {
    const input = readProgress({
      title: 42,
      phase: 'nope',
      tasks: [{ title: 7 }, { title: 'Real', tier: '__proto__', after: 'x' }, null, { title: 'Next', tier: 'constructor', after: [1, 1.4, -3, 99] }],
    })
    expect(input.title).toBeUndefined()
    expect(input.phase).toBeUndefined()
    expect(input.tasks).toEqual([
      { title: 'Real', tier: 'other', after: [] },
      { title: 'Next', tier: 'other', after: [1, 50] },
    ])
    expect(readStep({ done: 'two', total: 0, note: 5 })).toEqual({ total: 1 })
  })

  test('a non-object event reads as empty', () => {
    expect(readProgress(undefined)).toEqual({})
    expect(readStep(null)).toEqual({})
  })

  test('merge keeps done within total and a new title starts over', () => {
    const first = merge(null, { title: 'One', total: 3, done: 9 })
    expect(first.done).toBe(3)
    const second = merge(first, { title: 'Two' })
    expect(second.total).toBe(0)
    expect(second.title).toBe('Two')
  })
})

describe('labels and crew', () => {
  test('workers in flight show when no total is known', () => {
    expect(label({ ...blank(), phase: 'delegate' }, 2)).toBe('Tasks 2 running')
    expect(label({ ...blank(), phase: 'delegate', total: 4, done: 1 }, 2)).toBe('Tasks 1/4')
  })

  test('only aura workers count as workers', () => {
    const list = [run({}), run({ id: 'b', agentId: 'b', type: 'Explore' }), run({ id: 'c', agentId: 'c', status: 'done' })]
    expect(crewOf(list)).toEqual({ running: 2, workers: 1 })
  })

  test('tiers resolve without trusting prototype keys', () => {
    expect(tierOf('aura-flow:aura-careful')).toBe('careful')
    expect(tierOf('aura-fable')).toBe('fable')
    expect(tierOf('aura-__proto__')).toBe('other')
    expect(tierOf('constructor')).toBe('other')
    expect(costumeOf('Explore')).toBe('explore')
  })

  test('a known model picks one costume once, while an unknown model stays plain', () => {
    expect(newCostumeOf('aura-heavy', 'claude-fable-5-1', () => 0)).toBe('fable-wizard')
    expect(newCostumeOf('aura-heavy', 'claude-haiku-5-5', () => 0.999)).toBe('haiku-pilot')
    expect(newCostumeOf('aura-heavy', 'gpt-6.1-sol', () => 0)).toBe('other')
    expect(costumeOf('aura-heavy', 'gpt-6.1-sol', 'a1')).toBe('other')
    const [spawned] = addRun([], { description: 'Draw icons', subagentType: 'aura-heavy', tool_use_id: 't1' }, { agentId: 'a1', model: 'claude-opus-5-5' }, 0)
    expect(spawned?.costume).toMatch(/^opus-/)
    expect(costumeOf(spawned?.type ?? '', spawned?.model, spawned?.id, spawned?.costume)).toBe(spawned?.costume)
  })

  test('English plurals', () => {
    expect(plural(1, 'agent', 'agents')).toBe('agent')
    expect(plural(2, 'agent', 'agents')).toBe('agents')
  })
})

describe('drawing', () => {
  test('agent rows are small and cached', () => {
    const a = run({ status: 'done', endedAt: 5_000 })
    const first = rowDetailsSvg(558, a, 'chatgpt')
    expect(first.length).toBeLessThan(6_000)
    expect(rowDetailsSvg(558, a, 'chatgpt')).toBe(first)
  })

  test('a finished run drops its last step report, a failed one keeps it', () => {
    const reported = { stepDone: 4, stepTotal: 6, stepNote: 'Run verify', endedAt: 5_000 }
    expect(rowDetailsSvg(558, run({ ...reported, status: 'done' }), 'claude')).not.toContain('4/6')
    expect(rowDetailsSvg(558, run({ ...reported, status: 'failed' }), 'claude')).toContain('4/6 · Run verify')
    expect(rowDetailsSvg(558, run({ ...reported, status: 'running', endedAt: undefined }), 'claude')).toContain('4/6 · Run verify')
  })

  test('a still crab carries no animation css', () => {
    expect(rowCrabSvg(run({ status: 'done', endedAt: 5_000 }), 'claude', 0)).not.toContain('@keyframes sa')
    expect(rowCrabSvg(run({}), 'claude', 0)).toContain('@keyframes sa')
  })

  test('imported art uses safe runtime bounds and keeps the canonical crab plus its tier CSS', () => {
    expect(Object.keys(importedCostumes)).toHaveLength(14)
    expect(Object.keys(posedCostumes)).toHaveLength(12)
    const posed = Object.values(posedCostumes).flatMap(({ still, poses }) => poses.map(pose => [...still, ...pose]))
    for (const art of [...Object.values(importedCostumes), ...posed]) {
      let accents = 0
      let cells = 0
      for (const [color, runs] of art) {
        expect(color).not.toBe('#2f7de1')
        for (const run of runs.split(' ')) {
          const [x = 0, y = 0, width = 0] = run.split(',').map(Number)
          expect(x).toBeGreaterThanOrEqual(0)
          expect(x + width).toBeLessThanOrEqual(31)
          expect(y).toBeGreaterThanOrEqual(0)
          expect(y).toBeLessThanOrEqual(21)
          cells += width
          if (color === '#00ffff') accents += width
        }
      }
      expect(accents).toBeGreaterThanOrEqual(2)
      expect(accents * 3).toBeLessThanOrEqual(cells * 2)
    }
    const icon = rowCrabSvg(run({ type: 'general-purpose', model: 'claude-fable-5-1', costume: 'fable-wizard' }), 'claude', 0)
    expect(icon).toContain('M7 10h16v12h-16z')
    expect(icon).toContain('.tf{fill:')
  })

  test('every costume in a series is drawn, and no drawn costume is left out', () => {
    const inSeries = new Set<string>(Object.values(COSTUMES_BY_MODEL).flat())
    expect(inSeries.size).toBe(32)
    const drawnInCode = ['fable-astronaut', 'opus-detective', 'opus-engineer', 'sonnet-chef', 'haiku-racer', 'haiku-pirate']
    expect([...drawnInCode, ...Object.keys(importedCostumes), ...Object.keys(posedCostumes)].sort()).toEqual([...inSeries].sort())
  })

  test('a posed crab shows one pose at a time while it works, and only the resting one after', () => {
    for (const [costume, { poses, beats }] of Object.entries(posedCostumes)) {
      expect(beats).toHaveLength(24)
      expect(beats[0]).toBe('0')
      const working = rowCrabSvg(run({ id: `${costume}-w`, costume }), 'claude', 0)
      const finished = rowCrabSvg(run({ id: `${costume}-d`, costume, status: 'done', endedAt: 5_000 }), 'claude', 0)
      const shownAt = (pose: number, beat: number): number => {
        const frames = [...(working.split(`@keyframes ${costume}-${pose}{`)[1]?.split('}}')[0] ?? '').matchAll(/([\d.]+)%\{visibility:(\w+)/g)]
        return frames.filter(([, percent]) => Number(percent) <= (beat / 24) * 100 + 0.01).at(-1)?.[2] === 'visible' ? 1 : 0
      }
      for (let beat = 0; beat < 24; beat += 1) {
        expect(poses.map((_, pose) => shownAt(pose, beat))).toEqual(poses.map((_, pose) => (Number(beats[beat]) === pose ? 1 : 0)))
      }
      expect(working).toContain('<g class="p1" visibility="hidden">')
      expect(finished).toContain('<g class="p0">')
      expect(finished).not.toMatch(/class="p[12]"|@keyframes/)
    }
  })

  test('the costume accent of a worker wears its own tier colour', () => {
    const worker = rowCrabSvg(run({ type: 'aura-flow:aura-careful', model: 'claude-fable-5-1', costume: 'fable-wizard' }), 'claude', 0)
    expect(worker).toContain('<path class="tc"')
    expect(worker).toContain('.tc{fill:')
    expect(worker).not.toContain('.tf{fill:')
  })

  test('each drawing carries only the colour rules it uses', () => {
    const finished = rowDetailsSvg(500, run({ status: 'done', endedAt: 5_000 }), 'claude')
    expect(finished).not.toContain('.go{')
    expect(finished).not.toContain('.no{')
    expect(finished).not.toContain('.er{')
    expect(finished).not.toContain('.live')
    const crab = rowCrabSvg(run({ status: 'done', endedAt: 5_000 }), 'claude', 0)
    expect(crab).toContain('.go{')
    expect(crab).not.toContain('.er{')
    expect(crab).not.toContain('font-family')
  })

  test('the header adds a session tile once the session total is known', () => {
    const totals = { cost: 5.16, tokens: 14_500_000 }
    const withTotal = headerSvg(600, 'Aura flow', totals, 250.47, null, 'claude')
    expect(withTotal).toContain('>Session cost<')
    expect(withTotal).toContain('>Agent cost<')
    expect(withTotal).toContain('>≈$250.47<')
    expect(withTotal).toContain('≈$5.16')
    expect(headerSvg(600, 'Aura flow', totals, null, null, 'claude')).not.toContain('Session')
  })

  test('the header shows the main session context, in red once it runs high', () => {
    const totals = { cost: 5.16, tokens: 14_500_000 }
    const rowsOf = (svg: string): number => new Set([...svg.matchAll(/y="([\d.]+)" font-size="[\d.]+" font-weight="600">/g)].map(m => m[1])).size
    const calm = headerSvg(472, '', totals, 18.5, 34, 'claude')
    expect(calm).toContain('>Main context<')
    expect(calm).toMatch(/class="t" x="[\d.]+" y="[\d.]+" font-size="[\d.]+" font-weight="600">34%</)
    expect((calm.match(/class="tile ln"/g) ?? []).length).toBe(1)
    expect(calm).not.toContain('>Time<')
    expect(rowsOf(calm)).toBe(1)
    const hot = headerSvg(600, '', totals, 18.5, 91, 'claude')
    expect(hot).toMatch(/class="er" x="[\d.]+" y="[\d.]+" font-size="[\d.]+" font-weight="600">91%</)
    expect(hot).toMatch(/<rect class="er" x="[\d.]+" y="[\d.]+" width="[\d.]+" height="4"/)
    expect(rowsOf(headerSvg(300, '', totals, 18.5, 34, 'claude'))).toBe(2)
  })

  test('a narrow header wraps its cells instead of squeezing the numbers', () => {
    const totals = { cost: 5.16, tokens: 14_500_000 }
    for (const W of [240, 359, 360, 600]) {
      const svg = headerSvg(W, 'Aura flow', totals, 12_345.67, null, 'claude')
      const values = [...svg.matchAll(/<svg x="([\d.]+)%" overflow="visible">(?:(?!<\/svg>).)*?<text class="t" x="12" y="([\d.]+)" font-size="([\d.]+)" font-weight="600">([^<]+)</g)].map(
        ([, share, y, size, value]) => ({ x: (Number(share) * W) / 100 + 12, y: Number(y), size: Number(size), value: value ?? '' }),
      )
      expect(values.length).toBe(3)
      for (const cell of values) {
        const next = values.filter(o => o.y === cell.y && o.x > cell.x).map(o => o.x)
        const edge = (next.length ? Math.min(...next) : W + 12) - 24
        expect(cell.size).toBeGreaterThanOrEqual(12)
        expect(cell.x + textWidth(cell.value, cell.size)).toBeLessThanOrEqual(edge + 0.01)
      }
      expect(svg).toContain(`height="${headerHeight(W, 'Aura flow', 12_345.67, null)}"`)
    }
    expect(headerHeight(240, 'Aura flow', 1, null)).toBeGreaterThan(headerHeight(600, 'Aura flow', 1, null))
    expect(headerHeight(600, 'Aura flow', null, null)).toBe(92)
  })

  test('the compact strip carries the session total and leaves room for it', () => {
    const totals = { cost: 1, tokens: 1_000 }
    const strip = stripLayout(600, '⊞ Expand', 30, totals, 250.47, 34)
    expect(summaryText(strip.summary)).toContain('session ≈$250.47 · main ctx 34%')
    expect(strip.fit).toBeLessThan(stripLayout(600, '⊞ Expand', 30, totals, null, null).fit)
  })

  test('the compact strip drops the least needed totals before its crabs, and keeps a hot context', () => {
    const totals = { cost: 17.74, tokens: 4_400_000 }
    const narrow = stripLayout(300, '⊞ Expand', 11, totals, 17.07, 22)
    expect(summaryText(narrow.summary)).not.toContain('4.4M')
    expect(narrow.fit).toBeGreaterThanOrEqual(2)
    expect(summaryText(stripLayout(900, '⊞ Expand', 11, totals, 17.07, 22).summary)).toBe('≈$17.74 · 4.4M · session ≈$17.07 · main ctx 22%')
    const hot = stripLayout(312, '⊞ Expand', 12, totals, 17.07, 86)
    expect(hot.summary.some(part => part.isHot && part.text === 'main ctx 86%')).toBe(true)
  })

  test('strip crabs keep their drawing across redraws and mark every state outside the costume', () => {
    const list = [
      run({ id: 'sa', agentId: 'sa' }),
      run({ id: 'sb', agentId: 'sb', status: 'done', endedAt: 5_000 }),
      run({ id: 'sc', agentId: 'sc', status: 'failed', endedAt: 5_000 }),
    ]
    const icons = stripIconsOf(list, [{ n: 1, title: 'Later', tier: 'light', after: [] }])
    expect(icons.map(ic => ic.state)).toEqual(['running', 'failed', 'done', 'planned'])
    for (const ic of icons) expect(stripCrabSvg(ic, 'claude', 1_000)).toBe(stripCrabSvg({ ...ic }, 'claude', 7_777))
    const [running, failed, done, planned] = icons.map(ic => stripCrabSvg(ic, 'claude', 1_000))
    expect(running).toContain('class="live')
    expect(running).toContain(' run"')
    expect(failed).toContain('class="er"')
    expect(done).toContain('class="go"')
    expect(planned).toContain('feColorMatrix')
    expect(planned).not.toContain(' run"')
  })

  test('a bar shows real progress only', () => {
    const stepped = rowDetailsSvg(558, run({ stepDone: 2, stepTotal: 5 }), 'claude')
    expect(stepped).toMatch(/<rect class="tc" x="-[\d.]+" y="26" width="/)
    expect(rowHeightOf(run({ stepDone: 2, stepTotal: 5 }))).toBe(ROW_H)
    const working = rowDetailsSvg(558, run({ type: 'general-purpose' }), 'claude')
    expect(working).not.toContain('y="26"')
    expect(working).not.toContain('@keyframes sl')
    expect(working).toContain(`height="${bodyHeightOf(run({ type: 'general-purpose' }))}"`)
    for (const status of ['done', 'failed'] as const) {
      const ended = run({ status, endedAt: 5_000, stepDone: 4, stepTotal: 6 })
      const over = rowDetailsSvg(558, ended, 'claude')
      expect(over).not.toContain('y="26"')
      expect(over).toContain(`height="${bodyHeightOf(ended)}"`)
      expect(rowHeightOf(run({ status }))).toBe(DONE_H)
    }
    expect(rowHeightOf(run({}))).toBe(DONE_H)
  })

  test('a redraw with the same numbers keeps the drawing, and a new one picks up the motion where the clock is', () => {
    const working = run({ id: 'pulse', agentId: 'pulse', type: 'general-purpose' })
    const first = rowCrabSvg(working, 'claude', 10_000)
    expect(first).toContain('.live{animation:p 1.6s steps(1) infinite;animation-delay:-0.400s}')
    expect(first).toContain(`.run,.run *{animation-delay:-${(crabPhase('pulse', 10_000) / 1000).toFixed(3)}s!important}`)
    expect(rowCrabSvg({ ...working, costUsd: 9, steps: 99 }, 'claude', 11_000)).toBe(first)
    expect(rowCrabSvg(working, 'claude', 11_000)).toContain('.run .la{animation')
    const stepped = rowCrabSvg({ ...working, stepDone: 1, stepTotal: 4 }, 'claude', 11_000)
    expect(stepped).not.toBe(first)
    expect(stepped).toContain('animation-delay:-1.400s}')
    expect(stepped).toContain(`.run,.run *{animation-delay:-${(crabPhase('pulse', 11_000) / 1000).toFixed(3)}s!important}`)
    const details = rowDetailsSvg(500, working, 'claude')
    expect(rowDetailsSvg(500, working, 'claude')).toBe(details)
    expect(details).not.toContain('animation')
  })

  test('a running crab drawn again after a frame without it starts from where the clock is', () => {
    const working = run({ id: 'remount', agentId: 'remount', type: 'general-purpose' })
    const ended = run({ id: 'rested', agentId: 'rested', status: 'done', endedAt: 5_000 })
    const phaseOf = (at: number) => `.run,.run *{animation-delay:-${(crabPhase('remount', at) / 1000).toFixed(3)}s!important}`
    nextPaint('desktop')
    const first = rowCrabSvg(working, 'claude', 10_000)
    const rest = rowCrabSvg(ended, 'claude', 10_000)
    nextPaint('desktop')
    expect(rowCrabSvg(working, 'claude', 10_700)).toBe(first)
    nextPaint('mobile')
    const elsewhere = rowCrabSvg(working, 'claude', 10_900)
    expect(elsewhere).toContain(phaseOf(10_900))
    nextPaint('desktop')
    nextPaint('desktop')
    const back = rowCrabSvg(working, 'claude', 12_300)
    expect(back).not.toBe(first)
    expect(back).toContain(phaseOf(12_300))
    expect(rowCrabSvg(ended, 'claude', 12_300)).toBe(rest)
    nextPaint('mobile')
    expect(rowCrabSvg(working, 'claude', 12_400)).toBe(elsewhere)
    nextPaint('')
  })

  test('a crab on screen keeps its drawing when the other drawings overflow their cache', () => {
    const working = run({ id: 'steady', agentId: 'steady', type: 'general-purpose' })
    nextPaint('overflow')
    const first = rowCrabSvg(working, 'claude', 5_000)
    for (let n = 0; n < 450; n++) rowDetailsSvg(300 + n, working, 'claude')
    nextPaint('overflow')
    expect(rowCrabSvg(working, 'claude', 6_000)).toBe(first)
  })

  test('a crab hidden while many others were drawn comes back on the clock', () => {
    const phaseOf = (at: number) => `.run,.run *{animation-delay:-${(crabPhase('hidden', at) / 1000).toFixed(3)}s!important}`
    const hidden = run({ id: 'hidden', agentId: 'hidden', type: 'general-purpose' })
    nextPaint('crowd')
    rowCrabSvg(hidden, 'claude', 1_000)
    nextPaint('crowd')
    for (let n = 0; n < 420; n++) rowCrabSvg(run({ id: `c${n}`, agentId: `c${n}`, type: 'general-purpose' }), 'claude', 1_000)
    nextPaint('crowd')
    expect(rowCrabSvg(hidden, 'claude', 60_000)).toContain(phaseOf(60_000))
  })

  test('full-width drawings stretch to the pane instead of a guessed width', () => {
    const totals = { cost: 5, tokens: 1_000 }
    const shares = sharesOf([run({ id: 'a', costUsd: 3 }), run({ id: 'b', model: 'claude-haiku-5-5', costUsd: 1 })])
    const agents = [run({ id: 'a', workflow: 'w9' }), run({ id: 'b', workflow: 'w9', status: 'done', endedAt: 5_000 })]
    const g = groupsOf(agents, []).get('w9')
    if (!g) throw new Error('no group')
    const drawings = [
      headerSvg(344, '', totals, 5, 20, 'claude', shares),
      rowDetailsSvg(344, run({ stepDone: 1, stepTotal: 3 }), 'claude'),
      groupBodySvg(344, g, 'claude'),
      phaseHeadSvg(344, { name: 'Read', runs: agents, done: 1, failed: 0, running: 1 }, 'medium', 'claude'),
      plannedSvg(344, { n: 1, title: 'Docs', tier: 'light', after: [] }, 'claude'),
      toolsSvg(344, [tool({ title: 'src/index.ts', meta: '12 lines' })], 'medium', 'claude'),
    ]
    for (const drawing of drawings) {
      expect(drawing).toMatch(/^<svg xmlns="[^"]+" width="100%" height="\d+">/)
      expect(drawing).not.toContain('viewBox')
      expect(drawing).toContain('<svg x="100%" overflow="visible">')
      expect(drawing).toMatch(/<svg x="-[\d.]+" width="100%" height="100%">/)
    }
    for (const W of [344, 391, 1_000]) {
      const bar = segmentsOf(groupBodySvg(344, g, 'claude'), W)
      expect(bar.length).toBe(2)
      expect(Math.round(bar[0]?.from ?? -1)).toBe(0)
      expect(Math.round(bar[1]?.to ?? 0)).toBe(W - 6)
    }
  })

  test('costs keep two decimals below $100 and whole dollars from there', () => {
    expect(fmtCost(0)).toBe('$0.00')
    expect(fmtCost(12.5)).toBe('$12.50')
    expect(fmtCost(99.99)).toBe('$99.99')
    expect(fmtCost(99.999)).toBe('$100')
    expect(fmtCost(251.1)).toBe('$251')
  })

  test('on a narrow row the kind and model give way so nothing runs into the stats', () => {
    const plain = (svgText: string) => svgText.replace(/<[^>]+>/g, '').replaceAll('&amp;', '&')
    for (const W of [200, 240, 280, 320]) {
      for (const a of [
        run({ type: 'feature-dev:code-architect', status: 'failed', endedAt: 5_000, costUsd: 12.34 }),
        run({ type: 'general-purpose', status: 'failed', endedAt: 5_000, costUsd: 12.34 }),
        run({ type: 'Explore', costUsd: 2.5 }),
        run({ type: 'исследование-рынка', status: 'failed', endedAt: 5_000, costUsd: 3.5 }),
      ]) {
        const out = rowDetailsSvg(W - CRAB_W, a, 'claude')
        const rightAt = out.indexOf('<svg x="100%"')
        const spans = [...out.matchAll(/<text([^>]*y="12"[^>]*)>(.*?)<\/text>/g)].map(m => {
          const text = plain(m[2] ?? '')
          const x = Number(/ x="(-?[\d.]+)"/.exec(m[1] ?? '')?.[1]) + (rightAt >= 0 && m.index > rightAt ? W - CRAB_W - 6 : 0)
          const w = textWidth(text, 11)
          return m[1]?.includes('text-anchor="end"') ? { text, from: x - w, to: x } : { text, from: x, to: x + w }
        })
        if (a.status === 'failed') expect(spans.map(s => s.text).join(' ')).toContain('failed')
        spans.sort((p, q) => p.from - q.from)
        for (const [i, s] of spans.entries()) expect(s.from).toBeGreaterThanOrEqual(i ? (spans[i - 1]?.to ?? 0) + 4 : 0)
        expect(spans.at(-1)?.to ?? 0).toBeLessThanOrEqual(W - CRAB_W - 6)
      }
    }
    expect(rowDetailsSvg(558, run({ type: 'Explore', costUsd: 2.5 }), 'claude')).toContain('ctx ')
  })

  test('each crab keeps to the clock on its own beat', () => {
    expect(crabPhase('a', 1_000)).not.toBe(crabPhase('b', 1_000))
    expect((crabPhase('a', 2_234) - crabPhase('a', 1_000) + LOOP_MS) % LOOP_MS).toBe(1_234)
    expect(crabPhase('a', LOOP_MS * 3 + 5)).toBe(crabPhase('a', 5))
  })

  test('every movement is a step on one shared beat, so the screen rests in between', () => {
    const costumes = [...new Set(Object.values(COSTUMES_BY_MODEL).flat()), 'fable', 'heavy', 'careful', 'medium', 'light', 'explore'] as Costume[]
    const live = rowCrabSvg(run({ id: 'beat', status: 'running' }), 'claude', 0)
    const css = crabCss(costumes) + live
    expect(css).not.toMatch(/ease|linear|cubic-bezier/)
    const periods = [...css.matchAll(/animation:([\w-]+) ([\d.]+)s ([^;}]+)/g)]
    expect(periods.length).toBeGreaterThan(8)
    for (const [, name, seconds, rest] of periods) {
      expect(rest).toContain('steps(1)')
      const frames = css.split(`@keyframes ${name}{`)[1]?.split('}}')[0] ?? ''
      for (const [, percent] of frames.matchAll(/([\d.]+)%/g)) {
        const at = (Number(percent) / 100) * Number(seconds) * 1000
        expect(Math.abs(at - Math.round(at / 200) * 200)).toBeLessThan(1)
      }
    }
    expect((crabPhase('a', 0) - crabPhase('b', 0)) % 400).toBe(0)
  })

  test('a working agent hops, a finished one stands still', () => {
    const working = rowCrabSvg(run({ id: 'hop', type: 'general-purpose', model: 'claude-sonnet-5-5', costume: 'sonnet-poet' }), 'claude', 0)
    expect(working).toContain('.run{animation:hop 4.8s steps(1) infinite}')
    expect(working).toContain('@keyframes hop')
    expect(working).toContain('prefers-reduced-motion')
    expect(working).toContain('class="c-sonnet-poet run"')
    const resting = rowCrabSvg(run({ id: 'rest', status: 'done', endedAt: 5_000, model: 'claude-sonnet-5-5', costume: 'sonnet-poet' }), 'claude', 0)
    expect(resting).not.toContain('@keyframes hop')
    expect(resting).not.toContain(' run"')
  })

  test('a running agent of any type shows a live dot, a failed one says so in red', () => {
    expect(rowCrabSvg(run({ id: 'dot', type: 'general-purpose' }), 'claude', 0)).toContain('<circle class="live ')
    expect(rowDetailsSvg(558, run({ status: 'failed', endedAt: 5_000 }), 'claude')).toMatch(/<tspan class="er">( · )?failed<\/tspan>/)
  })

  test('a finished row says how long the agent took, a running one does not', () => {
    const span = { startedAt: 1_000, effort: 'high' }
    expect(rowDetailsSvg(558, run({ ...span, status: 'done', endedAt: 181_000 }), 'claude')).toContain('high · 3m<')
    expect(rowDetailsSvg(558, run(span), 'claude')).toContain('high<')
    expect([400, 42_000, 180_000, 3_600_000, 4_020_000].map(fmtSpan)).toEqual(['1s', '42s', '3m', '1h', '1h 7m'])
  })

  test('the header splits the cost by model once more than one model has spent', () => {
    const list = [
      run({ id: 'a', model: 'claude-opus-5-6', costUsd: 2 }),
      run({ id: 'b', model: 'claude-opus-5-6', costUsd: 1 }),
      run({ id: 'c', model: 'claude-sonnet-5-6', costUsd: 0.5 }),
      run({ id: 'd', model: 'claude-haiku-5-5', costUsd: 0 }),
    ]
    const shares = sharesOf(list)
    expect(shares).toEqual([
      { name: 'Opus 5.6', tone: 'heavy', cost: 3 },
      { name: 'Sonnet 5.6', tone: 'medium', cost: 0.5 },
    ])
    const plain = headerSvg(600, '', totalsOf(list), 5, 20, 'claude', shares.slice(0, 1))
    expect(plain).not.toContain('Opus 5.6')
    const split = headerSvg(600, '', totalsOf(list), 5, 20, 'claude', shares)
    expect(split).toContain('Opus 5.6')
    expect(split).toContain('≈$0.50')
    expect(split).toContain(`height="${headerHeight(600, '', 5, 20, shares)}"`)
    const narrow = headerSvg(240, '', totalsOf(list), 5, 20, 'claude', [...shares, { name: 'Fable 5.2', tone: 'fable', cost: 0.4 }])
    expect(narrow).toContain('>+')
  })

  test('small text keeps a readable contrast in every palette', () => {
    const light = (hex: string): number => {
      const [r = 0, g = 0, b = 0] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const contrast = (a: string, b: string): number => {
      const [hi = 0, lo = 0] = [light(a), light(b)].sort((x, y) => y - x)
      return (hi + 0.05) / (lo + 0.05)
    }
    for (const id of ['claude', 'chatgpt', 'webstorm'] as const) {
      const p = paletteOf(id)
      for (const ink of [p.light.sub, p.light.muted]) expect(contrast(ink, '#ffffff')).toBeGreaterThanOrEqual(4.5)
      for (const ink of [p.dark.sub, p.dark.muted]) expect(contrast(ink, '#1e1f22')).toBeGreaterThanOrEqual(4.5)
    }
  })

  test('row text uses one separator and no duplicate context figure', () => {
    const row = rowDetailsSvg(558, run({ effort: 'high', contextTokens: 120_000 }), 'claude')
    expect(row).toContain('>Opus 5.5</text>')
    expect(row).toContain('<tspan class="s"> · high</tspan>')
    expect(row).toContain('>ctx 12%</text>')
    expect(row).toContain('>≈$0.42</text>')
    expect(row).not.toContain('120k')
  })

  test('planned tasks name the effort, not a model the session may override', () => {
    const planned = plannedSvg(600, { n: 2, title: 'Wire the store', tier: 'heavy', after: [1] }, 'claude')
    expect(planned).toContain('xhigh effort · after 1')
    expect(planned).not.toContain('Opus')
  })

  test('fitText cuts to the width with an ellipsis', () => {
    expect(fitText('short', 13, 400)).toBe('short')
    expect(fitText('Sonnet 5.5 · high', 11, 52)).toBe('Sonnet…')
    expect(textWidth('🚀', 11)).toBeGreaterThan(textWidth('a', 11) * 1.8)
    expect(textWidth(' · ', 11)).toBeLessThan(textWidth('a', 11) * 1.8)
    const bold = fitBold('1. Сформировать отчёт по метрикам и обновить документацию', 13, 300)
    expect(bold.endsWith('…')).toBe(true)
    expect(textWidth(bold, 13) * 1.08).toBeLessThanOrEqual(300)
    const cut = fitText('a'.repeat(200), 13, 120)
    expect(cut.endsWith('…')).toBe(true)
    expect(textWidth(cut, 13)).toBeLessThanOrEqual(120)
  })
})

describe('agent history', () => {
  const messages: SessionMessage[] = [
    { role: 'user', text: 'Fix the login form\nKeep the API as is.', toolUses: [] },
    {
      role: 'assistant',
      text: 'Looking at the form first.',
      toolUses: [
        { tool_use_id: 'u1', tool: 'Read', input: { file_path: '/repo/src/app/login/form.tsx' }, text: '1\texport const Form = 1\n2\t\n3\t}' },
        { tool_use_id: 'u2', tool: 'Bash', input: { command: 'npm test\n--watch=false' }, text: 'FAIL login\nstack', isError: true },
      ],
    },
    { role: 'user', text: '', toolUses: [], toolResults: [{ tool_use_id: 'u1', text: 'x', isError: false }] },
    { role: 'assistant', text: '', toolUses: [{ tool_use_id: 'u3', tool: 'mcp__aura-hud__step', input: { done: 2, total: 5, note: 'Fix tests' } }] },
    { role: 'user', text: 'Also check the docs.', toolUses: [] },
    { role: 'assistant', text: 'Done: the form validates again.', toolUses: [] },
  ]

  test('the brief, the replies and each tool call read in order', () => {
    const h = historyOf(messages, 100)
    expect(h.brief).toBe('Fix the login form\nKeep the API as is.')
    expect(h.blocks.map(b => b.kind)).toEqual(['say', 'tools', 'ask', 'say'])
    const calls = h.blocks[1]
    expect(calls?.kind === 'tools' ? calls.items : []).toEqual([
      tool({ tool: 'Read', title: '…/app/login/form.tsx', meta: '3 lines' }),
      tool({ tool: 'Bash', title: 'npm test', state: 'error', error: 'FAIL login' }),
      tool({ tool: 'Step', title: '2/5  Fix tests', isCode: false, state: 'running' }),
    ])
    expect(h.tools).toBe(3)
    expect(h.hidden).toBe(0)
  })

  test('a command reads as the agent described it, with the command and its outcome under it', () => {
    const run = {
      tool_use_id: 'b',
      tool: 'Bash',
      input: { command: 'cd /repo && npm run test -w web 2>&1 | grep -E "Test Files|Tests "', description: 'Run web unit tests' },
      text: '\u001b[32m Test Files  302 passed (302)\u001b[0m\n      Tests  5486 passed (5486)\n',
    }
    const h = historyOf([{ role: 'user', text: 'Go', toolUses: [] }, { role: 'assistant', text: '', toolUses: [run] }], 100)
    const calls = h.blocks[0]
    expect(calls?.kind === 'tools' ? calls.items[0] : null).toEqual(
      tool({
        tool: 'Bash',
        title: 'Run web unit tests',
        isCode: false,
        detail: 'npm run test -w web 2>&1 | grep -E "Test Files|Tests "',
        outcome: 'Test Files  302 passed (302) · Tests  5486 passed (5486)',
      }),
    )
  })

  test('edits say how much they changed, and repeated edits add up', () => {
    const edit = (n: number) => ({ tool_use_id: `e${n}`, tool: 'Edit', input: { file_path: '/repo/a.ts', old_string: 'a\nb', new_string: 'a\nb\nc' }, text: 'ok' })
    const h = historyOf([{ role: 'user', text: 'Go', toolUses: [] }, { role: 'assistant', text: '', toolUses: [edit(1), edit(2), edit(3)] }], 100)
    const calls = h.blocks[0]
    const item = calls?.kind === 'tools' ? calls.items[0] : undefined
    expect(item?.count).toBe(3)
    expect([item?.plus, item?.minus]).toEqual([9, 6])
    expect(h.tools).toBe(3)
  })

  test('the handback becomes the report instead of a tool line', () => {
    const handback = { tool_use_id: 'h', tool: 'SubagentHandback', input: { message: 'All three files are done.\n\nEvery check passed.' }, text: '{"success":true}' }
    const h = historyOf([{ role: 'user', text: 'Go', toolUses: [] }, { role: 'assistant', text: '', toolUses: [handback] }], 100)
    expect(h.blocks).toEqual([{ kind: 'say', text: 'All three files are done.\n\nEvery check passed.', isReport: true }])
    expect(h.tools).toBe(0)
  })

  test('a structured answer becomes the report, field by field', () => {
    const answer = { tool_use_id: 's', tool: 'StructuredOutput', input: { verdict: 'ok', fixed: [{ id: 'f1', what: 'Label moved' }], left: [] }, text: 'done' }
    const h = historyOf([{ role: 'user', text: 'Go', toolUses: [] }, { role: 'assistant', text: '', toolUses: [answer] }], 100)
    expect(h.blocks).toEqual([{ kind: 'say', text: '**verdict**: ok\n\n**fixed** (1)\n\n- f1: Label moved\n\n**left**: none', isReport: true }])
    expect(h.tools).toBe(0)
  })

  test('commands lose their folder and variable lead-in, and nothing else', () => {
    expect(commandLine('cd /repo && D=/tmp/x; npm test')).toBe('npm test')
    expect(commandLine('S="/a b"\ncd "$S"\nls -la')).toBe('ls -la')
    expect(commandLine('CI=1 npm test')).toBe('CI=1 npm test')
    expect(commandLine('cd /repo')).toBe('cd /repo')
    expect(commandLine('cd /repo &&')).toBe('cd /repo &&')
  })

  test('the brief drops the workflow preamble and its indent', () => {
    expect(briefOf('[Workflow harness — computed task] The task follows:\n  Fix it.\n    - one\n  Done.')).toBe('Fix it.\n  - one\nDone.')
    expect(briefOf('[Workflow harness — computed task] only this')).toBe('[Workflow harness — computed task] only this')
    expect(briefOf('Fix it.\n  - one')).toBe('Fix it.\n  - one')
  })

  test('a saved transcript reads back as messages, past broken and foreign lines', () => {
    const log = [
      { type: 'user', message: { role: 'user', content: 'Fix it' } },
      { type: 'attachment', attachment: {} },
      { type: 'api-request-blob', message: { role: 'user', content: 'internal' } },
      { type: 'user', isMeta: true, message: { role: 'user', content: 'meta' } },
      { type: 'assistant', message: { role: 'assistant', content: [{ type: 'thinking', thinking: 'x' }, { type: 'text', text: 'On it.' }] } },
      { type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: 'u1', name: 'Read', input: { file_path: '/repo/a.ts' } }, { type: 'tool_use', id: 'u2', name: 'Bash', input: { command: 'x' } }] } },
      { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'u1', content: [{ type: 'text', text: '1\ta' }] }] } },
    ].map(row => JSON.stringify(row))
    const messages = messagesIn(['{"cut', ...log, 'null', ''].join('\n'))
    const h = historyOf(messages, 100)
    expect(h.brief).toBe('Fix it')
    expect(h.blocks.map(b => b.kind)).toEqual(['say', 'tools'])
    const calls = h.blocks[1]
    expect(calls?.kind === 'tools' ? calls.items.map(it => [it.tool, it.state, it.meta]) : []).toEqual([
      ['Read', 'ok', '1 lines'],
      ['Bash', 'running', ''],
    ])
  })

  test('a big transcript is read in pieces, keeping its newest part and dropping its images', () => {
    expect(spansOf(0, 10, 4)).toEqual([{ offset: 0, length: 4 }, { offset: 4, length: 4 }, { offset: 8, length: 2 }])
    expect(spansOf(4, 10, 4)).toEqual([{ offset: 4, length: 4 }, { offset: 8, length: 2 }])
    expect(spansOf(0, 0, 4)).toEqual([])
    const image = JSON.stringify({ type: 'image', source: { type: 'base64', data: 'iVBOR/+='.repeat(100) } })
    expect(withoutImages(image)).toBe('{"type":"image","source":{"type":"base64","data":""}}')
    const cut = image.length / 2
    expect(withoutImages(withoutImages(image.slice(0, cut)) + withoutImages(image.slice(cut)))).toBe('{"type":"image","source":{"type":"base64","data":""}}')
    expect(withoutImages('{"data":"short"}')).toBe('{"data":"short"}')
  })

  test('a growing transcript is read on from where the last read ended', () => {
    const start = logToExtend(NO_LOG, '/a', 10, 100, false)
    expect(start).toEqual({ path: '/a', size: 0, text: '', isCut: false })
    const held = extendedLog(start, 'one\ntwo\n', 10, 100)
    expect(logToExtend(held, '/a', 14, 100, false)).toBe(held)
    expect(extendedLog(held, 'new\n', 14, 100).text).toBe('one\ntwo\nnew\n')
    expect(logToExtend(held, '/b', 14, 100, false).size).toBe(0)
    expect(logToExtend(held, '/a', 4, 100, false).size).toBe(0)
    expect(logToExtend(held, '/a', 200, 100, false)).toEqual({ path: '/a', size: 100, text: '', isCut: true })
    const trimmed = extendedLog(held, 'new\n', 14, 6)
    expect([trimmed.text, trimmed.isCut]).toEqual(['new\n', true])
    expect(logToExtend(trimmed, '/a', 14, 100, false)).toBe(trimmed)
    expect(logToExtend(trimmed, '/a', 14, 100, true)).toEqual({ path: '/a', size: 0, text: '', isCut: false })
  })

  test('a transcript is only looked for inside the session folder', () => {
    expect(agentLogPaths('/p/s1.jsonl', 'wf_1-a', 'a1')).toEqual(['/p/s1/subagents/workflows/wf_1-a/agent-a1.jsonl', '/p/s1/subagents/agent-a1.jsonl'])
    expect(agentLogPaths('/p/s1.jsonl', '../x', 'a1')).toEqual(['/p/s1/subagents/agent-a1.jsonl'])
    expect(agentLogPaths('/p/s1.jsonl', 'wf_1', '../a1')).toEqual([])
    expect(agentLogPaths('', 'wf_1', 'a1')).toEqual([])
  })

  test('a long path keeps its file name', () => {
    const svg = toolsSvg(300, [tool({ tool: 'Read', title: '…/very-long-folder-name/finance-rest/c-categories.png', isCode: true })], 'medium', 'claude')
    expect(svg).toContain('c-categories.png</text>')
  })

  test('system reminders never show up as messages', () => {
    const h = historyOf(
      [
        { role: 'user', text: 'Fix it.\n<system-reminder>Report through SubagentHandback.</system-reminder>', toolUses: [] },
        { role: 'assistant', text: '', toolUses: [] },
        { role: 'user', text: '<system-reminder>Context is filling up.</system-reminder>', toolUses: [] },
      ],
      100,
    )
    expect(h.brief).toBe('Fix it.')
    expect(h.blocks).toEqual([])
  })

  test('a long history keeps its newest entries', () => {
    const h = historyOf(messages, 2)
    expect(h.hidden).toBe(4)
    expect(h.blocks.map(b => b.kind)).toEqual(['ask', 'say'])
  })

  test('the timeline keeps every line inside the panel', () => {
    const items: ToolItem[] = [
      tool({ tool: 'Bash', title: 'Typecheck, filtering known error', isCode: false, detail: 'cd /Users/dan/weDo && npm run typecheck 2>&1 | grep "error TS" | grep -v "task-command"; echo TC_DONE', outcome: 'TC_DONE' }),
      tool({ tool: 'Read', title: '…/views/backlog/index.tsx', meta: '412 lines', count: 2 }),
      tool({ tool: 'Edit', title: '…/shared/ui/Breadcrumbs.tsx', plus: 17, minus: 11, count: 4 }),
      tool({ tool: 'Bash', title: 'npm test', state: 'error', error: 'FAIL src/login.test.ts > validates the form and shows the error under the field' }),
      tool({ tool: 'navigate · Claude_Browser', title: 'http://localhost:3000/backlog?view=board&filter=mine', state: 'running' }),
    ]
    const W = 420
    const svg = toolsSvg(W, items, 'medium', 'claude')
    expect(svg).toContain(`height="${toolsHeight(items)}"`)
    expect(toolsHeight(items)).toBe(5 * 24 + 3 * 16 + 4)
    expect(svg).toContain('×2')
    expect(svg).toContain('<tspan class="go">+17</tspan> <tspan class="er">−11</tspan>')
    expect(svg).toContain('↳ TC_DONE')
    expect(svg).toContain('class="live tm"')
    for (const name of ['Bash', 'Read', 'Edit']) expect(svg).toContain(`>${name}</text>`)
    const decode = (text: string) => text.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    for (const [, x, size, text] of svg.matchAll(/class="(?:s|m) mono" x="([\d.]+)" y="[\d.]+" font-size="([\d.]+)">([^<]+)</g)) {
      expect([...decode(text ?? '')].length * Number(size) * 0.62).toBeLessThanOrEqual(W - Number(x) - 6 + 0.01)
    }
    for (const [, x, size, text] of svg.matchAll(/class="t" x="([\d.]+)" y="[\d.]+" font-size="([\d.]+)">([^<]+)</g)) {
      expect(textWidth(decode(text ?? ''), Number(size))).toBeLessThanOrEqual(W - Number(x) + 0.01)
    }
    expect(toolsSvg(W, items, 'medium', 'claude')).toBe(svg)
  })

  test('drawings use the whole width of a wide pane', () => {
    expect(paneWidth(160)).toBe(1408)
    expect(paneWidth(38)).toBeLessThanOrEqual(342)
    expect(paneWidth(38)).toBeGreaterThan(342 - 9)
    expect(paneWidth(20)).toBe(240)
  })

  test('MCP tools read as tool and server', () => {
    expect(toolName('mcp__Claude_Browser__navigate')).toBe('navigate · Claude_Browser')
    expect(toolName('Grep')).toBe('Grep')
  })
})

describe('palettes', () => {
  test('css holds both modes and only the tiers asked for', () => {
    const css = paletteCss(paletteOf('webstorm'), ['t'], ['medium'])
    expect(css).toContain('@media (prefers-color-scheme: dark)')
    expect(css).toContain('.tm{fill:#56a8f5}')
    expect(css).not.toContain('.tf{')
  })

  test('the Claude Code theme picks the look', () => {
    expect(lookOfTheme('custom:mine:chatgpt-dark')).toBe('chatgpt')
    expect(lookOfTheme('custom:mine:webstorm-islands-dark')).toBe('webstorm')
    expect(lookOfTheme('dark')).toBe('claude')
    expect(lookOfTheme(undefined)).toBe('claude')
  })
})

const only = <T>(v: T | undefined): T => {
  if (v === undefined) throw new Error('missing')
  return v
}

const keysOf = (items: readonly Item[]): string[] => items.map(it => (it.kind === 'group' ? it.group.id : it.run.id))

describe('workflows', () => {
  test('a Workflow call names its run from the script, a saved name or the script file', () => {
    const script = "export const meta = {\n  name: 'review-changes',\n  description: 'Review the diff',\n}\nawait agent('x')"
    expect(readWorkflowCall({ tool_use_id: 'c1', script })).toEqual({ runId: '', callId: 'c1', name: 'review-changes', phases: [] })
    expect(readWorkflowCall({ tool_use_id: 'c2', name: 'deploy-check' }).name).toBe('deploy-check')
    expect(readWorkflowCall({ tool_use_id: 'c3', scriptPath: '/s/workflows/fix-flaky.js', resumeFromRunId: 'wf_9' })).toEqual({
      runId: 'wf_9',
      callId: 'c3',
      name: 'fix-flaky',
      phases: [],
    })
    expect(readWorkflowResult({ result: { runId: 'wf_1', workflowName: 'review-changes' } }, 'c1')).toEqual({
      runId: 'wf_1',
      callId: 'c1',
      name: 'review-changes',
      phases: [],
    })
    expect(readWorkflowResult({ deny: 'no' }, 'c1')).toEqual({ runId: '', callId: 'c1', name: '', phases: [] })
  })

  test('a call, its result, its agents and a resume land on one record; each run gets its own tone', () => {
    let list = noteWorkflow([], { runId: '', callId: 'c1', name: 'review-changes', phases: [] }, 1)
    list = noteWorkflow(list, { runId: '', callId: 'c1', name: '', phases: [] }, 2)
    list = noteWorkflow(list, { runId: 'wf_1', callId: 'c1', name: 'review-changes', phases: [] }, 3)
    list = noteWorkflow(list, { runId: 'wf_1', callId: '', name: '', phases: [] }, 4)
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ id: 'c1', runId: 'wf_1', name: 'review-changes', startedAt: 1 })
    const resumed = noteWorkflow(list, { runId: 'wf_1', callId: 'c9', name: '', phases: [] }, 5)
    expect(resumed).toHaveLength(1)
    expect(workflowIdOf(resumed, { runId: '', callId: 'c9', name: '', phases: [] })).toBe('c1')
    const two = noteWorkflow(resumed, { runId: 'wf_2', callId: 'c2', name: 'other', phases: [] }, 6)
    expect(two[1]?.tone).not.toBe(two[0]?.tone)
    expect(noteWorkflow(two, { runId: 'wf_2', callId: 'c2', name: 'other', phases: [] }, 7)).toBe(two)
    expect(noteWorkflow([], { runId: '', callId: '', name: 'x', phases: [] }, 1)).toEqual([])
  })

  test('a running workflow keeps its finished agents with it, and a finished one moves to Finished', () => {
    const records = noteWorkflow(noteWorkflow([], { runId: 'wf_a', callId: 'ca', name: 'figma-exports', phases: [] }, 1), { runId: 'wf_b', callId: 'cb', name: 'reconcile', phases: [] }, 2)
    const list = [
      run({ id: 'b1', agentId: 'b1', workflow: 'wf_b', status: 'done', startedAt: 10 }),
      run({ id: 'a1', agentId: 'a1', workflow: 'wf_a', status: 'done', startedAt: 20 }),
      run({ id: 's1', agentId: 's1', type: 'Explore', startedAt: 25 }),
      run({ id: 'a2', agentId: 'a2', workflow: 'wf_a', startedAt: 30 }),
      run({ id: 'b2', agentId: 'b2', workflow: 'wf_b', status: 'failed', startedAt: 40 }),
      run({ id: 's2', agentId: 's2', type: 'Explore', status: 'done', startedAt: 50 }),
    ]
    const groups = groupsOf(list, records)
    expect(groups.get('wf_a')).toMatchObject({ name: 'figma-exports', running: 1, done: 1, status: 'running' })
    expect(groups.get('wf_b')).toMatchObject({ name: 'reconcile', done: 1, failed: 1, status: 'done' })
    const sections = sectionsOf(list, groups)
    expect(keysOf(sections.running)).toEqual(['s1', 'wf_a'])
    expect(keysOf(sections.finished)).toEqual(['s2', 'wf_b'])
    expect(sections.finishedAgents).toBe(3)
  })

  test('running workflows start open and finished ones closed, until the person picks', () => {
    const groups = groupsOf([run({ workflow: 'w1' }), run({ id: 'b', agentId: 'b', workflow: 'w2', status: 'done' })], [])
    const live = only(groups.get('w1'))
    const over = only(groups.get('w2'))
    expect(isGroupOpen(live, undefined)).toBe(true)
    expect(isGroupOpen(over, {})).toBe(false)
    expect(isGroupOpen(over, withOpen({}, 'w2', true))).toBe(true)
    expect(isGroupOpen(live, withOpen({}, 'w1', false))).toBe(false)
    let open: Record<string, boolean> = {}
    for (let n = 0; n < 100; n += 1) open = withOpen(open, `w${n}`, true)
    expect(Object.keys(open)).toHaveLength(60)
    expect(open.w99).toBe(true)
  })

  test('rounds count within one workflow only', () => {
    const spawn = (n: number) => ({ description: 'review:bugs', subagentType: 'workflow-subagent', tool_use_id: `c${n}`, workflow: { agentIndex: 1 } })
    const first = addRun([], spawn(1), { agentId: 'a1', model: 'claude-opus-5-5' }, 0, 'w1')
    const other = addRun(first, spawn(2), { agentId: 'a2', model: 'claude-opus-5-5' }, 0, 'w2')
    const again = addRun(other, spawn(3), { agentId: 'a3', model: 'claude-opus-5-5' }, 0, 'w1')
    expect(again.map(a => a.round)).toEqual([1, 1, 2])
    expect(again.map(a => a.workflow)).toEqual(['w1', 'w2', 'w1'])
  })

  test('a workflow agent drops the generic type, and the header draws one segment per agent', () => {
    expect(rowDetailsSvg(400, run({ type: 'workflow-subagent', workflow: 'w1' }), 'claude')).not.toContain('workflow-subagent')
    expect(rowDetailsSvg(400, run({ type: 'workflow-subagent' }), 'claude')).toContain('workflow-subagent')
    const three = [run({ id: 'c', agentId: 'c', workflow: 'w1' }), run({ id: 'b', agentId: 'b', workflow: 'w1', status: 'failed' }), run({ workflow: 'w1', status: 'done' })]
    const head = groupBodySvg(340, only(groupsOf(three, []).get('w1')), 'claude')
    expect(head).toContain('1 finished</tspan>')
    expect(head).toContain('<tspan class="er"> · 1 failed</tspan>')
    expect(head).toContain(' · 1 running</tspan>')
    const segments = [...head.matchAll(/<rect class="([a-z]+)"( fill-opacity="[.\d]+")?/g)].map(m => `${m[1]}${m[2] ? '~' : ''}`)
    expect(segments).toHaveLength(3)
    expect(segments[0]).not.toContain('~')
    expect(segments[0]).not.toBe('er')
    expect(segments[1]).toBe('er')
    expect(segments[2]).toBe(`${segments[0]}~`)
    const crowd = Array.from({ length: 80 }, (_, n) => run({ id: `r${n}`, agentId: `r${n}`, workflow: 'w2', status: n < 60 ? 'done' : 'running' }))
    expect(groupBodySvg(200, only(groupsOf(crowd, []).get('w2')), 'claude')).toContain('clip-path')
  })

  test('agents fall into the phases their labels name, in the order the script lists them', () => {
    const script = "export const meta = {\n  name: 'drill',\n  phases: [{ title: 'Check', detail: 'x' }, { title: 'Verify' }],\n}\nphase('Check')"
    const note = readWorkflowCall({ tool_use_id: 'c1', script })
    expect(note.phases).toEqual(['Check', 'Verify'])
    const records = noteWorkflow([], note, 1)
    expect(noteWorkflow(records, { runId: 'wf_1', callId: 'c1', name: '', phases: [] }, 2)[0]?.phases).toEqual(['Check', 'Verify'])
    const list = [
      run({ id: 'v1', agentId: 'v1', workflow: 'c1', description: 'verify:(1a) Does it count', status: 'done' }),
      run({ id: 'k1', agentId: 'k1', workflow: 'c1', description: 'check:browse' }),
      run({ id: 'k2', agentId: 'k2', workflow: 'c1', description: 'check:learning', status: 'done' }),
      run({ id: 'v2', agentId: 'v2', workflow: 'c1', description: 'verify:(2) Due in 10 min', status: 'failed' }),
    ]
    const g = only(groupsOf(list, records).get('c1'))
    expect(g.phases.map(ph => [ph.name, ph.runs.length, ph.done, ph.failed, ph.running])).toEqual([
      ['Check', 2, 1, 0, 1],
      ['Verify', 2, 1, 1, 0],
    ])
    expect(linesOf(g).map(l => (l.kind === 'phase' ? `# ${l.phase.name}` : shortTitleOf(l.run, true)))).toEqual([
      '# Check',
      'browse',
      'learning',
      '# Verify',
      '(2) Due in 10 min',
      '(1a) Does it count',
    ])
    const head = groupBodySvg(340, g, 'claude')
    const bar = segmentsOf(head, 340)
    expect(bar.slice(1).map((one, n) => Math.round(one.from - (bar[n]?.to ?? 0)))).toEqual([2, 8, 2])
    const phaseHead = phaseHeadSvg(300, only(g.phases[1]), g.tone, 'claude')
    expect(phaseHead).toContain('>Verify</text>')
    expect(phaseHead).toContain('2/2')
    expect(phaseHead).toContain('<tspan class="er"> · 1 failed</tspan>')
  })

  test('without a script, label prefixes still split the agents; one prefix or none keeps one list', () => {
    const two = [run({ workflow: 'w', description: 'review:bugs' }), run({ id: 'b', agentId: 'b', workflow: 'w', description: 'fix:bugs' })]
    expect(only(groupsOf(two, []).get('w')).phases.map(ph => ph.name)).toEqual(['Review', 'Fix'])
    const one = [run({ workflow: 'w', description: 'review:bugs' }), run({ id: 'b', agentId: 'b', workflow: 'w', description: 'review:perf' })]
    const g = only(groupsOf(one, []).get('w'))
    expect(g.phases).toEqual([])
    expect(linesOf(g).every(l => l.kind === 'run')).toBe(true)
    expect(shortTitleOf(only(one[0]), false)).toBe('review:bugs')
    expect(phaseNameOf('https://x', ['Https'])).toBe('')
    expect(phaseNameOf('Plain description: with colon', [])).toBe('')
    expect(phaseNameOf('rev:x', ['Review changes'])).toBe('Review changes')
  })

  test('the rail runs down to the middle of the last agent', () => {
    expect(railOf([run({ status: 'done' }), run({ id: 'b', agentId: 'b' })].map(rowHeightOf))).toEqual({ height: 2 * DONE_H, end: 1.5 * DONE_H - 1.5 })
    expect(railOf([PHASE_H, DONE_H])).toEqual({ height: PHASE_H + DONE_H, end: PHASE_H + DONE_H / 2 - 1.5 })
    expect(railOf([])).toEqual({ height: 0, end: 0 })
  })

  test('the main context is the measured fill, else an estimate over the window', () => {
    expect(contextPercentOf({ window: 1_000_000, percent: 87.6 })).toBe(88)
    expect(contextPercentOf({ window: 1_000_000, breakdown: { totalTokens: 92_000 } })).toBe(9)
    expect(contextPercentOf({ window: 1_000_000 })).toBeNull()
    expect(contextPercentOf({ window: 1_000_000, tokens: 150_000, percent: 15 }, 300_000)).toBe(50)
    expect(contextPercentOf({ window: 1_000_000, tokens: 150_000, percent: 15 }, 0)).toBe(15)
    expect(contextPercentOf({ window: 1_000_000, tokens: 150_000, percent: 15, breakdown: { totalTokens: 149_000, rawMaxTokens: 300_000 } })).toBe(50)
    expect(contextPercentOf({ window: 200_000, breakdown: { totalTokens: 500_000 } })).toBe(100)
  })
})

describe('place in the agent screen', () => {
  const rows = { bodyRows: 30, contentRows: 801 }

  test('only the bottom of a scrolled screen counts as its end', () => {
    expect(placeAfter('a1', { ...rows, offset: 771 })).toEqual({ run: 'a1', isEnd: true })
    expect(placeAfter('a1', { ...rows, offset: 770 }).isEnd).toBe(true)
    expect(placeAfter('a1', { ...rows, offset: 765 }).isEnd).toBe(false)
    expect(placeAfter('a1', { bodyRows: 30, contentRows: 12, offset: 0 }).isEnd).toBe(false)
  })

  test('the end is lost only when the same agent, left at its end, shows from the top', () => {
    const atEnd = { run: 'a1', isEnd: true }
    expect(isEndLost(atEnd, 'a1', 0)).toBe(true)
    expect(isEndLost(atEnd, 'a1', 40)).toBe(false)
    expect(isEndLost(atEnd, 'a2', 0)).toBe(false)
    expect(isEndLost({ run: 'a1', isEnd: false }, 'a1', 0)).toBe(false)
    expect(isEndLost({ run: '', isEnd: true }, '', 0)).toBe(false)
    expect(isEndLost(NO_PLACE, 'a1', 0)).toBe(false)
  })

  test('a scroll that changes nothing worth keeping is the same place', () => {
    expect(samePlace(placeAfter('a1', { ...rows, offset: 100 }), placeAfter('a1', { ...rows, offset: 300 }))).toBe(true)
    expect(samePlace(placeAfter('a1', { ...rows, offset: 100 }), placeAfter('a1', { ...rows, offset: 771 }))).toBe(false)
  })
})
