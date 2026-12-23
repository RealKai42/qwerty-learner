import type { Reason } from '@/components/Donation/reasons'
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

/** Shows this reason instead of a random one. */
export const demoReasonAtom = atom<Reason | undefined>(undefined)
export const demoRunAtom = atom<DemoRun | null>(null)
export const demoDecisionAtom = atom('')
export const demoEventsAtom = atom<string[]>([])

/** Practice of the chosen preset, for the dialog that opens from the footer. Null before a preset is used. */
export const demoStatsAtom = atom<PracticeStats | null>(null)
export const DEMO_WORDS =
  'champion climate balcony journey platform planet governor locate medium compare abandon balance capture develop economy fashion genuine horizon imagine justice kitchen library machine natural obvious patient quality release science theory'.split(
    ' ',
  )
