import type { Elements, RenderSurface } from 'claude-code'

import type { AgentRun, Look } from '../../types'

import { toolsAlt, toolsHeight, toolsSvg } from '../lib/draw-history'
import { bodyHeightOf, CRAB_W, FLUID_W, nextPaint, paneWidth, rowCrabSvg, rowDetailsSvg, rowHeightOf, runCardHeight, runCardSvg } from '../lib/draw-pane'
import { firstLine } from '../lib/history'
import type { Block, History, ToolItem, ToolState } from '../lib/history'
import { kindOf, tierOf } from '../lib/runs'
import { plural, S } from '../lib/strings'
import { CARD_LINE, CARD_LINES, modelLine, rowAlt, stateWord } from './pane'

export type HistoryView = {
  surface: RenderSurface
  run: AgentRun
  workflow: string
  history: History | null
  isBriefOpen: boolean
  look: Look
  at: number
  bodyColumns: number
}

export type HistoryActions = { back: () => unknown; toggleBrief: () => unknown }

const GLYPH: Readonly<Record<ToolState, string>> = { ok: '•', error: '✗', running: '◌' }
const LONG_HISTORY = 16
const CARD_PAD = 12
const TITLE_LINES = 3
const BRIEF_LINES = 3

const rowsOf = (blocks: readonly Block[]): number => blocks.reduce((n, b) => n + (b.kind === 'tools' ? b.items.length : 3), 0)

const lastSayOf = (blocks: readonly Block[]): number => blocks.map(b => b.kind).lastIndexOf('say')

