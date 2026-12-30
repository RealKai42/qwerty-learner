import { loadDonationFonts } from './fonts'
import type { ChapterResult, InviteScene, PracticeStats } from './rules'
import { RULES, chooseInvite } from './rules'
import { readChapterResult, readPracticeStats, toArticleResult, toSentenceResult } from './stats'
import { donationDialogAtom, donationHistoryAtom, inviteStateAtom, readHistory } from './store'
import { getDictionaryName } from '@/i18n/dictionary'
import type { Article, Results } from '@/pages/Articles/article'
import type { Session } from '@/pages/Sentence/session'
import type { TypingState } from '@/pages/Typing/store/type'
import { currentDictInfoAtom, isReviewModeAtom, missedPracticeAtom } from '@/store'
import { isPracticeListId } from '@/store/wordBookAtom'
import { isDialogOpen } from '@/utils/hotkeys'
import { useAtomValue, useSetAtom, useStore } from 'jotai'
import { useEffect, useRef } from 'react'

/** Invites after a chapter of words. */
export function useChapterInvite(state: TypingState) {
  const dictionary = useAtomValue(currentDictInfoAtom)
  const isReview = useAtomValue(isReviewModeAtom)
  const isMissedPractice = useAtomValue(missedPracticeAtom) !== null
  useDonationInvite(state.isFinished && !isMissedPractice, () =>
    readChapterResult(state, dictionary, getDictionaryName(dictionary), isReview || isPracticeListId(dictionary.id)),
  )
}

/** Invites after a group of sentences, while its results are on show. All kinds of practice share the days without an invitation. */
export function useSentenceInvite(finished: Session | undefined) {
  useDonationInvite(finished !== undefined, () => finished && toSentenceResult(finished))
}

/** Invites after an article, while its results are on show. */
export function useArticleInvite(finished: { article: Article; results: Results } | undefined) {
  useDonationInvite(finished !== undefined, () => finished && toArticleResult(finished.article, finished.results))
}

/** Invites to donate at a good moment, after the results have had some time for themselves. */
function useDonationInvite(isFinished: boolean, readResult: () => Promise<ChapterResult> | ChapterResult | undefined) {
  const setHistory = useSetAtom(donationHistoryAtom)
  const setDialog = useSetAtom(donationDialogAtom)
  const setInviteState = useSetAtom(inviteStateAtom)
  const store = useStore()

  const latestReadResult = useRef(readResult)
  latestReadResult.current = readResult

  useEffect(() => {
    if (!isFinished) return

    let timer: number | undefined
    let isGone = false
    let invite: { scene: InviteScene; stats: PracticeStats; chapter: ChapterResult } | undefined
    setInviteState('deciding')

    const show = () => {
      if (!invite) return
      // Another dialog is in use, such as the one for sharing the results.
      if (isDialogOpen()) {
        timer = window.setTimeout(show, 1000)
        return
      }
      const { scene, stats, chapter } = invite
      invite = undefined
      // The user can have donated in another tab in the meantime.
      if (!('scene' in chooseInvite(stats, chapter, readHistory(), Date.now()))) return setInviteState('none')
      setDialog({ source: 'invite', scene, stats })
      setHistory((old) => ({
        ...old,
        shown: { ...old.shown, [scene.key]: Date.now() },
        lastShownAt: Date.now(),
        deferrals: 0,
      }))
    }

    const delay = readHistory().deferrals > 0 ? RULES.shortDelay : RULES.delay
    // The records of the last word and the chapter are saved in the meantime.
    timer = window.setTimeout(async () => {
      const read = await Promise.all([readPracticeStats(), latestReadResult.current()]).catch((error) => {
        // Without the records, there is nothing to choose an invitation by.
        console.error('读取练习记录时出错：', error)
        return undefined
      })
      if (isGone) return
      const [stats, chapter] = read ?? []
      const decision = stats && chapter && chooseInvite(stats, chapter, readHistory(), Date.now())
      if (!decision || !('scene' in decision)) return setInviteState('none')
      setInviteState('coming')
      loadDonationFonts()
      invite = { scene: decision.scene, stats, chapter }
      timer = window.setTimeout(show, delay - RULES.shortDelay / 2)
    }, RULES.shortDelay / 2)

    // Whoever opens the dialog on their own has seen all of it. These results do not invite any more, and as nobody was
    // invited, the next ones still can.
    const stopWatching = store.sub(donationDialogAtom, () => {
      const dialog = store.get(donationDialogAtom)
      if (!dialog || dialog.source === 'invite') return
      isGone = true
      window.clearTimeout(timer)
      invite = undefined
      setInviteState('none')
    })

    return () => {
      stopWatching()
      isGone = true
      window.clearTimeout(timer)
      setInviteState('none')
      // Someone who went on before the invitation sees it sooner after the next chapter.
      if (invite) setHistory((old) => ({ ...old, deferrals: old.deferrals + 1 }))
    }
  }, [isFinished, setDialog, setHistory, setInviteState, store])
}
