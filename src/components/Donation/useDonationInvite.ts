import { loadDonationFonts } from './fonts'
import type { ChapterResult, InviteScene, PracticeStats } from './rules'
import { RULES, chooseInvite } from './rules'
import { readChapterResult, readPracticeStats, toSentenceResult } from './stats'
import { donationDialogAtom, donationHistoryAtom } from './store'
import { getDictionaryName } from '@/i18n/dictionary'
import type { Session } from '@/pages/Sentence/session'
import type { TypingState } from '@/pages/Typing/store/type'
import { currentDictInfoAtom, isReviewModeAtom } from '@/store'
import { isPracticeListId } from '@/store/wordBookAtom'
import { isDialogOpen } from '@/utils/hotkeys'
import { useAtomValue, useSetAtom } from 'jotai'
import { useEffect, useRef } from 'react'

/** Invites after a chapter of words. */
export function useChapterInvite(state: TypingState) {
  const dictionary = useAtomValue(currentDictInfoAtom)
  const isReview = useAtomValue(isReviewModeAtom)
  useDonationInvite(state.isFinished, () =>
    readChapterResult(state, dictionary, getDictionaryName(dictionary), isReview || isPracticeListId(dictionary.id)),
  )
}

/** Invites after a group of sentences, while its results are on show. Both share the days without an invitation. */
export function useSentenceInvite(finished: Session | undefined) {
  useDonationInvite(finished !== undefined, () => finished && toSentenceResult(finished))
}

/** Invites to donate at a good moment, after the results have had some time for themselves. */
function useDonationInvite(isFinished: boolean, readResult: () => Promise<ChapterResult> | ChapterResult | undefined) {
  const history = useAtomValue(donationHistoryAtom)
  const setHistory = useSetAtom(donationHistoryAtom)
  const setDialog = useSetAtom(donationDialogAtom)

  const latest = useRef({ history, readResult })
  latest.current = { history, readResult }

  useEffect(() => {
    if (!isFinished) return

    let timer: number | undefined
    let isGone = false
    let invite: { scene: InviteScene; stats: PracticeStats } | undefined

    const show = () => {
      if (!invite) return
      // Another dialog is in use, such as the one for sharing the results.
      if (isDialogOpen()) {
        timer = window.setTimeout(show, 1000)
        return
      }
      const { scene, stats } = invite
      invite = undefined
      setDialog({ source: 'invite', scene, stats })
      setHistory((old) => ({
        ...old,
        shown: { ...old.shown, [scene.key]: Date.now() },
        lastShownAt: Date.now(),
        deferrals: 0,
      }))
    }

    const delay = latest.current.history.deferrals > 0 ? RULES.shortDelay : RULES.delay
    // The records of the last word and the chapter are saved in the meantime.
    timer = window.setTimeout(async () => {
      const { history, readResult } = latest.current
      const [stats, chapter] = await Promise.all([readPracticeStats(), readResult()])
      if (isGone || !chapter) return
      const decision = chooseInvite(stats, chapter, history, Date.now())
      if (!('scene' in decision)) return
      loadDonationFonts()
      invite = { scene: decision.scene, stats }
      timer = window.setTimeout(show, delay - RULES.shortDelay / 2)
    }, RULES.shortDelay / 2)

    return () => {
      isGone = true
      window.clearTimeout(timer)
      // Someone who went on before the invitation sees it sooner after the next chapter.
      if (invite) setHistory((old) => ({ ...old, deferrals: old.deferrals + 1 }))
    }
  }, [isFinished, setDialog, setHistory])
}