export const historyTree = (ui: Elements[RenderSurface], v: HistoryView, act: HistoryActions) => {
  nextPaint(v.surface)
  const { Box, Text, Button, Markdown } = ui
  const a = v.run
  const story = v.history
  const tier = tierOf(a.type)
  const kind = kindOf(a)
  const W = paneWidth(v.bodyColumns)
  const svgUi = v.surface === 'desktop' && 'Svg' in ui ? ui : null
  const lastSay = story ? lastSayOf(story.blocks) : -1
  const counted = story ? `${story.isPartial ? S.latest : ''}${story.tools} ${plural(story.tools, 'tool call', 'tool calls')}` : ''
  const notShown = story && story.hidden > 0 ? ` · ${story.hidden} ${S.earlier} not shown` : ''
  const back = (key: string) => <Button key={key} plain label={`← ${S.pane}`} onPress={act.back} />

  const toolLine = (it: ToolItem, n: number) => {
    const extra = [it.plus || it.minus ? `+${it.plus} −${it.minus}` : '', it.meta, it.count > 1 ? `×${it.count}` : ''].filter(Boolean).join(' · ')
    return (
      <Box key={`t${n}`} flexDirection="column">
        <Text wrap="truncate-end">
          <Text {...(it.state === 'error' ? { color: 'error' as const } : { dimColor: true })}>{GLYPH[it.state]}</Text> <Text bold>{it.tool}</Text>{' '}
          {it.isCode ? <Text dimColor>{it.title}</Text> : <Text>{it.title}</Text>}
          {extra ? <Text dimColor> · {extra}</Text> : null}
        </Text>
        {it.detail ? (
          <Text dimColor wrap="truncate-end">
            {'  '}
            {it.detail}
          </Text>
        ) : null}
        {it.outcome ? (
          <Text dimColor wrap="truncate-end">
            {'  ↳ '}
            {it.outcome}
          </Text>
        ) : null}
        {it.error ? (
          <Text color="error" wrap="truncate-end">
            {'  '}
            {it.error}
          </Text>
        ) : null}
      </Box>
    )
  }

  const block = (b: Block, n: number) => {
    if (b.kind === 'tools') {
      return (
        <Box key={`b${n}`} flexDirection="column">
          {b.items.map(toolLine)}
        </Box>
      )
    }
    const label = b.kind === 'ask' ? S.followUp : b.isReport || (a.status !== 'running' && n === lastSay) ? S.report : ''
    return (
      <Box key={`b${n}`} flexDirection="column" marginY={1}>
        {label ? <Text dimColor>{label}</Text> : null}
        <Markdown text={b.text} />
      </Box>
    )
  }

  if (svgUi) {
    const { Svg } = svgUi
    const inner = W - CARD_LINES - CARD_PAD * 2
    const heading = (label: string, note = '') => (
      <Box flexDirection="row" justifyContent="space-between" alignItems="center" gap="md" marginTop="md" marginBottom="xs" paddingX="xs">
        <Text bold dimColor>
          {label}
        </Text>
        {note ? (
          <Text dimColor size="footnote" tabular wrap="truncate-end">
            {note}
          </Text>
        ) : null}
      </Box>
    )
    const report = a.status !== 'running' && story && lastSay >= 0 && lastSay === story.blocks.length - 1 ? story.blocks[lastSay] : undefined
    const steps = story ? (report ? story.blocks.slice(0, -1) : story.blocks) : []
    const step = (b: Block, n: number) =>
      b.kind === 'tools' ? (
        <Svg key={`b${n}`} source={toolsSvg(inner, b.items, tier, v.look)} alt={toolsAlt(b.items)} width={FLUID_W} height={toolsHeight(b.items)} />
      ) : (
        <Box key={`b${n}`} flexDirection="column">
          {b.kind === 'ask' || b.isReport ? (
            <Text dimColor size="footnote">
              {b.kind === 'ask' ? S.followUp : S.report}
            </Text>
          ) : null}
          <Markdown text={b.text} />
        </Box>
      )
    return (
      <Box flexDirection="column">
        <Box key="nav" flexDirection="row" justifyContent="space-between" alignItems="center" gap="md" marginBottom="sm" paddingRight="xs">
          <Box flexShrink={0}>{back('back')}</Box>
          {v.workflow ? (
            <Text dimColor size="footnote" wrap="truncate-end">
              {v.workflow}
            </Text>
          ) : null}
        </Box>
        <Box key="who" flexDirection="row" marginBottom="xs">
          <Box flexDirection="column" flexShrink={0}>
            <Svg source={rowCrabSvg(a, v.look, v.at, 'history')} alt={`${tier} crab, ${stateWord(a.status)}`} width={CRAB_W} height={rowHeightOf(a)} />
          </Box>
          <Box flexDirection="column" flexGrow={1} width={0} paddingTop="xs" paddingRight="xs">
            <Text bold maxLines={TITLE_LINES}>
              {a.description || a.type}
            </Text>
            <Svg source={rowDetailsSvg(W - CRAB_W, a, v.look, false)} alt={rowAlt(a)} width={FLUID_W} height={bodyHeightOf(a)} />
          </Box>
        </Box>
        <Svg source={runCardSvg(W, a, v.at, v.look)} alt={rowAlt(a)} width={FLUID_W} height={runCardHeight(W)} />
        {story === null ? (
          <Box key="none" flexDirection="column" borderStyle="round" borderColor={CARD_LINE} padding="md" marginTop="md" gap="xs">
            <Text bold>{S.noHistory}</Text>
            <Text dimColor size="footnote">
              {S.noHistoryWhy}
            </Text>
          </Box>
        ) : null}
        {story?.brief ? (
          <Box key="brief-card" flexDirection="column">
            <Box flexDirection="row" marginTop="md" marginBottom="xs">
              <Button key="brief" plain onPress={act.toggleBrief}>
                <Text bold dimColor>
                  {S.brief}
                </Text>
                <Text dimColor>{v.isBriefOpen ? ' ▾' : ' ▸'}</Text>
              </Button>
            </Box>
            <Box flexDirection="column" borderStyle="round" borderColor={CARD_LINE} padding="md">
              {v.isBriefOpen ? (
                <Markdown text={story.brief} />
              ) : (
                <Text dimColor maxLines={BRIEF_LINES}>
                  {story.brief}
                </Text>
              )}
            </Box>
          </Box>
        ) : null}
        {report && report.kind === 'say' ? (
          <Box key="report" flexDirection="column">
            {heading(S.report)}
            <Box flexDirection="column" borderStyle="round" borderColor={CARD_LINE} padding="md">
              <Markdown text={report.text} />
            </Box>
          </Box>
        ) : null}
        {story ? (
          <Box key="steps" flexDirection="column">
            {heading(S.history, `${counted}${notShown}`)}
            <Box flexDirection="column" borderStyle="round" borderColor={CARD_LINE} padding="md" gap="md">
              {steps.length ? steps.map(step) : <Text dimColor>{S.nothingYet}</Text>}
            </Box>
            {rowsOf(story.blocks) > LONG_HISTORY ? (
              <Box flexDirection="row" marginTop="sm">
                {back('back-end')}
              </Box>
            ) : null}
          </Box>
        ) : null}
      </Box>
    )
  }

  const header = (
    <Box flexDirection="column">
      <Text bold wrap="truncate-end">
        {a.description || a.type}
      </Text>
      <Text dimColor wrap="truncate-end">
        {kind ? `${kind} · ` : ''}
        {modelLine(a)} · {stateWord(a.status)}
      </Text>
    </Box>
  )

  return (
    <Box flexDirection="column">
      {back('back')}
      {v.workflow ? (
        <Text dimColor wrap="truncate-end">
          {S.workflowWord} · {v.workflow}
        </Text>
      ) : null}
      {header}
      {story === null ? (
        <Text dimColor>
          {S.noHistory}. {S.noHistoryWhy}
        </Text>
      ) : (
        <Box flexDirection="column" marginTop={1}>
          {story.brief ? (
            <Box flexDirection="column" marginBottom={1}>
              <Button key="brief" plain label={`${v.isBriefOpen ? '▾' : '▸'} ${S.brief}`} onPress={act.toggleBrief} />
              {v.isBriefOpen ? (
                <Markdown text={story.brief} />
              ) : (
                <Text dimColor wrap="truncate-end">
                  {firstLine(story.brief)}
                </Text>
              )}
            </Box>
          ) : null}
          <Text dimColor>
            {S.history} · {counted}
            {notShown}
          </Text>
          {story.blocks.length ? story.blocks.map(block) : <Text dimColor>{S.nothingYet}</Text>}
          {rowsOf(story.blocks) > LONG_HISTORY ? back('back-end') : null}
        </Box>
      )}
    </Box>
  )
}
