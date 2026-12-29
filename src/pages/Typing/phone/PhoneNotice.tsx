import { usePracticeWholeChapter } from '../hooks/useIsSkippingKnown'
import { TypingDispatchContext, TypingStateActionType } from '../store'
import Notice from '@/components/phone/PhoneNotice'
import { useComputerPage } from '@/components/phone/useComputerPage'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { currentChapterAtom, currentDictInfoAtom } from '@/store'
import { useAtom, useAtomValue } from 'jotai'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation()
  return (
    <Notice
      title={t('practice.loadFailed')}
      detail={t('practice.loadFailedDetail')}
      actions={[{ text: t('common.retry'), onClick: onRetry }]}
    />
  )
}

/** The keys of this page have no characters for these languages. */
export function NeedsComputer() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const nextPageState = useNextPageState()
  const openComputerPage = useComputerPage()
  return (
    <Notice
      title={t('phone.needsComputer')}
      detail={t('phone.needsComputerDetail')}
      actions={[
        ...(openComputerPage ? [{ text: t('phone.computerPage'), onClick: openComputerPage }] : []),
        { text: t('phone.otherDictionary'), onClick: () => navigate('/gallery', { state: nextPageState }) },
      ]}
    />
  )
}

export function AllKnownOnPhone({ total }: { total: number }) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const dispatch = useContext(TypingDispatchContext)!
  const { chapterCount } = useAtomValue(currentDictInfoAtom)
  const [currentChapter, setCurrentChapter] = useAtom(currentChapterAtom)
  const practiceWholeChapter = usePracticeWholeChapter()
  const navigate = useNavigate()
  const nextPageState = useNextPageState()
  const isLastChapter = currentChapter >= chapterCount - 1

  return (
    <Notice
      title={t('knownWords.allKnown', { total })}
      detail={t('knownWords.allKnownDetail')}
      actions={[
        { text: t('knownWords.practiceAnyway'), onClick: () => practiceWholeChapter() },
        {
          text: t(isLastChapter ? 'result.otherDictionary' : 'result.next'),
          onClick: () => {
            if (isLastChapter) {
              navigate('/gallery', { state: nextPageState })
              return
            }
            setCurrentChapter(currentChapter + 1)
            dispatch({ type: TypingStateActionType.NEXT_CHAPTER })
          },
        },
      ]}
    />
  )
}
