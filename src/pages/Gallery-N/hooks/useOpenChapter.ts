import type { PageLocationState } from '@/hooks/useBackToPractice'
import { useNextPageState, usePracticePath } from '@/hooks/useBackToPractice'
import { chooseShownChapter } from '@/pages/Typing/shownChapter'
import type { DictPlace } from '@/store/dictPlaceAtom'
import { openChapterAtom } from '@/store/dictPlaceAtom'
import { sentenceDictIdAtom } from '@/store/sentenceAtom'
import { useSetAtom } from 'jotai'
import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/** What the sentences get when the user comes back from the gallery. */
export type SentenceLocationState = { chapter?: number }

/** The gallery opened from the sentences leads back to them. */
export const useIsForSentences = () => usePracticePath() === '/sentences'

/** Opens a chapter on the practice page, or the cards when the gallery was opened from them, or the sentences of the dictionary. The sentences leave the place in the words as it is. */
export default function useOpenChapter() {
  const openChapter = useSetAtom(openChapterAtom)
  const navigate = useNavigate()
  const isForSentences = useIsForSentences()
  const isForCards = !!(useLocation().state as PageLocationState | null)?.cardsDepth
  const { from, depth } = useNextPageState()
  const setSentenceDict = useSetAtom(sentenceDictIdAtom)

  return useCallback(
    (dictId: string, { chapter, progress }: DictPlace, isChosen = false) => {
      if (isForSentences) {
        setSentenceDict(dictId)
        // Otherwise, the sentences go on where they stopped.
        const state: SentenceLocationState = isChosen ? { chapter } : {}
        navigate('/sentences', { state })
        return
      }
      chooseShownChapter()
      openChapter({ dictId, chapter, progress })
      if (isForCards) navigate('/memorize', { state: { from, depth } satisfies PageLocationState })
      else navigate('/')
    },
    [depth, from, isForCards, isForSentences, navigate, openChapter, setSentenceDict],
  )
}
