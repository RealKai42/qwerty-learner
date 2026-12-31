import type { PageLocationState } from '@/hooks/useBackToPractice'
import { useNextPageState, usePracticePath } from '@/hooks/useBackToPractice'
import { chooseShownChapter } from '@/pages/Typing/shownChapter'
import { idDictionaryMap } from '@/resources/dictionary'
import type { DictPlace } from '@/store/dictPlaceAtom'
import { openChapterAtom } from '@/store/dictPlaceAtom'
import { sentenceDictIdAtom } from '@/store/sentenceAtom'
import { useSetAtom } from 'jotai'
import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/** What the sentences get when the user comes back from the gallery. */
export type SentenceLocationState = { chapter?: number }

const useIsForCards = () => !!(useLocation().state as PageLocationState | null)?.cardsDepth

/** The gallery opened from the sentences leads back to them. The cards may have been opened from them too, and come first. */
export const useIsForSentences = () => {
  const isForCards = useIsForCards()
  return usePracticePath() === '/sentences' && !isForCards
}

/** Opens a chapter on the practice page, or, for English, the cards when the gallery was opened from them, or the sentences of the dictionary. The sentences leave the place in the words as it is. */
export default function useOpenChapter() {
  const openChapter = useSetAtom(openChapterAtom)
  const navigate = useNavigate()
  const isForSentences = useIsForSentences()
  const isForCards = useIsForCards()
  const { from, depth } = useNextPageState()
  const setSentenceDict = useSetAtom(sentenceDictIdAtom)

  return useCallback(
    (dictId: string, { chapter, progress }: DictPlace, isChosen = false) => {
      // The sentences and the cards are for English. A beginner of another language would find an empty page there.
      const language = idDictionaryMap[dictId]?.language ?? 'en'
      const hasOnlyWords = !['en', 'code'].includes(language)
      if (isForSentences && !hasOnlyWords) {
        setSentenceDict(dictId)
        // Otherwise, the sentences go on where they stopped.
        const state: SentenceLocationState = isChosen ? { chapter } : {}
        navigate('/sentences', { state })
        return
      }
      chooseShownChapter()
      openChapter({ dictId, chapter, progress })
      if (isForCards && !hasOnlyWords) navigate('/memorize', { state: { from, depth } satisfies PageLocationState })
      else navigate('/')
    },
    [depth, from, isForCards, isForSentences, navigate, openChapter, setSentenceDict],
  )
}
