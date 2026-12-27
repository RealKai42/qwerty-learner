import type { CheckRow } from './checkRows'
import { toCheckRows } from './checkRows'
import type { Filling } from './fillMeanings'
import { applyFillings, findFilling, planChapters } from './fillMeanings'
import { MAX_WORDS } from './limits'
import type { ParsedList } from './parseWordList'
import { findIssue, normalizeName } from './parseWordList'
import { GHOST_BUTTON, ICON_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import { useVisibleRows } from '@/hooks/useVisibleRows'
import type { NewWord } from '@/utils/db/custom-dicts'
import { createCustomDict, toNameKey } from '@/utils/db/custom-dicts'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconRestore from '~icons/tabler/arrow-back-up'
import IconX from '~icons/tabler/x'

type CheckStepProps = {
  list: ParsedList
  suggestedName: string
  onBack: () => void
  onSaved: (dictId: string) => void
}

type FilterKind = 'all' | 'issues' | 'noMeaning'
/** The rows that a filter shows are chosen once, so that a row does not vanish while the user corrects it. */
type Filter = { kind: FilterKind; keys?: Set<number> }
type Note = CheckRow['issue'] | 'duplicate'

const ROW_HEIGHT = 44
/** These cannot be typed in the practice. */
const isBlocking = (note: Note) => note === 'noWord' || note === 'chinese' || note === 'duplicate'

export default function CheckStep({ list, suggestedName, onBack, onSaved }: CheckStepProps) {
  const { t } = useTranslation()
  const [rows, setRows] = useState(() => toCheckRows(list.rows))
  const [name, setName] = useState(suggestedName || t('importDict.check.defaultName'))
  const hasGroups = list.titles.length > 0
  const [isByGroups, setIsByGroups] = useState(hasGroups)
  const [filter, setFilter] = useState<Filter>({ kind: 'all' })
  const [isFilling, setIsFilling] = useState(true)
  const [isEdited, setIsEdited] = useState(false)
  const [isBackArmed, setIsBackArmed] = useState(false)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'failed'>('idle')

  // The browser would open the file in a new tab.
  useEffect(() => {
    const onDrag = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'none'
    }
    window.addEventListener('dragover', onDrag)
    window.addEventListener('drop', onDrag)
    return () => {
      window.removeEventListener('dragover', onDrag)
      window.removeEventListener('drop', onDrag)
    }
  }, [])

  // The meanings that the user did not give come from the site, a batch at a time.
  useEffect(() => {
    let isCancelled = false
    const run = async () => {
      let batch: Filling[] = []
      const flush = () => {
        if (batch.length === 0 || isCancelled) return
        const fillings = batch
        batch = []
        setRows((old) => applyFillings(old, fillings))
      }
      for (const row of toCheckRows(list.rows)) {
        if (isCancelled) return
        const filling = await findFilling(row)
        if (filling) batch.push(filling)
        if (batch.length >= 200) flush()
      }
      flush()
      if (!isCancelled) setIsFilling(false)
    }
    void run()
    return () => {
      isCancelled = true
    }
  }, [list])

  // A word that comes a second time after the user has changed a row.
  const notes = useMemo(() => {
    const seen = new Set<string>()
    const result = new Map<number, Note>()
    rows.forEach((row) => {
      if (row.isRemoved) return
      const key = toNameKey(row.name)
      if (row.issue) result.set(row.key, row.issue)
      else if (seen.has(key)) result.set(row.key, 'duplicate')
      seen.add(key)
    })
    return result
  }, [rows])

  const counts = useMemo(() => {
    let words = 0
    let issues = 0
    let noMeaning = 0
    let filled = 0
    rows.forEach((row) => {
      if (row.isRemoved) return
      const note = notes.get(row.key)
      if (note) issues += 1
      if (isBlocking(note)) return
      words += 1
      if (!row.trans.trim()) noMeaning += 1
      if (row.filled) filled += 1
    })
    return { words, issues, noMeaning, filled }
  }, [rows, notes])

  const shownRows = useMemo(() => (filter.keys ? rows.filter((row) => filter.keys?.has(row.key)) : rows), [rows, filter])

  const chooseFilter = (kind: FilterKind) => {
    if (kind === 'all') {
      setFilter({ kind })
      return
    }
    const chosen = rows.filter((row) => {
      if (row.isRemoved) return false
      const note = notes.get(row.key)
      return kind === 'issues' ? !!note : !isBlocking(note) && !row.trans.trim()
    })
    setFilter({ kind, keys: new Set(chosen.map((row) => row.key)) })
    scrollRef.current?.scrollTo(0, 0)
  }

  const changeRow = useCallback((key: number, change: Partial<Pick<CheckRow, 'name' | 'trans' | 'isRemoved'>>) => {
    setIsEdited(true)
    setIsBackArmed(false)
    setRows((old) =>
      old.map((row) => {
        if (row.key !== key) return row
        const next = { ...row, ...change }
        if (change.name !== undefined) {
          next.issue = findIssue(change.name)
          // What the site gave belongs to the word as it was.
          if (row.filled) {
            next.trans = ''
            next.filled = undefined
          }
          if (toNameKey(change.name) !== toNameKey(row.name)) {
            next.usphone = ''
            next.ukphone = ''
          }
        }
        if (change.trans !== undefined) {
          next.filled = undefined
          next.issue = findIssue(next.name)
        }
        return next
      }),
    )
  }, [])

  // Once the user has finished a word, the site is asked about it again.
  const rowsRef = useRef(rows)
  rowsRef.current = rows
  const fillRow = useCallback(async (key: number) => {
    const row = rowsRef.current.find((other) => other.key === key)
    const filling = row && (await findFilling(row))
    if (filling) setRows((old) => applyFillings(old, [filling]))
  }, [])

  const { scrollRef, onScroll, first, last } = useVisibleRows(shownRows.length, ROW_HEIGHT)

  const isTooMany = counts.words > MAX_WORDS
  const canSave = counts.words > 0 && !isTooMany && name.trim().length > 0 && saveState !== 'saving'

  const save = async () => {
    if (!canSave) return
    setSaveState('saving')
    try {
      const kept = rows.filter((row) => !row.isRemoved && !isBlocking(notes.get(row.key)))
      const plan = isByGroups ? planChapters(kept.map((row) => row.title)) : undefined
      const words: NewWord[] = kept.map((row, index) => ({
        name: normalizeName(row.name),
        trans: row.trans.trim() ? [row.trans.trim()] : [],
        usphone: row.usphone,
        ukphone: row.ukphone,
        ...(plan?.chapters ? { chapter: plan.chapters[index] } : {}),
      }))
      const id = await createCustomDict(
        { name: name.trim(), description: '', language: 'en', languageCategory: 'en', chapterNames: plan?.chapterNames },
        words,
      )
      onSaved(id)
    } catch (error) {
      console.error(error)
      setSaveState('failed')
    }
  }

  const filters: { kind: FilterKind; count: number }[] = [
    { kind: 'all', count: rows.length },
    { kind: 'issues', count: counts.issues },
    { kind: 'noMeaning', count: counts.noMeaning },
  ]

  return (
    <div className="mt-3 flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex min-w-0 flex-1 items-center gap-2.5 text-sm text-gray-600 dark:text-gray-300">
          <span className="shrink-0">{t('importDict.check.name')}</span>
          <input
            value={name}
            maxLength={40}
            onChange={(event) => setName(event.target.value)}
            className="h-9 w-full max-w-xs rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900 focus:ring-2 focus:ring-indigo-400 focus:outline-hidden dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
          />
        </label>
        {hasGroups && (
          <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
            <input
              type="checkbox"
              checked={isByGroups}
              onChange={(event) => setIsByGroups(event.target.checked)}
              className="h-4 w-4 rounded-sm border-gray-300 text-indigo-600 focus:ring-indigo-400"
            />
            {t('importDict.check.byGroups', { count: list.titles.length })}
          </label>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-1.5 text-sm" role="group" aria-label={t('importDict.check.filters')}>
        {filters
          .filter(({ kind, count }) => kind === 'all' || count > 0 || filter.kind === kind)
          .map(({ kind, count }) => (
            <button
              key={kind}
              type="button"
              aria-pressed={filter.kind === kind}
              onClick={() => chooseFilter(kind)}
              className={`rounded-md px-2.5 py-1 whitespace-nowrap tabular-nums transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                filter.kind === kind
                  ? 'bg-indigo-50 font-medium text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200'
                  : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
              }`}
            >
              {t(`importDict.check.filter.${kind}`, { count })}
            </button>
          ))}
        <span role="status" className="ml-auto text-[13px] text-gray-500 dark:text-gray-400">
          {[
            isFilling ? t('importDict.check.filling') : counts.filled > 0 ? t('importDict.check.filled', { count: counts.filled }) : '',
            list.merged > 0 ? t('importDict.check.merged', { count: list.merged }) : '',
          ]
            .filter(Boolean)
            .join(t('importDict.check.separator'))}
        </span>
      </div>

      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="customized-scrollbar mt-2 min-h-0 flex-1 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-700"
      >
        {shownRows.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-gray-500 dark:text-gray-400">{t('importDict.check.empty')}</p>
        ) : (
          <ol aria-label={t('importDict.check.rows')} className="relative" style={{ height: shownRows.length * ROW_HEIGHT }}>
            {shownRows.slice(first, last).map((row, offset) => (
              <Row
                key={row.key}
                row={row}
                position={first + offset}
                note={row.isRemoved ? undefined : notes.get(row.key)}
                onChange={changeRow}
                onNameDone={fillRow}
              />
            ))}
          </ol>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-3 pb-2">
        <button
          type="button"
          className={GHOST_BUTTON}
          onClick={() => {
            if (isEdited && !isBackArmed) setIsBackArmed(true)
            else onBack()
          }}
        >
          {isBackArmed ? t('importDict.check.backConfirm') : t('importDict.check.back')}
        </button>
        <span role="alert" className="ml-auto text-sm text-red-600 dark:text-red-400">
          {isTooMany
            ? t('importDict.check.tooMany', { max: MAX_WORDS.toLocaleString(), count: counts.words })
            : saveState === 'failed'
              ? t('importDict.check.saveFailed')
              : ''}
        </span>
        <button type="button" className={PRIMARY_BUTTON} disabled={!canSave} onClick={save}>
          {saveState === 'saving' ? t('importDict.check.saving') : t('importDict.check.save', { count: counts.words })}
        </button>
      </div>
    </div>
  )
}

type RowProps = {
  row: CheckRow
  position: number
  note: Note
  onChange: (key: number, change: Partial<Pick<CheckRow, 'name' | 'trans' | 'isRemoved'>>) => void
  onNameDone: (key: number) => void
}

const CELL =
  'h-8 min-w-0 rounded-md border border-transparent bg-transparent px-2 py-0 text-sm text-gray-900 hover:border-gray-200 focus:border-indigo-400 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-indigo-400 disabled:text-gray-400 disabled:line-through disabled:hover:border-transparent dark:text-gray-100 dark:hover:border-gray-700 dark:focus:bg-gray-900 dark:disabled:text-gray-500'

const DOUBTFUL = 'border-amber-400! dark:border-amber-500/70!'

const Row = memo(function Row({ row, position, note, onChange, onNameDone }: RowProps) {
  const { t } = useTranslation()
  const { key, name, trans, filled, isRemoved } = row
  const isAboutMeaning = note === 'ditto'
  const shownName = name || t('importDict.check.row', { number: key + 1 })
  const remark = note
    ? t(`importDict.check.note.${note}`)
    : isRemoved
      ? ''
      : typeof filled === 'string'
        ? t('importDict.check.note.fromForm', { word: filled })
        : filled
          ? t('importDict.check.note.filled')
          : !trans.trim()
            ? t('importDict.check.note.noMeaning')
            : ''

  return (
    <li
      className="absolute inset-x-0 flex items-center gap-1.5 border-b border-gray-100 pr-1.5 pl-1 dark:border-gray-800"
      style={{ top: position * ROW_HEIGHT, height: ROW_HEIGHT }}
    >
      <span className="w-12 shrink-0 pr-1 text-right text-xs text-gray-400 tabular-nums dark:text-gray-500">{key + 1}</span>
      <input
        value={name}
        disabled={isRemoved}
        spellCheck={false}
        autoCapitalize="off"
        aria-label={t('importDict.check.wordOf', { number: key + 1 })}
        aria-invalid={!!note && !isAboutMeaning}
        onChange={(event) => onChange(key, { name: event.target.value })}
        onBlur={() => onNameDone(key)}
        className={`${CELL} w-[30%] shrink-0 font-medium ${note && !isAboutMeaning ? DOUBTFUL : ''}`}
      />
      <input
        value={trans}
        disabled={isRemoved}
        aria-label={t('importDict.check.meaningOf', { word: shownName })}
        onChange={(event) => onChange(key, { trans: event.target.value })}
        aria-invalid={isAboutMeaning}
        className={`${CELL} flex-1 ${filled ? 'text-gray-600 dark:text-gray-300' : ''} ${isAboutMeaning ? DOUBTFUL : ''}`}
      />
      <span
        className={`w-24 shrink-0 truncate text-right text-xs ${
          note ? 'text-amber-700 dark:text-amber-400' : 'text-gray-400 dark:text-gray-500'
        }`}
        title={remark}
      >
        {remark}
      </span>
      <button
        type="button"
        className={ICON_BUTTON}
        aria-label={t(isRemoved ? 'importDict.check.restore' : 'importDict.check.remove', { word: shownName })}
        title={t(isRemoved ? 'importDict.check.restoreTitle' : 'importDict.check.removeTitle')}
        onClick={() => onChange(key, { isRemoved: !isRemoved })}
      >
        {isRemoved ? <IconRestore className="h-4 w-4" aria-hidden /> : <IconX className="h-4 w-4" aria-hidden />}
      </button>
    </li>
  )
})
