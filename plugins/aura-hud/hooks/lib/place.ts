import type { Place } from '../../types'

export const NO_PLACE: Place = { run: '', isEnd: false }

const NEAR_END_ROWS = 1

export const placeAfter = (run: string, at: { offset: number; bodyRows: number; contentRows: number }): Place => ({
  run,
  isEnd: at.offset > 0 && at.offset + at.bodyRows + NEAR_END_ROWS >= at.contentRows,
})

export const samePlace = (a: Place, b: Place): boolean => a.run === b.run && a.isEnd === b.isEnd

export const isEndLost = (place: Place, run: string, shownAt: number): boolean => run !== '' && place.run === run && place.isEnd && shownAt === 0
