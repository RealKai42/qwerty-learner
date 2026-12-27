import AddWord from './AddWord'
import ExportMenu from './ExportMenu'
import WordRow from './WordRow'
import PageFrame, { EmptyMessage } from '@/components/PageFrame'
import UndoToast from '@/components/UndoToast'
import { DANGER_BUTTON, GHOST_BUTTON, SECONDARY_BUTTON } from '@/components/ui/styles'
import { useBackToPractice, useNextPageState } from '@/hooks/useBackToPractice'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import { useVisibleRows } from '@/hooks/useVisibleRows'
import { idDictionaryMap } from '@/resources/dictionary'
import { currentDictIdAtom } from '@/store'
import { customDictsVersionAtom } from '@/store/customDictsAtom'
import { openChapterAtom, savedPlaceAtom } from '@/store/dictPlaceAtom'
import { showNotice } from '@/store/noticeAtom'
import { getChapterName } from '@/utils'
import type { ICustomWord } from '@/utils/db/custom-dict-db'
import { customDictDB, isCustomDictId } from '@/utils/db/custom-dict-db'
import { deleteCustomDict, deleteCustomWord, readCustomRows, restoreCustomWord, toNameKey, updateCustomDict } from '@/utils/db/custom-dicts'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAtomValue, useSetAtom } from 'jotai'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router-dom'

const ROW_HEIGHT = 44
const UNDO_DURATION = 6000

/** Where the user corrects a dictionary of their own. Every change is saved at once. */
export default function OwnDictPage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const id = params.get('id') ?? ''
  const close = useBackToPractice()
  useLeaveOnEscape(close)
  // Also follows what another tab changes.
  const data = useLiveQuery(
    () =>
      customDictDB.transaction('r', customDictDB.dicts, customDictDB.words, async () => {
        const dict = isCustomDictId(id) ? await customDictDB.dicts.get(id) : undefined
        return { dict: dict?.deletedAt ? undefined : dict, rows: dict ? await readCustomRows(id) : [] }
      }),
    [id],
  )
  // The names of the chapters come from the same copy as everywhere else.
  useAtomValue(customDictsVersionAtom)

  if (!data)
    return (
      <PageFrame title={t('ownDict.title')} onClose={close}>
        {null}
      </PageFrame>
    )
  if (!data.dict) {
    return (
      <PageFrame title={t('ownDict.title')} onClose={close}>
        <EmptyMessage title={t('ownDict.missing')} detail={t('ownDict.missingDetail')} />
      </PageFrame>
    )
  }
  return <Editor key={id} id={id} name={data.dict.name} rows={data.rows} onClose={close} />
}

function Editor({ id, name, rows, onClose }: { id: string; name: string; rows: ICustomWord[]; onClose: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const nextPageState = useNextPageState()
  const [query, setQuery] = useState('')
  const [removed, setRemoved] = useState<ICustomWord>()
  const dictionary = idDictionaryMap[id]

  const idsByName = useMemo(() => new Map(rows.map((row) => [toNameKey(row.name), row.id])), [rows])
  const shown = useMemo(() => {
    const text = query.trim().toLowerCase()
    return text ? rows.filter((row) => row.name.toLowerCase().includes(text) || row.trans.join('；').toLowerCase().includes(text)) : rows
  }, [rows, query])
  const { scrollRef, onScroll, first, last } = useVisibleRows(shown.length, ROW_HEIGHT)

  useEffect(() => {
    if (!removed) return
    const timer = window.setTimeout(() => setRemoved(undefined), UNDO_DURATION)
    return () => window.clearTimeout(timer)
  }, [removed])

  const isTaken = useCallback(
    (text: string, ownId?: string) => {
      const other = idsByName.get(toNameKey(text))
      return other !== undefined && other !== ownId
    },
    [idsByName],
  )
  const isLastWord = rows.length === 1
  const remove = useCallback(
    async (row: ICustomWord) => {
      if (isLastWord) {
        showNotice(t('ownDict.lastWord'))
        return
      }
      try {
        await deleteCustomWord(row.id)
        setRemoved(row)
      } catch {
        showNotice(t('ownDict.saveFailed'))
      }
    },
    [isLastWord, t],
  )

  return (
    <PageFrame
      title={name}
      tabTitle={t('ownDict.title')}
      meta={t('common.wordCount', { total: rows.length })}
      actions={<ExportMenu name={name} rows={rows} />}
      onClose={onClose}
    >
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <NameField id={id} name={name} />
        <input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            scrollRef.current?.scrollTo(0, 0)
          }}
          aria-label={t('ownDict.search')}
          placeholder={t('ownDict.search')}
          className="h-9 w-48 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-indigo-400 focus:outline-hidden dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
        />
      </div>
      <AddWord dictId={id} wordCount={rows.length} isTaken={isTaken} />

      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="customized-scrollbar mt-3 min-h-0 flex-1 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-700"
      >
        {shown.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-gray-500 dark:text-gray-400">{t('ownDict.noResults')}</p>
        ) : (
          <ol aria-label={t('ownDict.words')} className="relative" style={{ height: shown.length * ROW_HEIGHT }}>
            {shown.slice(first, last).map((row, offset) => (
              <WordRow
                key={row.id}
                row={row}
                top={(first + offset) * ROW_HEIGHT}
                height={ROW_HEIGHT}
                chapterName={dictionary ? getChapterName(dictionary, row.chapter) : ''}
                isTaken={isTaken}
                onRemove={remove}
              />
            ))}
          </ol>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 pt-3 pb-2">
        <button type="button" className={GHOST_BUTTON} onClick={() => navigate('/gallery', { state: { ...nextPageState, shelfOf: id } })}>
          {t('ownDict.toGallery')}
        </button>
        <span className="text-[13px] text-gray-500 dark:text-gray-400">{t('ownDict.savedAtOnce')}</span>
        <DeleteDict id={id} name={name} />
      </div>
      <div role="status" className="pointer-events-none absolute inset-x-0 bottom-16 flex justify-center">
        {removed && (
          <UndoToast
            text={t('ownDict.removed', { word: removed.name })}
            onUndo={() => {
              void restoreCustomWord(removed.id).catch(() => showNotice(t('ownDict.saveFailed')))
              setRemoved(undefined)
            }}
          />
        )}
      </div>
    </PageFrame>
  )
}

