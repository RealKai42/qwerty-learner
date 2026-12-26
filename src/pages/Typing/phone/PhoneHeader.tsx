import { TypingDispatchContext, TypingStateActionType } from '../store'
import ChapterSheet from './ChapterSheet'
import PhoneMenu from './PhoneMenu'
import WordListSheet from './WordListSheet'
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
import IconMenu from '~icons/tabler/menu-2'

type Sheet = 'chapters' | 'menu' | 'words'

type PhoneHeaderProps = {
  /** Whether there is a word to type. */
  canDictate?: boolean
  /** Before anything else changes the practice. */
  beforeChange?: () => void
}

/** Where the user is, on one line. Everything else of the site is behind the menu. */
function PhoneHeader({ canDictate = false, beforeChange }: PhoneHeaderProps) {
  const { t } = useTranslation()
  const dispatch = useContext(TypingDispatchContext)
  const [openSheet, setOpenSheet] = useState<Sheet>()
  const open = (sheet: Sheet) => {
    beforeChange?.()
    // The timer must not run behind it.
    dispatch?.({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
    setOpenSheet(sheet)
  }

  return (
    <header className="shrink-0">
      <div className="flex h-12 items-center pl-2 pr-1">
        <Place onClick={() => open('chapters')} />
        {canDictate && <DictationButton beforeChange={beforeChange} />}
        <button type="button" className={PHONE_ICON_BUTTON} aria-label={t('phone.menu')} onClick={() => open('menu')}>
          <IconMenu className="h-[22px] w-[22px]" />
        </button>
      </div>
      <ChapterSheet isOpen={openSheet === 'chapters'} onClose={() => setOpenSheet(undefined)} />
      <PhoneMenu isOpen={openSheet === 'menu'} onClose={() => setOpenSheet(undefined)} onOpenWords={() => setOpenSheet('words')} />
      <WordListSheet isOpen={openSheet === 'words'} onClose={() => setOpenSheet(undefined)} />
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
