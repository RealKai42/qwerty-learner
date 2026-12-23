import { useDeleteWordRecord } from '../../../utils/db'
import Chapter from '../Chapter'
import { ErrorTable } from '../ErrorTable'
import { getRowsFromErrorWordData } from '../ErrorTable/columns'
import { ReviewDetail } from '../ReviewDetail'
import { useDictPlace } from '../hooks/useDictPlace'
import useErrorWordData from '../hooks/useErrorWords'
import { DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { PRIMARY_BUTTON } from '@/components/ui/styles'
import { Tabs, TabsContent } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { getDictionaryDescription, getDictionaryName } from '@/i18n/dictionary'
import { openChapterAtom } from '@/store/dictPlaceAtom'
import type { Dictionary } from '@/typings'
import { getChapterName } from '@/utils'
import range from '@/utils/range'
import { useSetAtom } from 'jotai'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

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

export default function DictDetail({ dictionary: dict }: { dictionary: Dictionary }) {
  const { t } = useTranslation()
  const { place, isLoading: isPlaceLoading } = useDictPlace(dict)
  const openChapter = useSetAtom(openChapterAtom)
  const [curTab, setCurTab] = useState<Tab>(Tab.Chapters)
  const navigate = useNavigate()
  const { deleteWordRecord } = useDeleteWordRecord()
  const [reload, setReload] = useState(false)

  // No chapter is marked until the place is known, so that the list does not jump.
  const chapter = place?.chapter ?? (isPlaceLoading ? undefined : 0)
  const { errorWordData, isLoading, error } = useErrorWordData(dict, reload)

  const tableData = useMemo(() => {
    return getRowsFromErrorWordData(errorWordData)
  }, [errorWordData])

  const onDelete = useCallback(
    async (word: string) => {
      await deleteWordRecord(word, dict.id)
      setReload((old) => !old)
    },
    [deleteWordRecord, dict.id],
  )

  const onChangeChapter = useCallback(
    (index: number) => {
      openChapter({ dictId: dict.id, chapter: index, progress: place?.progress ?? null })
      navigate('/')
    },
    [dict.id, navigate, openChapter, place?.progress],
  )

  const handleTabChange = useCallback(
    (value: Tab) => {
      if (value !== curTab) {
        setCurTab(value)
      }
    },
    [curTab],
  )

  return (
    <div className="flex flex-col text-gray-800 dark:text-gray-300">
      <DialogTitle className="pr-10 text-[22px] font-semibold leading-8 text-gray-900 dark:text-gray-100">
        {getDictionaryName(dict)}
      </DialogTitle>
      <p className="mt-0.5 text-[15px] text-gray-500 dark:text-gray-400">
        {t('gallery.detail', { description: getDictionaryDescription(dict), words: dict.length, chapters: dict.chapterCount })}
      </p>
      <div className="mb-4 mt-5 flex items-center justify-between gap-3">
        <ToggleGroup
          type="single"
          value={curTab}
          onValueChange={handleTabChange}
          aria-label={t('gallery.content')}
          className="shrink-0 justify-start gap-1"
        >
          {(errorWordData.length > 0 ? tabs : tabs.slice(0, 1)).map(({ value, name }) => (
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
        {place && curTab === Tab.Chapters && (
          <button type="button" className={`min-w-0 ${PRIMARY_BUTTON}`} onClick={() => onChangeChapter(place.chapter)}>
            <span className="truncate">{t('gallery.continue', { name: getChapterName(dict, place.chapter) })}</span>
          </button>
        )}
      </div>
      <div className="flex">
        <Tabs value={curTab} className="h-[min(30rem,60vh)] w-full ">
          <TabsContent value={Tab.Chapters} className="h-full ">
            <ScrollArea className="h-[min(30rem,60vh)] ">
              <div className="grid w-full grid-cols-4 gap-2.5 pr-3 lg:grid-cols-5">
                {range(0, dict.chapterCount, 1).map((index) => (
                  <Chapter
                    key={`${dict.id}-${index}`}
                    index={index}
                    checked={chapter === index}
                    dictID={dict.id}
                    name={getChapterName(dict, index)}
                    wordInProgress={place?.progress?.chapter === index ? place.progress.index + 1 : undefined}
                    onChange={onChangeChapter}
                  />
                ))}
              </div>
            </ScrollArea>
          </TabsContent>
          <TabsContent value={Tab.Errors} className="h-full">
            <ErrorTable data={tableData} isLoading={isLoading} error={error} onDelete={onDelete} />
          </TabsContent>
          <TabsContent value={Tab.Review} className="h-full">
            <ReviewDetail errorData={errorWordData} dict={dict} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
