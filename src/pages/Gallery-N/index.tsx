import DictionaryGroup from './CategoryDicts'
import DictRequest from './DictRequest'
import { LanguageTabSwitcher } from './LanguageTabSwitcher'
import PageFrame from '@/components/PageFrame'
import { dictionaries } from '@/resources/dictionary'
import { currentDictInfoAtom } from '@/store'
import type { Dictionary, LanguageCategoryType } from '@/typings'
import groupBy, { groupByDictTags } from '@/utils/groupBy'
import { isControlFocused, isDialogOpen } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { createContext, useCallback, useEffect, useMemo } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import type { Updater } from 'use-immer'
import { useImmer } from 'use-immer'

export type GalleryState = {
  currentLanguageTab: LanguageCategoryType
}

const initialGalleryState: GalleryState = {
  currentLanguageTab: 'en',
}

export const GalleryContext = createContext<{
  state: GalleryState
  setState: Updater<GalleryState>
} | null>(null)

export default function GalleryPage() {
  const { t } = useTranslation()
  const [galleryState, setGalleryState] = useImmer<GalleryState>(initialGalleryState)
  const navigate = useNavigate()
  const currentDictInfo = useAtomValue(currentDictInfoAtom)

  const { groupedByCategoryAndTag } = useMemo(() => {
    const currentLanguageCategoryDicts = dictionaries.filter((dict) => dict.languageCategory === galleryState.currentLanguageTab)
    const groupedByCategory = Object.entries(groupBy(currentLanguageCategoryDicts, (dict) => dict.category))
    const groupedByCategoryAndTag = groupedByCategory.map(
      ([category, dicts]) => [category, groupByDictTags(dicts)] as [string, Record<string, Dictionary[]>],
    )

    return {
      groupedByCategoryAndTag,
    }
  }, [galleryState.currentLanguageTab])

  const onBack = useCallback(() => {
    navigate('/')
  }, [navigate])

  useHotkeys('enter,esc', (event) => {
    // Esc closes an open dictionary first, and Enter presses the focused control.
    if (event.defaultPrevented || isDialogOpen() || (event.key === 'Enter' && isControlFocused())) return
    event.preventDefault()
    onBack()
  })

  useEffect(() => {
    if (currentDictInfo) {
      setGalleryState((state) => {
        state.currentLanguageTab = currentDictInfo.languageCategory
      })
    }
  }, [currentDictInfo, setGalleryState])

  return (
    <GalleryContext.Provider value={{ state: galleryState, setState: setGalleryState }}>
      <PageFrame title={t('gallery.title')} actions={<DictRequest />} onClose={onBack}>
        <LanguageTabSwitcher />
        <div className="customized-scrollbar -mx-3 mt-4 flex-1 overflow-y-auto px-3">
          <div className="flex flex-col gap-10 pt-1">
            {groupedByCategoryAndTag.map(([category, groupeByTag]) => (
              <DictionaryGroup key={category} groupedDictsByTag={groupeByTag} />
            ))}
          </div>
          <p className="pb-6 pt-24 text-xs leading-relaxed text-gray-500 dark:text-gray-400">{t('gallery.disclaimer')}</p>
        </div>
      </PageFrame>
    </GalleryContext.Provider>
  )
}
