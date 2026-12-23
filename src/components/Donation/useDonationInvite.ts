import { loadDonationFonts } from './fonts'
import type { InviteDecision, InviteScene, PracticeStats } from './rules'
import { RULES, chooseInvite, findScenes } from './rules'
import { readChapterResult, readPracticeStats } from './stats'
import { donationDialogAtom, donationHistoryAtom } from './store'
import { demoDecisionAtom, demoRunAtom } from '@/demo/donationDemo'
import { getDictionaryName } from '@/i18n/dictionary'
import type { TypingState } from '@/pages/Typing/store/type'
import { currentDictInfoAtom, isReviewModeAtom } from '@/store'
import { isPracticeListId } from '@/store/wordBookAtom'
import { isDialogOpen } from '@/utils/hotkeys'
import { useAtomValue, useSetAtom } from 'jotai'
import { useEffect, useRef } from 'react'

/** Invites to donate at a good moment, after the results have had some time for themselves. */
export function useDonationInvite(state: TypingState) {
  const history = useAtomValue(donationHistoryAtom)
  const setHistory = useSetAtom(donationHistoryAtom)
  const setDialog = useSetAtom(donationDialogAtom)
  const dictionary = useAtomValue(currentDictInfoAtom)
  const isReview = useAtomValue(isReviewModeAtom)

  const demo = useAtomValue(demoRunAtom)
  const setDecision = useSetAtom(demoDecisionAtom)

  const latest = useRef({ state, history, dictionary, isReview, demo })
  latest.current = { state, history, dictionary, isReview, demo }
  const { isFinished } = state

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
      const { state, history, dictionary, isReview, demo } = latest.current
      const [stats, chapter] = demo
        ? [demo.stats, demo.chapter]
        : await Promise.all([
            readPracticeStats(),
            readChapterResult(state, dictionary, getDictionaryName(dictionary), isReview || isPracticeListId(dictionary.id)),
          ])
      if (isGone) return
      const forced = demo?.forcedType && findScenes(stats, chapter).find(({ type }) => type === demo.forcedType)
      const decision = forced ? { scene: forced } : chooseInvite(stats, chapter, history, Date.now())
      if (!forced) setDecision(describe(decision))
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
  }, [isFinished, demo?.id, setDecision, setDialog, setHistory])
}

function describe(decision: InviteDecision) {
  if ('scene' in decision) return `会出现：${decision.scene.key}`
  const { reason, days } = decision
  return {
    new: '不出现：还没练满 5 章',
    skipped: '不出现：这一章大半是跳过的',
    muted: `不出现：用户选了不再提醒，还剩 ${days} 天`,
    supported: `不出现：刚捐过，还有 ${days} 天安静期`,
    interval: `不出现：离上次太近，再过 ${days} 天才会出现`,
    noScene: '不出现：现在没有合适的时刻',
  }[reason]
}
