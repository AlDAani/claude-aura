import type { Elements, RenderChildren, RenderSurface } from 'claude-code'

import type { AgentRun, AgentStatus, Flow, Look, Panel, WorkflowRun } from '../../types'

import { MAX_FINISHED_ROWS } from '../lib/consts'
import {
  accentOfRun,
  bodyHeightOf,
  COMPACT_H,
  CRAB_W,
  FLUID_W,
  GROUP_BODY_H,
  GROUP_H,
  groupBodySvg,
  groupIconSvg,
  headerHeight,
  headerSvg,
  nextPaint,
  paneWidth,
  PLANNED_H,
  plannedSvg,
  RAIL_W,
  phaseHeadSvg,
  PHASE_H,
  railOf,
  railSvg,
  rowCrabSvg,
  rowDetailsSvg,
  rowHeightOf,
  ruleSvg,
  SECTION_H,
  SECTION_ICON_W,
  sectionIconSvg,
  STRIP_CELL_W,
  stripCrabSvg,
  stripIconsOf,
  stripLayout,
  TIER_EFFORT,
} from '../lib/draw-pane'
import { fmtCost, fmtSpan, fmtTokens, fmtUsd, textBar } from '../lib/format'
import { modelName } from '../lib/model'
import { isFolded } from '../lib/panel'
import type { SectionKey } from '../lib/panel'
import { paletteOf, tierHex } from '../lib/palette'
import { ctxOf, kindOf, plannedOf, progressOf, sharesOf, showsSteps, tierOf, totalsOf } from '../lib/runs'
import { plural, S } from '../lib/strings'
import { failedPart, groupParts, groupsOf, isGroupOpen, linesOf, noteOf, sectionsOf, shortTitleOf } from '../lib/workflows'
import type { Group, GroupLine, Item, SectionNote } from '../lib/workflows'

const FILL_GLYPH = '\u2003'
const FILL_EM_MAX = 16
const HOVER_TINT = 'rgba(128,128,128,.12)'
export const CARD_LINE = 'rgba(128,128,128,.24)'
const CLEAR = '#00000000'
const OPEN_GLYPH = '›'
const OPEN_W = 3
const STATUS_GLYPH: Readonly<Record<AgentStatus, string>> = { running: '●', done: '✓', failed: '✗' }
const VIEW_LABEL = { compact: `⊟ ${S.compact}`, full: `⊞ ${S.expand}` } as const
const OPEN = ' ▾'
const SHUT = ' ▸'
const SECTION_GLYPH: Readonly<Record<SectionKey, string>> = { running: '●', finished: '✓', planned: '◷' }
const STRIP_GLYPHS = 30

type Chrome = { iconOf: (key: SectionKey) => RenderChildren; listOf: (key: SectionKey, rows: RenderChildren[]) => RenderChildren[] }

export const CARD_LINES = 2
const ROW_PAD = 6

export const stateWord = (status: AgentStatus): string =>
  status === 'running' ? S.isRunning : status === 'failed' ? S.isFailed : S.isFinished

export const modelLine = (a: AgentRun): string => (a.effort ? `${modelName(a.model)} · ${a.effort}` : modelName(a.model))

export const tookOf = (a: AgentRun): string => (a.status !== 'running' && a.endedAt ? fmtSpan(a.endedAt - a.startedAt) : '')

export const rowAlt = (a: AgentRun): string => {
  const kind = kindOf(a)
  const title = a.description || a.type
  const parts = [kind ? `${title}: ${kind}` : title, modelLine(a), tookOf(a) ? `${stateWord(a.status)} in ${tookOf(a)}` : stateWord(a.status)]
  if (showsSteps(a)) parts.push(`step ${a.stepDone ?? 0} of ${a.stepTotal}${a.stepNote ? `, ${a.stepNote}` : ''}`)
  parts.push(`${S.ctx} ${ctxOf(a)}%`, `≈${fmtCost(a.costUsd)}`)
  return parts.join(', ')
}

export const groupAlt = (g: Group): string =>
  [`${g.name}: ${S.workflowWord}`, ...groupParts(g), failedPart(g), `≈${fmtCost(g.cost)}`].filter(Boolean).join(', ')