function NameField({ id, name }: { id: string; name: string }) {
  const { t } = useTranslation()
  const [text, setText] = useState(name)
  useEffect(() => setText(name), [name])
  const save = () => {
    const next = text.trim()
    if (!next) setText(name)
    else if (next !== name) void updateCustomDict(id, { name: next }).catch(() => showNotice(t('ownDict.saveFailed')))
  }
  return (
    <label className="flex min-w-0 flex-1 items-center gap-2.5 text-sm text-gray-600 dark:text-gray-300">
      <span className="shrink-0">{t('importDict.check.name')}</span>
      <input
        value={text}
        maxLength={40}
        onChange={(event) => setText(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => event.key === 'Enter' && !event.nativeEvent.isComposing && event.currentTarget.blur()}
        className="h-9 w-full max-w-xs rounded-md border border-gray-200 bg-white px-3 text-sm text-ellipsis text-gray-900 focus:ring-2 focus:ring-indigo-400 focus:outline-hidden dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
      />
    </label>
  )
}

/** Asks once. The dictionary can be put back in the gallery. */
function DeleteDict({ id, name }: { id: string; name: string }) {
  const { t } = useTranslation()
  const [isAsking, setIsAsking] = useState(false)
  const navigate = useNavigate()
  const nextPageState = useNextPageState()
  const currentDictId = useAtomValue(currentDictIdAtom)
  const getSavedPlace = useAtomValue(savedPlaceAtom)
  const openChapter = useSetAtom(openChapterAtom)

  const remove = async () => {
    try {
      await deleteCustomDict(id)
      // The practice needs a dictionary to go on with.
      if (currentDictId === id) openChapter({ dictId: 'cet4', ...(getSavedPlace('cet4') ?? { chapter: 0, progress: null }) })
      navigate('/gallery', { state: { ...nextPageState, shelfOf: id }, replace: true })
    } catch {
      showNotice(t('ownDict.saveFailed'))
    }
  }

  if (!isAsking) {
    return (
      <button type="button" className={`ml-auto ${GHOST_BUTTON}`} onClick={() => setIsAsking(true)}>
        {t('ownDict.delete')}
      </button>
    )
  }
  return (
    <div role="group" aria-label={t('ownDict.delete')} className="ml-auto flex flex-wrap items-center gap-2">
      <span className="text-sm text-gray-600 dark:text-gray-300">{t('ownDict.deleteQuestion', { name })}</span>
      <button type="button" className={SECONDARY_BUTTON} onClick={() => setIsAsking(false)}>
        {t('ownDict.keep')}
      </button>
      <button type="button" autoFocus className={DANGER_BUTTON} onClick={remove}>
        {t('ownDict.deleteConfirm')}
      </button>
    </div>
  )
}
