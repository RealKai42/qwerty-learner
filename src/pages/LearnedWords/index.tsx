import type { LearnedRow } from './useLearnedWords'
import { useLearnedWords } from './useLearnedWords'
import BookRow from '@/components/BookRow'
import PageFrame, { EmptyMessage } from '@/components/PageFrame'
import { PageLoading } from '@/components/PageShell'
import { WordDetail, WordDialog } from '@/components/WordDetail'
import { getPronunciationText } from '@/components/WordPronunciationIcon'
import { SearchField, isComposing } from '@/components/ui/search-field'
import type { PageLocationState } from '@/hooks/useBackToPractice'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import { useScrollMemory } from '@/hooks/usePageMemory'
import { getDictionaryName } from '@/i18n/dictionary'
import Pagination, { ITEM_PER_PAGE } from '@/pages/ErrorBook/Pagination'
import { idDictionaryMap } from '@/resources/dictionary'
import { goBack } from '@/utils/goBack'
import { searchLearned } from '@/utils/memorize/learned'
import dayjs from 'dayjs'
import type { KeyboardEvent } from 'react'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'

/** Up to this many days are counted, as on the cards. After that, a date says more. */
const MAX_COUNTED_DAYS = 30

/** Leads back to the cards that opened the list, or to new ones when the address was typed in. */
function useBackToCards() {
  const navigate = useNavigate()
  const { cardsDepth } = (useLocation().state as PageLocationState | null) ?? {}
  return useCallback(() => {
    if (cardsDepth) goBack(navigate, cardsDepth)
    else navigate('/memorize', { replace: true })
  }, [cardsDepth, navigate])
}

/** Every word that the user was asked for, and when it comes back. */
export default function LearnedWordsPage() {
  const { t } = useTranslation()
  const close = useBackToCards()
  useLeaveOnEscape(close)
  const rows = useLearnedWords()

  return (
    <PageFrame
      title={t('memorize.list.title')}
      meta={rows && rows.length > 0 ? t('common.wordCount', { total: rows.length }) : undefined}
      onClose={close}
      closeText={t('memorize.list.back')}
    >
      {rows === undefined ? (
        <PageLoading />
      ) : rows === null ? (
        <EmptyMessage title={t('memorize.list.unavailable')} detail={t('wordBook.unavailableDetail')} />
      ) : rows.length === 0 ? (
        <EmptyMessage
          title={t('memorize.list.empty')}
          detail={t('memorize.list.emptyDetail')}
          onPractice={close}
          practiceText={t('memorize.list.begin')}
          art="words"
        />
      ) : (
        <List rows={rows} />
      )}
    </PageFrame>
  )
}

function List({ rows }: { rows: readonly LearnedRow[] }) {
  const { t } = useTranslation()
  const [value, setValue] = useState('')
  const [query, setQuery] = useState('')
  const [selectedPage, setPage] = useState(1)
  const [opened, setOpened] = useState<LearnedRow>()

  // The dictionary can arrive after the word was opened, and only then the row has its meaning.
  const openedRow = opened && (rows.find(({ word }) => word === opened.word) ?? opened)

  const found = useMemo(() => searchLearned(rows, query), [rows, query])
  const totalPages = Math.max(1, Math.ceil(found.length / ITEM_PER_PAGE))
  const page = Math.min(selectedPage, totalPages)
  const scrollRef = useScrollMemory<HTMLUListElement>('learned-words', `${page}-${query}`)

  const search = (query: string) => {
    setQuery(query)
    setPage(1)
  }
  const clear = () => {
    setValue('')
    search('')
  }
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape' || !value || isComposing(event)) return
    // The next one leaves the page.
    event.preventDefault()
    clear()
  }
  const text = query.trim()

  return (
    <>
      <div className="mt-4 flex shrink-0 items-center gap-4 phone:mt-1 phone:flex-col phone:items-stretch phone:gap-2 phone:pb-2 phone:low:flex-row phone:low:items-center phone:low:gap-4">
        <SearchField
          value={value}
          onChange={setValue}
          onSearch={search}
          onClear={clear}
          onKeyDown={onKeyDown}
          clearLabel={t('memorize.list.clear')}
          aria-label={t('memorize.list.search')}
          placeholder={t('memorize.list.search')}
          className="w-64 max-w-full phone:w-full phone:low:w-64"
        />
        <p role="status" className="text-[13px] text-muted-foreground tabular-nums sm:ml-auto phone:ml-0">
          {text ? found.length > 0 && t('memorize.list.found', { total: found.length }) : t('memorize.list.sorted')}
        </p>
      </div>
      {found.length === 0 ? (
        <EmptyMessage title={t('memorize.list.none', { query: text })} detail={t('memorize.list.noneDetail')} />
      ) : (
        // The key returns to the top when the page changes.
        <ul
          key={`${page}-${query}`}
          ref={scrollRef}
          tabIndex={-1}
          aria-label={t('memorize.list.title')}
          className="customized-scrollbar -mx-2.5 mt-3 flex-1 overflow-y-auto scroll-fade pb-6 outline-hidden select-text phone:-mx-column phone:mt-0 phone:overscroll-contain phone:px-column"
        >
          {found.slice((page - 1) * ITEM_PER_PAGE, page * ITEM_PER_PAGE).map((row) => (
            <Row key={row.word} row={row} onOpen={() => setOpened(row)} />
          ))}
        </ul>
      )}
      {totalPages > 1 && (
        <Pagination
          className="shrink-0 pt-2 phone:pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
          page={page}
          setPage={setPage}
          totalPages={totalPages}
        />
      )}
      <WordDialog
        item={openedRow}
        getName={({ word }) => word}
        getLabel={({ word }) => t('memorize.done.open', { word })}
        onClose={() => setOpened(undefined)}
      >
        {({ details, dict }) => <WordDetail word={details} dictId={dict} language="en" />}
      </WordDialog>
    </>
  )
}

function Row({ row: { word, dict, days, details, meaning }, onOpen }: { row: LearnedRow; onOpen: () => void }) {
  const { t, i18n } = useTranslation()
  const dictionary = idDictionaryMap[dict]
  const date = dayjs().add(days, 'day')
  const isThisYear = date.year() === dayjs().year()
  const formats = i18n.language === 'en' ? ['MMM D', 'MMM YYYY'] : ['M 月 D 日', 'YYYY 年 M 月']
  const when =
    days === 0
      ? t('memorize.list.due')
      : days === 1
        ? t('memorize.list.tomorrow')
        : days <= MAX_COUNTED_DAYS
          ? t('memorize.list.inDays', { count: days })
          : date.format(formats[isThisYear ? 0 : 1])

  return (
    <BookRow
      word={word}
      sound={{ text: getPronunciationText(details, 'en'), language: 'en' }}
      meaning={meaning}
      note={dictionary && getDictionaryName(dictionary)}
      value={
        days === 0 ? (
          when
        ) : (
          <time dateTime={date.format('YYYY-MM-DD')} title={t('memorize.list.next', { date: date.format('YYYY-MM-DD') })}>
            {when}
          </time>
        )
      }
      open={{ label: t('memorize.done.open', { word }), onClick: onOpen }}
    />
  )
}
