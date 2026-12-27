import DictionaryCard from './DictionaryCard'
import type { DictPractice } from './hooks/useDictPractices'
import { GHOST_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { useIsPhone } from '@/hooks/useIsPhone'
import { readIndex } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import { showNotice } from '@/store/noticeAtom'
import type { Dictionary } from '@/typings'
import { getCustomDictsVersion, restoreCustomDict, subscribeToCustomDicts } from '@/utils/db/custom-dicts'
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

/** The ones that the user has deleted, the latest first. */
function useDeletedDictionaries() {
  const version = useSyncExternalStore(subscribeToCustomDicts, getCustomDictsVersion)
  return useMemo(
    () =>
      readIndex()
        .filter((entry) => entry.deletedAt)
        .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0)),
    // The index is rewritten whenever the version changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version],
  )
}

function DeletedDictionaries() {
  const { t } = useTranslation()
  const deleted = useDeletedDictionaries()
  if (deleted.length === 0) return null
  return (
    <details className="pt-6 text-sm">
      <summary className="w-max cursor-pointer rounded-sm text-gray-500 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-gray-400">
        {t('gallery.deletedDicts', { total: deleted.length })}
      </summary>
      <ul className="mt-2 max-w-md">
        {deleted.map(({ id, name }) => (
          <li key={id} className="flex items-center gap-3 py-1">
            <span className="min-w-0 flex-1 truncate text-gray-700 dark:text-gray-200">{name}</span>
            <button
              type="button"
              className={GHOST_BUTTON}
              aria-label={t('gallery.restoreName', { name })}
              onClick={() => void restoreCustomDict(id).catch(() => showNotice(t('ownDict.saveFailed')))}
            >
              {t('gallery.restore')}
            </button>
          </li>
        ))}
      </ul>
    </details>
  )
}

export function ImportLink({ className }: { className: string }) {
  const { t } = useTranslation()
  const state = useNextPageState()
  return (
    <Link to="/import-dict" state={state} className={className}>
      <IconPlus className="mr-1 -ml-0.5 h-4 w-4" aria-hidden />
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
  const isPhone = useIsPhone()
  const dictionaries = useMyDictionaries()

  if (dictionaries.length === 0) {
    return (
      <div className="flex flex-col items-center px-6 py-14 text-center">
        <p className="text-lg font-medium text-gray-800 dark:text-gray-100">{t('gallery.myEmptyTitle')}</p>
        <p className="mt-2 max-w-lg text-sm leading-6 text-gray-500 dark:text-gray-400">
          {t(isPhone ? 'phone.ownDictsDetail' : 'gallery.myEmptyDetail')}
        </p>
        {!isPhone && <ImportLink className={`mt-6 ${PRIMARY_BUTTON}`} />}
        <DeletedDictionaries />
      </div>
    )
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 phone:grid-cols-1 phone:gap-2">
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
      <DeletedDictionaries />
    </>
  )
}
