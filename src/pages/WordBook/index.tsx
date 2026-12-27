import EntryList, { useEntryLanguage } from './EntryList'
import ExportButton from './ExportButton'
import { useLoadCurrentEntries } from './currentEntries'
import BackToDictionaryButton from '@/components/BackToDictionaryButton'
import LanguageTabs from '@/components/LanguageTabs'
import PageFrame, { EmptyMessage } from '@/components/PageFrame'
import PracticeListButtons from '@/components/PracticeListButtons'
import { useBackToPractice } from '@/hooks/useBackToPractice'
import { useIsOpenRef } from '@/hooks/useIsOpenRef'
import { useIsPhone } from '@/hooks/useIsPhone'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import { useListPractice } from '@/hooks/useListPractice'
import { hotkeyConfigAtom } from '@/store'
import { WORD_BOOK_ID } from '@/store/wordBookAtom'
import { removeFromWordBook, restoreToWordBook, useWordBook } from '@/utils/db/word-book'
import { formatHotkey } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function WordBookPage() {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const allEntries = useWordBook()
  const hotkey = useAtomValue(hotkeyConfigAtom).toggleWordBook
  const { start, previous, goBack } = useListPractice()

  // Pronunciation and typing rules belong to a language, so each language is a list of its own.
  const { entries, languages, language, setSelectedLanguage } = useEntryLanguage(allEntries)

  const loadCurrentEntries = useLoadCurrentEntries()
  const [isPreparing, setIsPreparing] = useState(false)
  const isOpenRef = useIsOpenRef()
  const startPractice = async () => {
    setIsPreparing(true)
    const words = await loadCurrentEntries(entries)
    if (isOpenRef.current) start(WORD_BOOK_ID, words)
  }

  const close = useBackToPractice()
  useLeaveOnEscape(close)

  return (
    <PageFrame
      title={t('wordBook.title')}
      meta={entries.length > 0 ? t('wordBook.count', { count: entries.length }) : undefined}
      actions={previous && <BackToDictionaryButton name={previous.name} onClick={goBack} />}
      sideAction={entries.length > 0 && <ExportButton entries={entries} />}
      mainAction={entries.length > 0 && <PracticeListButtons listId={WORD_BOOK_ID} isPreparing={isPreparing} onStart={startPractice} />}
      onClose={close}
    >
      <LanguageTabs languages={languages} value={language} onChange={setSelectedLanguage} />

      {allEntries === null && <EmptyMessage title={t('wordBook.unavailable')} detail={t('wordBook.unavailableDetail')} />}
      {allEntries?.length === 0 && (
        <EmptyMessage
          title={t('wordBook.empty')}
          detail={
            isPhone
              ? t('wordBook.emptyDetailOnPhone')
              : hotkey
                ? t('wordBook.emptyDetailWithHotkey', { key: formatHotkey(hotkey) })
                : t('wordBook.emptyDetail')
          }
          onPractice={close}
          art="words"
        />
      )}

      <EntryList
        name="word-book"
        entries={entries}
        language={language}
        removeText={t('wordBook.remove')}
        getRemovedText={(word) => t('wordBook.removed', { word })}
        onRemove={removeFromWordBook}
        onRestore={restoreToWordBook}
      />
    </PageFrame>
  )
}
