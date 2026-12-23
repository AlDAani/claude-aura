import type { SessionMessage } from 'claude-code'

type Row = Readonly<Record<string, unknown>>

const SAFE_ID = /^[\w-]+$/

const recordOf = (v: unknown): Row | null => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Row) : null)

const parse = (line: string): Row | null => {
  try {
    return recordOf(JSON.parse(line))
  } catch {
    return null
  }
}

const textIn = (content: unknown): string => {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .map(recordOf)
    .flatMap(b => (b?.type === 'text' && typeof b.text === 'string' ? [b.text] : []))
    .join('\n')
}

const partsOf = (content: unknown, type: string): Row[] =>
  Array.isArray(content) ? content.map(recordOf).filter((b): b is Row => b?.type === type) : []

export const agentLogPaths = (transcriptPath: string, runId: string, agentId: string): string[] => {
  if (!transcriptPath.endsWith('.jsonl') || !SAFE_ID.test(agentId)) return []
  const base = `${transcriptPath.slice(0, -'.jsonl'.length)}/subagents`
  return [...(SAFE_ID.test(runId) ? [`${base}/workflows/${runId}/agent-${agentId}.jsonl`] : []), `${base}/agent-${agentId}.jsonl`]
}

const IMAGE_DATA = /"(data|base64)":"[A-Za-z0-9+/=]{512,}"/g

export const withoutImages = (log: string): string => log.replace(IMAGE_DATA, '"$1":""')

export type Span = { offset: number; length: number }

export type SavedLog = Readonly<{ path: string; size: number; text: string; isCut: boolean }>

export const NO_LOG: SavedLog = { path: '', size: 0, text: '', isCut: false }

export const logToExtend = (held: SavedLog, path: string, size: number, limit: number, isWhole: boolean): SavedLog => {
  const isUsable = held.path === path && held.size <= size && size - held.size <= limit && !(isWhole && held.isCut)
  if (isUsable) return held
  const from = Math.max(0, size - limit)
  return { path, size: from, text: '', isCut: from > 0 }
}

export const extendedLog = (log: SavedLog, added: string, size: number, maxText: number): SavedLog => {
  const text = withoutImages(log.text + added)
  if (text.length <= maxText) return { ...log, size, text }
  const tail = text.slice(-maxText)
  return { ...log, size, text: tail.slice(tail.indexOf('\n') + 1), isCut: true }
}

export const spansOf = (from: number, size: number, piece: number): Span[] => {
  const spans: Span[] = []
  for (let offset = from; offset < size; offset += piece) spans.push({ offset, length: Math.min(piece, size - offset) })
  return spans
}

export const messagesIn = (log: string): SessionMessage[] => {
  const rows = log
    .split('\n')
    .map(parse)
    .flatMap(row => {
      const message = recordOf(row?.message)
      return row && message && row.isMeta !== true && row.type === message.role && (message.role === 'user' || message.role === 'assistant') ? [{ role: message.role, content: message.content }] : []
    })
  const results = new Map<string, { text: string; isError: boolean }>()
  for (const { content } of rows) {
    for (const b of partsOf(content, 'tool_result')) results.set(String(b.tool_use_id), { text: textIn(b.content), isError: b.is_error === true })
  }
  return rows.map(({ role, content }): SessionMessage => {
    const toolResults = partsOf(content, 'tool_result').map(b => ({ tool_use_id: String(b.tool_use_id), text: textIn(b.content), isError: b.is_error === true }))
    return {
      role: role === 'user' ? 'user' : 'assistant',
      text: textIn(content),
      toolUses: partsOf(content, 'tool_use').map(b => {
        const id = String(b.id)
        const result = results.get(id)
        return { tool_use_id: id, tool: String(b.name), input: recordOf(b.input) ?? {}, ...(result ? { text: result.text } : {}), ...(result?.isError ? { isError: true as const } : {}) }
      }),
      ...(toolResults.length ? { toolResults } : {}),
    }
  })
}
