import type { ChapterResult, PracticeStats } from '@/components/Donation/rules'
import { atom } from 'jotai'

/** Demo only. This folder must not go into a release. */
export type DemoRun = {
  id: number
  stats: PracticeStats
  chapter: ChapterResult
  /** Shows this moment, whatever the rules say. */
  forcedType?: string
}

export const demoRunAtom = atom<DemoRun | null>(null)
export const demoDecisionAtom = atom('')
export const demoEventsAtom = atom<string[]>([])
