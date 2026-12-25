import DictionaryCard from './DictionaryCard'
import type { DictPractice } from './hooks/useDictPractices'
import { PRIMARY_BUTTON } from '@/components/ui/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { readIndex } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import type { Dictionary } from '@/typings'
import { getCustomDictsVersion, subscribeToCustomDicts } from '@/utils/db/custom-dicts'
import { useMemo, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import IconPlus from '~icons/tabler/plus'

/** The dictionaries that the user has made, the latest first. */
export function useMyDictionaries(): Dictionary[] {
  const version = useSyncExternalStore(subscribeToCustomDicts, getCustomDictsVersion)
  return useMemo(
    () =>
      readIndex()
        .filter((entry) => !entry.deletedAt && idDictionaryMap[entry.id])
        .map((entry) => idDictionaryMap[entry.id])
        .reverse(),
    // The index is rewritten whenever the version changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version],
  )
}

export function ImportLink({ className }: { className: string }) {
  const { t } = useTranslation()
  const state = useNextPageState()
  return (
    <Link to="/import-dict" state={state} className={className}>
      <IconPlus className="-ml-0.5 mr-1 h-4 w-4" aria-hidden />
      {t('gallery.import')}
    </Link>
  )
}

type MyDictionariesProps = {
  practices: Map<string, DictPractice>
  currentDictId: string
  onOpen: (dictId: string) => void
}

export default function MyDictionaries({ practices, currentDictId, onOpen }: MyDictionariesProps) {
  const { t } = useTranslation()
  const dictionaries = useMyDictionaries()

  if (dictionaries.length === 0) {
    return (
      <div className="flex flex-col items-center px-6 py-14 text-center">
        <p className="text-lg font-medium text-gray-800 dark:text-gray-100">{t('gallery.myEmptyTitle')}</p>
        <p className="mt-2 max-w-lg text-sm leading-6 text-gray-500 dark:text-gray-400">{t('gallery.myEmptyDetail')}</p>
        <ImportLink className={`mt-6 ${PRIMARY_BUTTON}`} />
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {dictionaries.map((dictionary) => (
        <DictionaryCard
          key={dictionary.id}
          dictionary={dictionary}
          practice={practices.get(dictionary.id)}
          isCurrent={dictionary.id === currentDictId}
          onOpen={onOpen}
        />
      ))}
    </div>
  )
}
