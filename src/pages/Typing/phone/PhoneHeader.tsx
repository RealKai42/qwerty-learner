import { CurrentWordContext, TypingDispatchContext, TypingStateActionType } from '../store'
import ChapterSheet from './ChapterSheet'
import PhoneMenu from './PhoneMenu'
import { PHONE_ICON_BUTTON } from '@/components/phone/styles'
import { FOCUS_RING } from '@/components/ui/styles'
import { getDictionaryNameParts } from '@/i18n/dictionary'
import { activeDictationConfigAtom, currentChapterAtom, currentDictInfoAtom, isReviewModeAtom, missedPracticeAtom } from '@/store'
import { DAILY_REVIEW_ID } from '@/store/wordBookAtom'
import { getChapterName } from '@/utils'
import { useAtom, useAtomValue } from 'jotai'
import { memo, useContext, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconChevronDown from '~icons/tabler/chevron-down'
import IconChevronLeft from '~icons/tabler/chevron-left'
import IconChevronRight from '~icons/tabler/chevron-right'
import IconMenu from '~icons/tabler/menu-2'

type PhoneHeaderProps = {
  /** Without it, there is no word to leave. */
  onStep?: (direction: 'prev' | 'next') => void
  /** Before anything else changes the practice. */
  beforeChange?: () => void
}

/** Where the user is, on one line. Everything else of the site is behind the menu. */
function PhoneHeader({ onStep, beforeChange }: PhoneHeaderProps) {
  const { t } = useTranslation()
  const dispatch = useContext(TypingDispatchContext)
  const [openSheet, setOpenSheet] = useState<'chapters' | 'menu'>()
  const open = (sheet: 'chapters' | 'menu') => {
    beforeChange?.()
    // The timer must not run behind it.
    dispatch?.({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
    setOpenSheet(sheet)
  }

  return (
    <header className="shrink-0">
      <div className="flex h-12 items-center pl-2 pr-1">
        <Place onClick={() => open('chapters')} />
        {onStep && <Steps onStep={onStep} />}
        {onStep && <DictationButton beforeChange={beforeChange} />}
        <button type="button" className={PHONE_ICON_BUTTON} aria-label={t('phone.menu')} onClick={() => open('menu')}>
          <IconMenu className="h-[22px] w-[22px]" />
        </button>
      </div>
      <ProgressLine />
      <ChapterSheet isOpen={openSheet === 'chapters'} onClose={() => setOpenSheet(undefined)} />
      <PhoneMenu isOpen={openSheet === 'menu'} onClose={() => setOpenSheet(undefined)} />
    </header>
  )
}

export default memo(PhoneHeader)

function Place({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation()
  const dictionary = useAtomValue(currentDictInfoAtom)
  const chapter = useAtomValue(currentChapterAtom)
  const isReviewMode = useAtomValue(isReviewModeAtom)
  const isMissedPractice = useAtomValue(missedPracticeAtom) !== null
  const { set, volume } = getDictionaryNameParts(dictionary)
  const detail = isMissedPractice
    ? t('missedPractice.title')
    : isReviewMode
    ? t('header.reviewMode')
    : dictionary.id === DAILY_REVIEW_ID
    ? ''
    : getChapterName(dictionary, chapter)

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-11 min-w-0 flex-1 flex-col items-start justify-center rounded-lg px-2 text-left active:bg-gray-100 dark:active:bg-gray-800 ${FOCUS_RING}`}
    >
      <span className="flex max-w-full text-[15px] font-semibold leading-tight text-gray-900 dark:text-gray-100">
        <span className="min-w-0 truncate">{set}</span>
        {volume && <span className="shrink-0 whitespace-pre">{volume}</span>}
      </span>
      {detail && (
        <span className="flex max-w-full items-center gap-0.5 text-xs leading-tight text-gray-500 dark:text-gray-400">
          <span className="truncate">{detail}</span>
          <IconChevronDown className="h-3 w-3 shrink-0" />
        </span>
      )}
    </button>
  )
}

function Steps({ onStep }: { onStep: (direction: 'prev' | 'next') => void }) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { words, index } = useContext(CurrentWordContext)!
  const button = `${PHONE_ICON_BUTTON} !min-w-[2.25rem]`
  return (
    <div className="flex shrink-0 items-center text-[15px] tabular-nums text-gray-500 dark:text-gray-400">
      <button type="button" className={button} disabled={index === 0} aria-label={t('phone.prevWord')} onClick={() => onStep('prev')}>
        <IconChevronLeft className="h-5 w-5" />
      </button>
      <span aria-label={t('phone.place', { number: index + 1, total: words.length })}>
        {index + 1}/{words.length}
      </span>
      <button type="button" className={button} aria-label={t('phone.nextWord')} onClick={() => onStep('next')}>
        <IconChevronRight className="h-5 w-5" />
      </button>
    </div>
  )
}

function DictationButton({ beforeChange }: Pick<PhoneHeaderProps, 'beforeChange'>) {
  const { t } = useTranslation()
  const [{ isOpen }, setIsOpen] = useAtom(activeDictationConfigAtom)
  return (
    <button
      type="button"
      aria-pressed={isOpen}
      onClick={() => {
        beforeChange?.()
        setIsOpen(!isOpen)
      }}
      className={`${PHONE_ICON_BUTTON} px-2 text-[15px] ${isOpen ? '!font-semibold !text-indigo-600 dark:!text-indigo-300' : ''}`}
    >
      {t('header.dictation')}
    </button>
  )
}

function ProgressLine() {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { words, index, isFinished } = useContext(CurrentWordContext)!
  const share = isFinished ? 1 : words.length > 0 ? index / words.length : 0
  return (
    <div className="h-0.5 bg-gray-200 dark:bg-gray-700">
      <div
        className="h-full origin-left bg-indigo-600 transition-transform duration-200 dark:bg-indigo-400"
        style={{ transform: `scaleX(${share})` }}
      />
    </div>
  )
}