export type PaneView = {
  surface: RenderSurface
  list: readonly AgentRun[]
  workflows: readonly WorkflowRun[]
  flow: Flow | null
  panel: Panel
  look: Look
  total: number | null
  context: number | null
  at: number
  bodyColumns: number
}

export type PaneActions = {
  toggleCompact: () => unknown
  toggleSection: (key: SectionKey) => unknown
  toggleGroup: (id: string, isOpen: boolean) => unknown
  openRun: (id: string) => unknown
}

export const paneTree = (ui: Elements[RenderSurface], v: PaneView, act: PaneActions) => {
  nextPaint(v.surface)
  const { Box, Text, Button } = ui
  const { list, at } = v
  const f = v.flow
  const p = v.panel
  const lookId = v.look
  const isDesktop = v.surface === 'desktop' && 'Svg' in ui
  const running = list.filter(a => a.status === 'running').reverse()
  const finishedRuns = list.filter(a => a.status !== 'running').reverse().slice(0, MAX_FINISHED_ROWS)
  const sections = sectionsOf(list, groupsOf(list, v.workflows))
  const finished = sections.finished.slice(0, MAX_FINISHED_ROWS)
  const hidden = sections.finished.length - finished.length
  const planned = plannedOf(f, list)
  const t = totalsOf(list)
  const shares = sharesOf(list)
  const byModel = shares.length > 1 ? shares : []
  const title = f && !f.isFinished ? f.title : ''
  const isEmpty = list.length === 0 && planned.length === 0
  const sessionText = [v.total === null ? '' : `${S.sessionWord} ≈${fmtUsd(v.total)}`, v.context === null ? '' : `${S.contextWord} ${v.context}%`]
    .filter(Boolean)
    .join(' · ')
  const summary = [`≈${fmtUsd(t.cost)}`, `${fmtTokens(t.tokens)} ${plural(t.tokens, 'token', 'tokens')}`, sessionText]
    .filter(Boolean)
    .concat(byModel.map(sh => `${sh.name} ≈${fmtCost(sh.cost)}`))
    .join(', ')

  const firstKey = isEmpty ? 'empty' : sections.running.length ? 'running' : sections.finished.length ? 'finished' : 'planned'
  const sectionHead = (key: SectionKey, label: string, count: number, note: SectionNote | null, chrome: Chrome) => {
    const isShut = isFolded(p, key)
    const isFirst = key === firstKey
    return (
      <Box
        key={`h-${key}`}
        flexDirection="row"
        justifyContent="space-between"
        alignItems="center"
        marginTop={isFirst || !isDesktop ? 'xs' : 'md'}
        marginBottom={isDesktop ? 'xs' : 0}
      >
        <Box flexDirection="row" alignItems="center" gap={isDesktop ? 0 : 1}>
          {chrome.iconOf(key)}
          <Button key={`section-${key}`} plain onPress={() => act.toggleSection(key)}>
            <Text bold dimColor>
              {label}
            </Text>
            <Text dimColor>{` ${count}${isShut ? SHUT : OPEN}`}</Text>
          </Button>
        </Box>
        {isShut && note ? (
          <Text dimColor wrap="truncate-end">
            {note.failed ? <Text color="error">{`${note.failed} ${S.isFailed} · `}</Text> : null}≈{fmtCost(note.cost)}
          </Text>
        ) : null}
      </Box>
    )
  }
  const titleOf = (a: AgentRun, title: string) => {
    return a.agentId ? (
      <Button key={`open-${a.id}`} plain onPress={() => act.openRun(a.id)}>
        <Text bold>{title}</Text>
      </Button>
    ) : (
      <Text bold>{title}</Text>
    )
  }
  const groupTitle = (g: Group, isOpen: boolean) => (
    <Button key={`fold-${g.id}`} plain onPress={() => act.toggleGroup(g.id, isOpen)}>
      <Text bold>{g.name}</Text>
      <Text dimColor>{isOpen ? OPEN : SHUT}</Text>
    </Button>
  )
  const earlier = hidden > 0 && !isFolded(p, 'finished') && (
    <Text key="earlier" dimColor>
      +{hidden} {S.earlier}
    </Text>
  )
  const body = (itemOf: (it: Item) => RenderChildren, plannedOne: (n: number) => RenderChildren, chrome: Chrome): RenderChildren[] => [
    isEmpty && (
      <Box key="h-empty" flexDirection="row" alignItems="center" marginTop="xs">
        <Text dimColor>{S.empty}</Text>
      </Box>
    ),
    sections.running.length > 0 && sectionHead('running', S.running, running.length, noteOf(sections.running), chrome),
    ...(isFolded(p, 'running') ? [] : chrome.listOf('running', sections.running.map(itemOf))),
    sections.finished.length > 0 && sectionHead('finished', S.finished, sections.finishedAgents, noteOf(sections.finished), chrome),
    ...(isFolded(p, 'finished') ? [] : chrome.listOf('finished', finished.map(itemOf))),
    earlier,
    planned.length > 0 && sectionHead('planned', S.planned, planned.length, null, chrome),
    ...(isFolded(p, 'planned') ? [] : chrome.listOf('planned', planned.map((_, n) => plannedOne(n)))),
  ]

  if (isDesktop && 'Svg' in ui) {
    const { Svg } = ui
    const W = paneWidth(v.bodyColumns)
    const inner = W - CARD_LINES - ROW_PAD * 2
    const palette = paletteOf(lookId)
    const viewToggle = (
      <Button
        key="compact"
        plain
        dimColor
        hover={{ dimColor: false }}
        label={p.isCompact ? VIEW_LABEL.full : VIEW_LABEL.compact}
        onPress={act.toggleCompact}
      />
    )
    const wholeRow = (key: string, label: string, width: number, onPress: () => void) => {
      const fill = FILL_GLYPH.repeat(Math.max(1, Math.floor((width - 8) / FILL_EM_MAX)))
      const half = (id: string, side: { left: 0 } | { right: 0 }) => (
        <Box key={`${id}-box`} position="absolute" top={0} bottom={0} {...side} flexDirection="row" alignItems="stretch">
          <Button key={id} plain label={label} hover={{ backgroundColor: CLEAR }} onPress={onPress}>
            <Text>{fill}</Text>
          </Button>
        </Box>
      )
      return [half(key, { left: 0 }), half(`${key}-end`, { right: 0 })]
    }
    const runRow = (a: AgentRun, width: number, name = a.description || a.type, isNested = false) => {
      const bodyW = width - CRAB_W
      const agentId = a.agentId
      return (
        <Box key={`row-${a.id}`} flexDirection="row" paddingLeft={isNested ? 0 : 'xs'} paddingRight="xs" hover={agentId ? { backgroundColor: HOVER_TINT } : undefined}>
          <Box flexShrink={0}>
            <Svg source={rowCrabSvg(a, lookId, at)} alt={`${tierOf(a.type)} crab, ${stateWord(a.status)}`} width={CRAB_W} height={rowHeightOf(a)} />
          </Box>
          <Box flexDirection="column" flexGrow={1} width={0} paddingTop="xs">
            <Box flexDirection="row" alignItems="center">
              <Box flexDirection="row" flexGrow={1} width={0}>
                <Text bold wrap="truncate-end">
                  {name}
                </Text>
              </Box>
              {agentId ? (
                <Box flexDirection="row" flexShrink={0} width={OPEN_W} justifyContent="flex-end" paddingRight="xs">
                  <Text dimColor hover={{ color: tierHex(palette, accentOfRun(a)), dimColor: false, bold: true }}>
                    {OPEN_GLYPH}
                  </Text>
                </Box>
              ) : null}
            </Box>
            <Svg source={rowDetailsSvg(bodyW, a, lookId)} alt={rowAlt(a)} width={FLUID_W} height={bodyHeightOf(a)} />
          </Box>
          {agentId ? wholeRow(`open-${a.id}`, name, width, () => act.openRun(a.id)) : null}
        </Box>
      )
    }
    const groupBlock = (g: Group) => {
      const isOpen = isGroupOpen(g, p.openGroups)
      const lines = isOpen ? linesOf(g) : []
      const rows = lines.flatMap(l => (l.kind === 'run' ? [l.run] : []))
      const rail = railOf(lines.map(l => (l.kind === 'phase' ? PHASE_H : rowHeightOf(l.run))))
      const isPhased = g.phases.length > 0
      const lineOf = (l: GroupLine) =>
        l.kind === 'phase' ? (
          <Box key={`ph-${g.id}-${l.phase.name}`} flexDirection="column" paddingRight="xs">
            <Svg
              source={phaseHeadSvg(inner - RAIL_W, l.phase, g.tone, lookId)}
              alt={`${l.phase.name}: ${l.phase.done + l.phase.failed} of ${l.phase.runs.length} ${plural(l.phase.runs.length, 'agent', 'agents')} finished`}
              width={FLUID_W}
              height={PHASE_H}
            />
          </Box>
        ) : (
          runRow(l.run, inner - RAIL_W, shortTitleOf(l.run, isPhased), true)
        )
      const bodyW = inner - CRAB_W
      return (
        <Box key={`wf-${g.id}`} flexDirection="column">
          <Box key={`wf-head-${g.id}`} flexDirection="row" paddingX="xs" paddingTop="sm" hover={{ backgroundColor: HOVER_TINT }}>
            <Box flexShrink={0}>
              <Svg source={groupIconSvg(g.tone, rows.length > 0, lookId)} alt={S.workflowWord} width={CRAB_W} height={GROUP_H} />
            </Box>
            <Box flexDirection="column" flexGrow={1} width={0}>
              <Box flexDirection="row" alignItems="center" gap="xs">
                <Text bold wrap="truncate-end">
                  {g.name}
                </Text>
                <Box flexShrink={0}>
                  <Text dimColor>{(isOpen ? OPEN : SHUT).trim()}</Text>
                </Box>
              </Box>
              <Svg source={groupBodySvg(bodyW, g, lookId)} alt={groupAlt(g)} width={FLUID_W} height={GROUP_BODY_H} />
            </Box>
            {wholeRow(`fold-${g.id}`, g.name, W, () => act.toggleGroup(g.id, isOpen))}
          </Box>
          {rows.length > 0 && (
            <Box flexDirection="row" paddingLeft="xs" paddingBottom="xs">
              <Box flexShrink={0}>
                <Svg
                  source={railSvg(rail.height, rail.end, g.tone, lookId)}
                  alt={`${rows.length} ${plural(rows.length, 'agent', 'agents')} of ${g.name}`}
                  width={RAIL_W}
                  height={rail.height}
                />
              </Box>
              <Box flexDirection="column" flexGrow={1} width={0}>
                {lines.map(lineOf)}
              </Box>
            </Box>
          )}
        </Box>
      )
    }
    const itemOf = (it: Item) => (it.kind === 'group' ? groupBlock(it.group) : runRow(it.run, inner))
    const plannedOne = (n: number) => {
      const pl = planned[n]
      return pl ? (
        <Box key={`plan-${pl.n}`} flexDirection="column" paddingX="xs">
          <Svg source={plannedSvg(inner, pl, lookId)} alt={`${pl.n}. ${pl.title}: ${pl.tier}, ${S.isPlanned}`} width={FLUID_W} height={PLANNED_H} />
        </Box>
      ) : null
    }

    if (p.isCompact) {
      const icons = stripIconsOf(list, planned)
      const strip = stripLayout(W, VIEW_LABEL.full, icons.length, t, v.total, v.context)
      const shown = icons.slice(0, strip.fit)
      const more = icons.length - shown.length
      return (
        <Box key="strip" flexDirection="row" alignItems="center" justifyContent="space-between" gap="md">
          <Box flexDirection="row" alignItems="center" gap="md" flexGrow={1}>
            {shown.length > 0 && (
              <Box flexDirection="row" alignItems="center" flexShrink={0}>
                {shown.map(ic => (
                  <Svg key={`crab-${ic.key}`} source={stripCrabSvg(ic, lookId, at)} alt={ic.alt} width={STRIP_CELL_W} height={COMPACT_H} />
                ))}
                {more > 0 && (
                  <Box marginLeft="xs">
                    <Text dimColor size="footnote" tabular>
                      +{more}
                    </Text>
                  </Box>
                )}
              </Box>
            )}
            {isEmpty ? (
              <Text dimColor size="footnote">
                {S.empty}
              </Text>
            ) : strip.summary.length > 0 ? (
              <Text dimColor size="footnote" tabular wrap="truncate-end">
                {strip.summary.map((part, n) => (
                  <Text key={`sum-${n}`} color={part.isHot ? 'error' : undefined}>
                    {n ? ` · ${part.text}` : part.text}
                  </Text>
                ))}
              </Text>
            ) : null}
          </Box>
          <Box flexShrink={0}>{viewToggle}</Box>
        </Box>
      )
    }
    return (
      <Box flexDirection="column">
        <Box key="head" flexDirection="row" justifyContent="space-between" alignItems="center" marginBottom="xs">
          <Text bold wrap="truncate-end">
            {title}
          </Text>
          {viewToggle}
        </Box>
        <Svg
          source={headerSvg(W, '', t, v.total, v.context, lookId, shares)}
          alt={title ? `${title}: ${summary}` : summary}
          width={FLUID_W}
          height={headerHeight(W, '', v.total, v.context, shares)}
        />
        {body(itemOf, plannedOne, {
          iconOf: key => <Svg source={sectionIconSvg(key, lookId)} alt={key} width={SECTION_ICON_W} height={SECTION_H} />,
          listOf: (key, rows) =>
            rows.length
              ? [
                  <Box key={`list-${key}`} flexDirection="column" borderStyle="round" borderColor={CARD_LINE} padding={0} overflow="hidden">
                    {rows.flatMap((one, n) => (n ? [<Svg key={`rule-${key}-${n}`} source={ruleSvg(CRAB_W + ROW_PAD, lookId)} alt="" width={FLUID_W} height={1} />, one] : [one]))}
                  </Box>,
                ]
              : [],
        })}
      </Box>
    )
  }

  const palette = paletteOf(lookId)
  const cols = Math.max(24, v.bodyColumns || 40)
  const barW = Math.max(6, Math.min(20, cols - 34))
  const statusColor = (status: AgentStatus, color: string) => (status === 'failed' ? 'error' : status === 'done' ? 'success' : color)
  const row = (a: AgentRun, name = a.description || a.type) => {
    const color = tierHex(palette, tierOf(a.type))
    const kind = kindOf(a)
    const ctx = ctxOf(a)
    const progress = a.status === 'running' ? progressOf(a) : null
    const steps = showsSteps(a) ? `${a.stepDone ?? 0}/${a.stepTotal}${a.stepNote ? ' ' + a.stepNote : ''} · ` : ''
    return (
      <Box key={a.id} flexDirection="column" marginBottom={1}>
        <Box flexDirection="row" gap={1}>
          <Text color={color}>▣</Text>
          {titleOf(a, name)}
          <Text color={statusColor(a.status, color)}>{STATUS_GLYPH[a.status]}</Text>
        </Box>
        <Text dimColor wrap="truncate-end">
          {'  '}
          {kind ? `${kind} · ` : ''}
          {modelLine(a)}
          {tookOf(a) ? ` · ${tookOf(a)}` : ''}
          {a.round > 1 ? ` · ${S.round} ${a.round}` : ''}
          {a.status === 'failed' ? <Text color="error"> · {S.failed}</Text> : null}
        </Text>
        <Text wrap="truncate-end">
          {'  '}
          {progress === null ? null : <Text color={color}>{textBar(progress, barW)} </Text>}
          <Text dimColor>
            {steps}
            {S.ctx} {ctx}% · ≈{fmtCost(a.costUsd)}
          </Text>
        </Text>
      </Box>
    )
  }
  const groupText = (g: Group) => {
    const isOpen = isGroupOpen(g, p.openGroups)
    const color = tierHex(palette, g.tone)
    const failed = failedPart(g)
    return (
      <Box key={`wf-${g.id}`} flexDirection="column" marginBottom={1}>
        <Box key={`wf-head-${g.id}`} flexDirection="row" gap={1}>
          <Text color={color}>◆</Text>
          {groupTitle(g, isOpen)}
          <Text color={statusColor(g.status, color)}>{STATUS_GLYPH[g.status]}</Text>
        </Box>
        <Text wrap="truncate-end">
          {'  '}
          <Text color={color}>{S.workflowWord}</Text>
          <Text dimColor> · {groupParts(g).join(' · ')}</Text>
          {failed ? <Text color="error"> · {failed}</Text> : null}
          <Text dimColor> · ≈{fmtCost(g.cost)}</Text>
        </Text>
        <Text wrap="truncate-end">
          {'  '}
          {g.runs.slice(0, STRIP_GLYPHS).map((a, n) => (
            <Text key={`s${n}`} color={statusColor(a.status, color)}>
              ■
            </Text>
          ))}
          {g.runs.length > STRIP_GLYPHS ? <Text dimColor> +{g.runs.length - STRIP_GLYPHS}</Text> : null}
        </Text>
        {isOpen && (
          <Box flexDirection="column" marginLeft={2} marginTop={1}>
            {linesOf(g).map(l =>
              l.kind === 'phase' ? (
                <Text key={`ph-${l.phase.name}`} wrap="truncate-end">
                  <Text color={color} bold>
                    {l.phase.name}
                  </Text>
                  <Text dimColor>
                    {' '}
                    {l.phase.done + l.phase.failed}/{l.phase.runs.length}
                  </Text>
                  {l.phase.failed ? <Text color="error"> · {l.phase.failed} {S.isFailed}</Text> : null}
                </Text>
              ) : (
                row(l.run, shortTitleOf(l.run, g.phases.length > 0))
              ),
            )}
          </Box>
        )}
      </Box>
    )
  }
  const itemText = (it: Item) => (it.kind === 'group' ? groupText(it.group) : row(it.run))
  const plannedText = (n: number) => {
    const pl = planned[n]
    return pl ? (
      <Box key={`plan-${pl.n}`} flexDirection="column" marginBottom={1}>
        <Text dimColor wrap="truncate-end">
          <Text color={tierHex(palette, pl.tier)}>▢</Text> {pl.n}. {pl.title} ◷
        </Text>
        <Text dimColor wrap="truncate-end">
          {'  '}
          {pl.tier}
          {TIER_EFFORT[pl.tier] ? ` · ${TIER_EFFORT[pl.tier]} ${S.effort}` : ''}
          {pl.after.length ? ` · ${S.after} ${pl.after.join(', ')}` : ''}
        </Text>
      </Box>
    ) : null
  }

  return (
    <Box flexDirection="column">
      <Box flexDirection="row" justifyContent="space-between">
        <Text bold wrap="truncate-end">
          {title}
        </Text>
        <Button key="compact" label={p.isCompact ? S.expand : S.compact} plain dimColor onPress={act.toggleCompact} />
      </Box>
      <Text dimColor>
        ≈{fmtUsd(t.cost)} · {fmtTokens(t.tokens)} {plural(t.tokens, 'token', 'tokens')}
        {sessionText && ` · ${sessionText}`}
      </Text>
      {byModel.length > 0 && !p.isCompact ? (
        <Text wrap="truncate-end">
          {byModel.map((sh, n) => (
            <Text key={`m${n}`}>
              {n ? '  ' : ''}
              <Text color={tierHex(palette, sh.tone)}>●</Text>
              <Text dimColor>{` ${sh.name} ≈${fmtCost(sh.cost)}`}</Text>
            </Text>
          ))}
        </Text>
      ) : null}
      {p.isCompact ? (
        <Text wrap="truncate-end">
          {[...running, ...finishedRuns].map(a => (
            <Text key={a.id} color={tierHex(palette, tierOf(a.type))}>
              {STATUS_GLYPH[a.status]}{' '}
            </Text>
          ))}
          {planned.map(pl => (
            <Text key={`plan-${pl.n}`} dimColor>
              ◷{' '}
            </Text>
          ))}
        </Text>
      ) : (
        <Box flexDirection="column" marginTop={1}>
          {body(itemText, plannedText, {
            listOf: (_, rows) => rows,
            iconOf: key => (
              <Text color={key === 'running' ? tierHex(palette, 'heavy') : key === 'finished' ? 'success' : undefined} dimColor={key === 'planned'}>
                {SECTION_GLYPH[key]}
              </Text>
            ),
          })}
        </Box>
      )}
    </Box>
  )
}
