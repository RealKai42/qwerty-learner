import DictionaryCard from './DictionaryCard'
import type { DictPractice } from './hooks/useDictPractices'
import { Button, buttonVariants } from '@/components/ui/button'
import { Disclosure } from '@/components/ui/disclosure'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { useIsPhone } from '@/hooks/useIsPhone'
import { PASTE_STATE } from '@/pages/Articles/usePaste'
import { readIndex } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import { showNotice } from '@/store/noticeAtom'
import type { Dictionary } from '@/typings'
import { readStudyDicts } from '@/utils/db/articles'
import { getCustomDictsVersion, restoreCustomDict, subscribeToCustomDicts } from '@/utils/db/custom-dicts'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import IconArticle from '~icons/tabler/article'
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
    <Disclosure className="mt-6 text-sm text-muted-foreground" title={t('gallery.deletedDicts', { total: deleted.length })}>
      <ul className="mt-2 max-w-md">
        {deleted.map(({ id, name }) => (
          <li key={id} className="flex items-center gap-3 py-1">
            <span className="min-w-0 flex-1 truncate text-secondary-foreground">{name}</span>
            <Button
              type="button"
              variant="ghost"
              aria-label={t('gallery.restoreName', { name })}
              onClick={() => void restoreCustomDict(id).catch(() => showNotice(t('ownDict.saveFailed')))}
            >
              {t('gallery.restore')}
            </Button>
          </li>
        ))}
      </ul>
    </Disclosure>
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

/** An article that the user wants to read makes a dictionary too. */
export function ArticleWordsLink({ className }: { className: string }) {
  const { t } = useTranslation()
  return (
    <Link to="/articles" state={PASTE_STATE} className={className}>
      <IconArticle className="mr-1 -ml-0.5 h-4 w-4" aria-hidden />
      {t('study.gallery')}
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
  const studyDicts = useLiveQuery(readStudyDicts, [])
  const fromArticles = dictionaries.filter(({ id }) => studyDicts?.has(id))
  const groups = [
    { name: t('gallery.imported'), dictionaries: dictionaries.filter(({ id }) => !studyDicts?.has(id)) },
    { name: t('gallery.fromArticles'), dictionaries: fromArticles },
  ].filter(({ dictionaries }) => dictionaries.length > 0)

  if (dictionaries.length === 0) {
    return (
      <div className="flex flex-col items-center px-6 py-14 text-center">
        <p className="text-lg font-medium text-foreground">{t('gallery.myEmptyTitle')}</p>
        <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
          {t(isPhone ? 'phone.ownDictsDetail' : 'gallery.myEmptyDetail')}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <ArticleWordsLink className={buttonVariants({ size: isPhone ? 'lg' : undefined })} />
          {!isPhone && <ImportLink className={buttonVariants({ variant: 'outline' })} />}
        </div>
        <DeletedDictionaries />
      </div>
    )
  }

  return (
    <>
      {groups.map(({ name, dictionaries }) => (
        <section key={name} aria-label={name} className="not-first:mt-6">
          {fromArticles.length > 0 && <h2 className="mb-2.5 text-[15px] font-semibold text-foreground">{name}</h2>}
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
        </section>
      ))}
      <DeletedDictionaries />
    </>
  )
}
