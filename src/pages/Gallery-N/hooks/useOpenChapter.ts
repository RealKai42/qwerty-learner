import { usePracticePath } from '@/hooks/useBackToPractice'
import { chooseShownChapter } from '@/pages/Typing/shownChapter'
import type { DictPlace } from '@/store/dictPlaceAtom'
import { openChapterAtom } from '@/store/dictPlaceAtom'
import { sentenceDictIdAtom } from '@/store/sentenceAtom'
import { isSentenceList } from '@/utils/sentenceList'
import { useSetAtom } from 'jotai'
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

/** What the sentences get when the user comes back from the gallery. */
export type SentenceLocationState = { chapter?: number }

/** The gallery opened from the sentences leads back to them. */
export const useIsForSentences = () => usePracticePath() === '/sentences'

/**
 * Opens a chapter on the practice page, or the sentences of the dictionary. A list of sentences always opens with the
 * sentences. The sentences leave the place in the words as it is.
 */
export default function useOpenChapter() {
  const openChapter = useSetAtom(openChapterAtom)
  const navigate = useNavigate()
  const isForSentences = useIsForSentences()
  const setSentenceDict = useSetAtom(sentenceDictIdAtom)

  return useCallback(
    (dictId: string, { chapter, progress }: DictPlace, isChosen = false) => {
      if (isForSentences || isSentenceList(dictId)) {
        setSentenceDict(dictId)
        // Otherwise, the sentences go on where they stopped.
        const state: SentenceLocationState = isChosen ? { chapter } : {}
        navigate('/sentences', { state })
        return
      }
      chooseShownChapter()
      openChapter({ dictId, chapter, progress })
      navigate('/')
    },
    [isForSentences, navigate, openChapter, setSentenceDict],
  )
}
