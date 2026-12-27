import { usePracticeWholeChapter } from '../hooks/useIsSkippingKnown'
import { TypingDispatchContext, TypingStateActionType } from '../store'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { currentChapterAtom, currentDictInfoAtom } from '@/store'
import { isKeyForControl, isKeyTaken } from '@/utils/hotkeys'
import { useAtom, useAtomValue } from 'jotai'
import { useContext, useEffect } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

const isEnterIgnored = (event: KeyboardEvent) => isKeyTaken(event) || isKeyForControl(event)

/** In place of the word, when the user knows every word of the chapter. */
export default function AllKnown({ total }: { total: number }) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const dispatch = useContext(TypingDispatchContext)!
  const { chapterCount } = useAtomValue(currentDictInfoAtom)
  const [currentChapter, setCurrentChapter] = useAtom(currentChapterAtom)
  const practiceWholeChapter = usePracticeWholeChapter()
  const navigate = useNavigate()
  const nextPageState = useNextPageState()
  const isLastChapter = currentChapter >= chapterCount - 1

  // Coming from the last chapter, the practice would go on without a word.
  useEffect(() => {
    dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
  }, [dispatch])

  const goOn = () => {
    if (isLastChapter) {
      navigate('/gallery', { state: nextPageState })
      return
    }
    setCurrentChapter(currentChapter + 1)
    dispatch({ type: TypingStateActionType.NEXT_CHAPTER })
  }
  useHotkeys('enter', goOn, { preventDefault: true, ignoreEventWhen: isEnterIgnored }, [goOn])

  const practiceAnyway = () => {
    practiceWholeChapter()
    dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: true })
  }

  return (
    <div role="status" className="flex flex-col items-center gap-2 text-center">
      <p className="text-lg font-medium text-secondary-foreground">{t('knownWords.allKnown', { total })}</p>
      <p className="text-sm text-muted-foreground">{t('knownWords.allKnownDetail')}</p>
      <div className="mt-3 flex gap-3">
        <Button type="button" variant="outline" onClick={practiceAnyway}>
          {t('knownWords.practiceAnyway')}
        </Button>
        <Button type="button" className="gap-2" onClick={goOn}>
          {t(isLastChapter ? 'result.otherDictionary' : 'result.next')}
          <Kbd isOnColor>Enter</Kbd>
        </Button>
      </div>
    </div>
  )
}
