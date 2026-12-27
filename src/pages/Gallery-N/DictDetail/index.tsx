import { useDeleteMistakes } from '../../../utils/db'
import ChapterList from '../ChapterList'
import { getOwnDescription } from '../DictionaryCard'
import MistakeList from '../MistakeList'
import { ReviewDetail } from '../ReviewDetail'
import { useChapterPracticeCounts } from '../hooks/useChapterPracticeCounts'
import { getStartOfNextVolume, useDictPlace } from '../hooks/useDictPlace'
import useErrorWordData from '../hooks/useErrorWords'
import useOpenChapter from '../hooks/useOpenChapter'
import { getNeighbor } from '../shelves'
import PracticedWords from './PracticedWords'
import { SheetBody } from '@/components/phone/Sheet'
import SheetChoice from '@/components/phone/SheetChoice'
import { PHONE_BUTTON, PHONE_PRIMARY_BUTTON, toPill } from '@/components/phone/styles'
import { DialogTitle } from '@/components/ui/dialog'
import { FOCUS_RING, GHOST_BUTTON, PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/styles'
import { Tabs, TabsContent } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { useIsPhone } from '@/hooks/useIsPhone'
import { getDictionaryName } from '@/i18n/dictionary'
import type { Dictionary } from '@/typings'
import { getChapterName } from '@/utils'
import { isCustomDictId } from '@/utils/db/custom-dict-db'
import range from '@/utils/range'
import { wordListFetcher } from '@/utils/wordListFetcher'
import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import useSWR from 'swr'
import IconChevronLeft from '~icons/tabler/chevron-left'
import IconChevronRight from '~icons/tabler/chevron-right'
import IconPencil from '~icons/tabler/pencil'

enum Tab {
  Chapters = 'chapters',
  Errors = 'errors',
  Review = 'review',
}

const tabs = [
  { value: Tab.Chapters, name: 'gallery.chapters' },
  { value: Tab.Errors, name: 'gallery.mistakes' },
  { value: Tab.Review, name: 'gallery.review' },
] as const

type DictDetailProps = {
  dictionary: Dictionary
  /** Shows another volume of the set. */
  onOpen: (dictId: string) => void
}

export default function DictDetail({ dictionary: dict, onOpen }: DictDetailProps) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const nextPageState = useNextPageState()
  const { place, isAtEnd, isPracticed, isLoading: isPlaceLoading } = useDictPlace(dict)
  const openChapter = useOpenChapter()
  const [curTab, setCurTab] = useState<Tab>(Tab.Chapters)
  const { deleteMistakes } = useDeleteMistakes()
  const [reload, setReload] = useState(false)

  const previous = getNeighbor(dict.id, -1)
  const next = getNeighbor(dict.id, 1)
  const nextPractice = useDictPlace(next?.dictionary ?? dict)
  // No chapter is marked until the place is known, so that the list does not jump.
  const chapter = isPracticed && !isAtEnd ? place?.chapter : undefined
  const { errorWordData, isLoading, error } = useErrorWordData(dict, reload)

  const onDelete = useCallback(
    async (word: string) => {
      await deleteMistakes(word, dict.id)
      setReload((old) => !old)
    },
    [deleteMistakes, dict.id],
  )

  const start = (index: number) => openChapter(dict.id, { chapter: index, progress: place?.progress ?? null })
  const startChosen = (index: number) => openChapter(dict.id, { chapter: index, progress: place?.progress ?? null }, true)
  const hasTabs = errorWordData.length > 0

  const handleTabChange = useCallback(
    (value: Tab) => {
      if (value !== curTab) {
        setCurTab(value)
      }
    },
    [curTab],
  )

  const bodyRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number>()
  const primary = isPhone ? PHONE_PRIMARY_BUTTON : PRIMARY_BUTTON
  const secondary = isPhone ? PHONE_BUTTON : SECONDARY_BUTTON
  const actions = !isPlaceLoading && curTab === Tab.Chapters && (
    <>
      {isAtEnd && (
        <button type="button" className={next ? secondary : primary} onClick={() => start(0)}>
          {t('gallery.startAgain')}
        </button>
      )}
      {isAtEnd && next && (
        <button type="button" className={primary} onClick={() => openChapter(next.dictionary.id, getStartOfNextVolume(nextPractice))}>
          {t(`gallery.next.${next.kind}`, { name: next.name })}
        </button>
      )}
      {!isAtEnd && (
        <button type="button" className={`min-w-0 ${primary}`} onClick={() => start(place?.chapter ?? 0)}>
          <span className="truncate">
            {isPracticed || place?.chapter
              ? t('gallery.continue', { name: getChapterName(dict, place?.chapter ?? 0) })
              : t('gallery.start')}
          </span>
        </button>
      )}
    </>
  )
  const neighbors = (previous || next) && (
    <div className="-my-0.5 flex">
      {previous && (
        <button
          type="button"
          className={`!gap-1 !px-2 ${GHOST_BUTTON}`}
          title={getDictionaryName(previous.dictionary)}
          onClick={() => onOpen(previous.dictionary.id)}
        >
          <IconChevronLeft className="h-4 w-4" aria-hidden />
          {previous.name}
        </button>
      )}
      {next && (
        <button
          type="button"
          className={`!gap-1 !px-2 ${GHOST_BUTTON}`}
          title={getDictionaryName(next.dictionary)}
          onClick={() => onOpen(next.dictionary.id)}
        >
          {next.name}
          <IconChevronRight className="h-4 w-4" aria-hidden />
        </button>
      )}
    </div>
  )
  const summary = [getOwnDescription(dict), t('gallery.words', { words: dict.length, chapters: dict.chapterCount })]
    .filter(Boolean)
    .join(' · ')
  const mistakes = <MistakeList dictionary={dict} words={errorWordData} isLoading={isLoading} error={error} onDelete={onDelete} />

  if (isPhone)
    return (
      <div ref={bodyRef} className="flex min-h-0 flex-1 flex-col" style={{ flexBasis: height }}>
        <SheetBody footer={actions}>
          <p className="text-[15px] leading-6 text-gray-500 dark:text-gray-400">{summary}</p>
          <FirstWords dictionary={dict} />
          <PracticedWords dictionary={dict} />
          {neighbors && <div className="-ml-2 mt-2">{neighbors}</div>}
          {/* A single tab would look like a button that does nothing. */}
          {hasTabs && (
            <div role="group" aria-label={t('gallery.content')} className="mt-2 flex">
              {tabs.map(({ value, name }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={curTab === value}
                  className={`flex h-11 items-center rounded-full ${FOCUS_RING}`}
                  onClick={() => {
                    // The tabs stay under the finger, however little is in the next one.
                    setHeight((height) => height ?? bodyRef.current?.getBoundingClientRect().height)
                    setCurTab(value)
                  }}
                >
                  <span className={toPill(curTab === value)}>{t(name)}</span>
                </button>
              ))}
            </div>
          )}
          <div className="mt-3">
            {curTab === Tab.Chapters && <PhoneChapters dictionary={dict} current={chapter} onOpen={startChosen} />}
            {curTab === Tab.Errors && mistakes}
            {curTab === Tab.Review && <ReviewDetail errorData={errorWordData} dict={dict} />}
          </div>
        </SheetBody>
      </div>
    )

  return (
    <div className="flex min-w-0 flex-col text-gray-800 dark:text-gray-300">
      <div className="flex flex-wrap items-start gap-x-3 pr-8">
        <DialogTitle className="mr-auto text-[22px] font-semibold leading-8 text-gray-900 dark:text-gray-100">
          {getDictionaryName(dict)}
        </DialogTitle>
        {neighbors}
      </div>
      {isCustomDictId(dict.id) && (
        <Link to={`/own-dict?id=${dict.id}`} state={nextPageState} className={`absolute right-14 top-3.5 ${GHOST_BUTTON}`}>
          <IconPencil className="-ml-0.5 mr-1.5 h-4 w-4" aria-hidden />
          {t('gallery.edit')}
        </Link>
      )}
      <p className="mt-0.5 text-[15px] text-gray-500 dark:text-gray-400">{summary}</p>
      <FirstWords dictionary={dict} />
      <PracticedWords dictionary={dict} />
      <div className="mb-3.5 mt-4 flex items-center justify-between gap-3">
        <ToggleGroup
          type="single"
          value={curTab}
          onValueChange={handleTabChange}
          aria-label={t('gallery.content')}
          className="shrink-0 justify-start gap-1"
        >
          {(hasTabs ? tabs : tabs.slice(0, 1)).map(({ value, name }) => (
            <ToggleGroupItem
              key={value}
              value={value}
              disabled={curTab === value}
              className="h-8 px-3 text-gray-600 disabled:opacity-100 data-[state=on]:text-gray-900 dark:text-gray-300 dark:data-[state=on]:bg-gray-700 dark:data-[state=on]:text-gray-100"
            >
              {t(name)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {actions && <div className="flex min-w-0 gap-2">{actions}</div>}
      </div>
      {/* With tabs, the height stays the same in each of them. */}
      <Tabs value={curTab} className={`w-full ${hasTabs ? 'h-[min(30rem,60vh)]' : ''}`}>
        <TabsContent value={Tab.Chapters} className="mt-0 h-full">
          <ChapterList
            dictionary={dict}
            current={chapter}
            progress={place?.progress}
            className={hasTabs ? 'max-h-full' : 'max-h-[min(30rem,60vh)]'}
            onOpen={startChosen}
          />
        </TabsContent>
        <TabsContent value={Tab.Errors} className="mt-0 h-full">
          {mistakes}
        </TabsContent>
        <TabsContent value={Tab.Review} className="mt-0 h-full">
          <ReviewDetail errorData={errorWordData} dict={dict} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

type PhoneChaptersProps = { dictionary: Dictionary; current?: number; onOpen: (chapter: number) => void }

/** The same grid as in the sheet of the practice. */
function PhoneChapters({ dictionary, current, onOpen }: PhoneChaptersProps) {
  const practiceCounts = useChapterPracticeCounts(dictionary.id)
  // The chapters of a textbook have names.
  const hasNames = !!dictionary.sections
  return (
    <div className={`grid gap-2 ${hasNames ? 'grid-cols-1' : 'grid-cols-5'}`}>
      {range(0, dictionary.chapterCount, 1).map((chapter) => {
        const section = dictionary.sections?.[chapter]
        return (
          <SheetChoice
            key={chapter}
            isCurrent={chapter === current}
            isDone={!!practiceCounts?.get(chapter)}
            isWide={hasNames}
            label={getChapterName(dictionary, chapter)}
            disabled={!!section && section.start === section.end}
            onClick={() => onOpen(chapter)}
          >
            {hasNames ? getChapterName(dictionary, chapter) : chapter + 1}
          </SheetChoice>
        )
      })}
    </div>
  )
}

/** Tells how hard the words are, and in which order they come. The practice loads the same file. */
function FirstWords({ dictionary: { url } }: { dictionary: Dictionary }) {
  const { t } = useTranslation()
  const { data: words } = useSWR(url, wordListFetcher)
  const text = words
    ?.slice(0, 8)
    .map(({ name, notation }) => notation || name)
    .join(t('gallery.wordSeparator'))

  return (
    <p className="mt-2 h-5 truncate text-sm leading-5 text-gray-700 dark:text-gray-200">
      {text && (
        <>
          <span className="text-gray-500 dark:text-gray-400">{t('gallery.firstWords')}</span>
          {text}
        </>
      )}
    </p>
  )
}
