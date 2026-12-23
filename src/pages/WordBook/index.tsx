import EntryList, { useEntryLanguage } from './EntryList'
import ExportButton from './ExportButton'
import BackToDictionaryButton from '@/components/BackToDictionaryButton'
import LanguageTabs from '@/components/LanguageTabs'
import PageFrame, { EmptyMessage } from '@/components/PageFrame'
import { PRIMARY_BUTTON } from '@/components/ui/styles'
import { useListPractice } from '@/hooks/useListPractice'
import { hotkeyConfigAtom } from '@/store'
import { WORD_BOOK_ID } from '@/store/wordBookAtom'
import { removeFromWordBook, restoreToWordBook, useWordBook } from '@/utils/db/word-book'
import { formatHotkey } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

export default function WordBookPage() {
  const { t } = useTranslation()
  const allEntries = useWordBook()
  const navigate = useNavigate()
  const hotkey = useAtomValue(hotkeyConfigAtom).toggleWordBook
  const { start, previous, goBack } = useListPractice()

  // Pronunciation and typing rules belong to a language, so each language is a list of its own.
  const { entries, languages, language, setSelectedLanguage } = useEntryLanguage(allEntries)

  const close = () => navigate('/')
  useHotkeys('esc', (e) => {
    // The export menu closes itself on the same key.
    if (!e.defaultPrevented) close()
  })

  return (
    <PageFrame
      title={t('wordBook.title')}
      meta={entries.length > 0 ? t('wordBook.count', { count: entries.length }) : undefined}
      actions={
        <>
          {previous && <BackToDictionaryButton name={previous.name} onClick={goBack} />}
          {entries.length > 0 && (
            <>
              <ExportButton entries={entries} />
              <button type="button" className={PRIMARY_BUTTON} onClick={() => start(WORD_BOOK_ID, entries)}>
                {t('wordBook.practice')}
              </button>
            </>
          )}
        </>
      }
      onClose={close}
    >
      <LanguageTabs languages={languages} value={language} onChange={setSelectedLanguage} />

      {allEntries === null && <EmptyMessage title={t('wordBook.unavailable')} detail={t('wordBook.unavailableDetail')} />}
      {allEntries?.length === 0 && (
        <EmptyMessage
          title={t('wordBook.empty')}
          detail={hotkey ? t('wordBook.emptyDetailWithHotkey', { key: formatHotkey(hotkey) }) : t('wordBook.emptyDetail')}
        />
      )}

      <EntryList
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
