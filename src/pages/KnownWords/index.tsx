import LanguageTabs from '@/components/LanguageTabs'
import PageFrame, { EmptyMessage } from '@/components/PageFrame'
import { useBackToPractice } from '@/hooks/useBackToPractice'
import { useIsPhone } from '@/hooks/useIsPhone'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import EntryList, { useEntryLanguage } from '@/pages/WordBook/EntryList'
import { hotkeyConfigAtom } from '@/store'
import { removeKnownWord, restoreKnownWord, useKnownWords } from '@/utils/db/known-words'
import { formatHotkey } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'

/** The words that the chapters skip. */
export default function KnownWordsPage() {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const allEntries = useKnownWords()
  const hotkey = useAtomValue(hotkeyConfigAtom).toggleKnown
  const { entries, languages, language, setSelectedLanguage } = useEntryLanguage(allEntries)

  const close = useBackToPractice()
  useLeaveOnEscape(close)

  return (
    <PageFrame
      title={t('knownWords.title')}
      meta={entries.length > 0 ? t('knownWords.count', { count: entries.length }) : undefined}
      onClose={close}
    >
      <LanguageTabs languages={languages} value={language} onChange={setSelectedLanguage} />
      {allEntries === null && <EmptyMessage title={t('knownWords.unavailable')} detail={t('wordBook.unavailableDetail')} />}
      {allEntries?.length === 0 && (
        <EmptyMessage
          title={t('knownWords.empty')}
          detail={
            isPhone
              ? t('knownWords.emptyDetailOnPhone')
              : hotkey
                ? t('knownWords.emptyDetailWithHotkey', { key: formatHotkey(hotkey) })
                : t('knownWords.emptyDetail')
          }
          onPractice={close}
          art="known"
        />
      )}
      <EntryList
        name="known-words"
        entries={entries}
        language={language}
        removeText={t('knownWords.remove')}
        getRemovedText={(word) => t('knownWords.removed', { word })}
        onRemove={(entry) => removeKnownWord(entry, entry.language)}
        onRestore={restoreKnownWord}
      />
    </PageFrame>
  )
}
