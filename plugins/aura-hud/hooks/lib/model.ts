import type { Tier } from '../../types'

export type Usage = {
  input_tokens?: number
  output_tokens?: number
  cache_read_input_tokens?: number
  cache_creation_input_tokens?: number
  ephemeral_5m_input_tokens?: number
  ephemeral_1h_input_tokens?: number
}

type Rates = readonly [input: number, output: number, cacheRead: number, cacheWrite: number]

const FAMILY_TONE: Readonly<Record<string, Tier>> = { fable: 'fable', mythos: 'fable', opus: 'heavy', sonnet: 'medium', haiku: 'light' }

type Version = { family: string; major: number; minor: number }

const VERSION = /(fable|mythos|opus|sonnet|haiku)-(\d{1,2})(?!\d)(?:-(\d{1,2})(?!\d))?/i

const versionOf = (model: string): Version | null => {
  const m = VERSION.exec(model)
  if (!m) return null
  return { family: (m[1] ?? '').toLowerCase(), major: Number(m[2]), minor: Number(m[3] ?? 0) }
}

const atLeast = (v: Version, major: number, minor = 0): boolean => v.major > major || (v.major === major && v.minor >= minor)

const DEFAULT_RATES: Rates = [4, 20, 0.2, 5]
const HAIKU_LONG_PROMPT = 100_000

export const ratesOf = (model: string, promptTokens = 0): Rates => {
  const v = versionOf(model)
  if (!v) return DEFAULT_RATES
  switch (v.family) {
    case 'fable':
    case 'mythos':
      if (atLeast(v, 5, 2)) return [8, 40, 0.2, 10]
      return atLeast(v, 5, 1) ? [10, 50, 0.25, 12.5] : [10, 50, 1, 12.5]
    case 'opus':
      if (atLeast(v, 5, 5)) return [4, 20, 0.2, 5]
      return atLeast(v, 4, 5) ? [5, 25, 0.5, 6.25] : [15, 75, 1.5, 18.75]
    case 'sonnet':
      if (atLeast(v, 5, 5)) return [2, 10, 0.1, 2.5]
      return atLeast(v, 5) ? [2, 10, 0.2, 2.5] : [3, 15, 0.3, 3.75]
    case 'haiku':
      if (!atLeast(v, 5, 5)) return [1, 5, 0.1, 1.25]
      return promptTokens > HAIKU_LONG_PROMPT ? [0.5, 2.5, 0.05, 0.625] : [0.1, 0.5, 0.01, 0.125]
    default:
      return DEFAULT_RATES
  }
}

const promptOf = (u: Usage): number =>
  (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0)

export const sumUsage = (u: Usage): number => promptOf(u) + (u.output_tokens || 0)

const HOUR_WRITE = 2

export const costOf = (model: string, u: Usage, isSummed = false): number => {
  const [input, output, cacheRead, cacheWrite] = ratesOf(model, isSummed ? 0 : promptOf(u))
  const written = u.cache_creation_input_tokens || 0
  const hour = Math.min(written, u.ephemeral_1h_input_tokens || 0)
  return (
    ((u.input_tokens || 0) * input +
      (u.output_tokens || 0) * output +
      (u.cache_read_input_tokens || 0) * cacheRead +
      (written - hour) * cacheWrite +
      hour * input * HOUR_WRITE) /
    1e6
  )
}

const modelWindowOf = (model: string): number => {
  if (/\[1m\]/i.test(model)) return 1_000_000
  const v = versionOf(model)
  if (!v) return 1_000_000
  if (v.family === 'haiku') return atLeast(v, 5) ? 1_000_000 : 200_000
  if (v.family === 'fable' || v.family === 'mythos') return 1_000_000
  return atLeast(v, 4, 6) ? 1_000_000 : 200_000
}

export type CompactWindows = Readonly<Record<string, number>>

const sameModel = (a: string, b: string): boolean => {
  const x = versionOf(a)
  const y = versionOf(b)
  return x !== null && y !== null && x.family === y.family && x.major === y.major && x.minor === y.minor
}

export const compactWindowsOf = (modelSettings: unknown): CompactWindows => {
  if (typeof modelSettings !== 'object' || modelSettings === null) return {}
  const found: Record<string, number> = {}
  for (const [model, entry] of Object.entries(modelSettings)) {
    const limit = typeof entry === 'object' && entry !== null ? (entry as { autoCompactWindow?: unknown }).autoCompactWindow : undefined
    if (typeof limit === 'number' && Number.isFinite(limit) && limit > 0) found[model] = limit
  }
  return found
}

export const windowOf = (model: string, limits: CompactWindows = {}, reported?: number): number => {
  const full = reported && reported > 0 ? reported : modelWindowOf(model)
  const bare = model.replace(/\[.*\]$/, '')
  const limit = limits[bare] ?? Object.entries(limits).find(([id]) => sameModel(id, bare))?.[1]
  return limit === undefined ? full : Math.min(full, limit)
}

export type ContextFill = {
  tokens?: number
  percent?: number
  window: number
  breakdown?: { totalTokens: number; rawMaxTokens?: number }
}

export const wholePercent = (n: number): number | null => (Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : null)

export const contextPercentOf = (c: ContextFill, limit?: number): number | null => {
  const max = c.breakdown?.rawMaxTokens ?? limit
  if (typeof c.tokens === 'number' && max !== undefined && max > 0) return wholePercent((c.tokens / max) * 100)
  if (c.breakdown && max !== undefined && max > 0) return wholePercent((c.breakdown.totalTokens / max) * 100)
  if (typeof c.percent === 'number') return wholePercent(c.percent)
  return c.breakdown && c.window > 0 ? wholePercent((c.breakdown.totalTokens / c.window) * 100) : null
}

export const modelTone = (id: string): Tier => {
  const family = versionOf(id)?.family ?? /(fable|mythos|opus|sonnet|haiku)/i.exec(id)?.[1]?.toLowerCase()
  return family ? (FAMILY_TONE[family] ?? 'other') : 'other'
}

export const modelName = (id: string): string => {
  const v = versionOf(id)
  if (!v) return id.replace(/^claude-/, '').replace(/\[.*\]$/, '') || '—'
  const family = v.family.charAt(0).toUpperCase() + v.family.slice(1)
  return `${family} ${v.major}${v.minor ? '.' + v.minor : ''}`
}
