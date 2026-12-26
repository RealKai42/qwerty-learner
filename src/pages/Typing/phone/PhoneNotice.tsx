import { usePracticeWholeChapter } from '../hooks/useIsSkippingKnown'
import { TypingDispatchContext, TypingStateActionType } from '../store'
import { PHONE_BUTTON, PHONE_PRIMARY_BUTTON } from '@/components/phone/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { currentChapterAtom, currentDictInfoAtom } from '@/store'
import { useAtom, useAtomValue } from 'jotai'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

type NoticeProps = {
  title: string
  detail: string
  actions: { text: string; onClick: () => void }[]
}

/** In place of the word and the keys, when there is no word to type. The last action is the main one. */
function Notice({ title, detail, actions }: NoticeProps) {
  return (
    <div role="alert" className="flex min-h-0 flex-1 flex-col justify-end px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-center">
      <div className="flex flex-1 flex-col justify-center">
        <p className="text-xl font-semibold text-gray-900 dark:text-gray-100">{title}</p>
        <p className="mt-1.5 text-[15px] leading-relaxed text-gray-500 [text-wrap:balance] dark:text-gray-400">{detail}</p>
      </div>
      <div className="flex flex-col gap-2.5">
        {actions.map(({ text, onClick }, i) => (
          <button key={text} type="button" onClick={onClick} className={i === actions.length - 1 ? PHONE_PRIMARY_BUTTON : PHONE_BUTTON}>
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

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
  return (
    <Notice
      title={t('phone.needsComputer')}
      detail={t('phone.needsComputerDetail')}
      actions={[{ text: t('phone.otherDictionary'), onClick: () => navigate('/gallery', { state: nextPageState }) }]}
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
        { text: t('knownWords.practiceAnyway'), onClick: practiceWholeChapter },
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
