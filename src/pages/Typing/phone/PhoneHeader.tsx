import { TypingDispatchContext, TypingStateActionType } from '../store'
import ChapterSheet from './ChapterSheet'
import PhoneMenu from './PhoneMenu'
import WordListSheet from './WordListSheet'
import type { PracticePlace } from '@/components/phone/PracticeHeader'
import PracticeHeader from '@/components/phone/PracticeHeader'
import { PHONE_ICON_BUTTON } from '@/components/phone/styles'
import { getDictionaryName } from '@/i18n/dictionary'
import { activeDictationConfigAtom, currentChapterAtom, currentDictInfoAtom, isReviewModeAtom, missedPracticeAtom } from '@/store'
import { DAILY_REVIEW_ID } from '@/store/wordBookAtom'
import { getChapterName, getShortChapterName } from '@/utils'
import { useAtom, useAtomValue } from 'jotai'
import { memo, useContext, useState } from 'react'
import { useTranslation } from 'react-i18next'

type Sheet = 'chapters' | 'menu' | 'words'

type PhoneHeaderProps = {
  /** Whether there is a word to type. */
  canDictate?: boolean
  /** Before anything else changes the practice. */
  beforeChange?: () => void
}

/** The top of the page for words, and the panels that open from it. */
function PhoneHeader({ canDictate = false, beforeChange }: PhoneHeaderProps) {
  const place = usePlace()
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
      <PracticeHeader
        tab="words"
        place={place}
        onPlace={() => open('chapters')}
        action={canDictate && <DictationButton beforeChange={beforeChange} />}
        hasKeys={canDictate}
        onMenu={() => open('menu')}
      />
      <ChapterSheet isOpen={openSheet === 'chapters'} onClose={() => setOpenSheet(undefined)} />
      <PhoneMenu isOpen={openSheet === 'menu'} onClose={() => setOpenSheet(undefined)} onOpenWords={() => setOpenSheet('words')} />
      <WordListSheet isOpen={openSheet === 'words'} onClose={() => setOpenSheet(undefined)} />
    </header>
  )
}

export default memo(PhoneHeader)

function usePlace(): PracticePlace {
  const { t } = useTranslation()
  const dictionary = useAtomValue(currentDictInfoAtom)
  const chapter = useAtomValue(currentChapterAtom)
  const isReviewMode = useAtomValue(isReviewModeAtom)
  const isMissedPractice = useAtomValue(missedPracticeAtom) !== null
  const name = getDictionaryName(dictionary)
  if (isMissedPractice) return { name, detail: t('missedPractice.title'), shortDetail: t('phone.short.again') }
  if (isReviewMode) return { name, detail: t('header.reviewMode'), shortDetail: t('phone.short.review') }
  if (dictionary.id === DAILY_REVIEW_ID) return { name }
  return { name, detail: getChapterName(dictionary, chapter), shortDetail: getShortChapterName(dictionary, chapter) }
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
      className={`${PHONE_ICON_BUTTON} min-w-[2.75rem] px-2 text-[15px] ${
        isOpen ? '!font-semibold !text-indigo-600 dark:!text-indigo-300' : ''
      }`}
    >
      {t('header.dictation')}
    </button>
  )
}
