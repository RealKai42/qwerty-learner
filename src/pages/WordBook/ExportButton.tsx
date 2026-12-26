import { useLoadCurrentEntries } from './currentEntries'
import { GHOST_BUTTON, MENU_ITEM, PANEL } from '@/components/ui/styles'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { showNotice } from '@/store/noticeAtom'
import { getCurrentDate } from '@/utils'
import type { IWordBookEntry } from '@/utils/db/record'
import { stripPhoneticMarks } from '@/utils/phonetic'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import dayjs from 'dayjs'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

const FORMATS = ['xlsx', 'csv'] as const

export default function ExportButton({ entries }: { entries: IWordBookEntry[] }) {
  const { t } = useTranslation()
  const loadCurrentEntries = useLoadCurrentEntries()
  const [isExporting, setIsExporting] = useState(false)

  const handleExport = async (bookType: (typeof FORMATS)[number]) => {
    setIsExporting(true)
    try {
      const [{ utils, write }, { saveAs }, currentEntries] = await Promise.all([
        import('xlsx'),
        import('file-saver'),
        loadCurrentEntries(entries),
      ])
      const sheet = utils.json_to_sheet(
        currentEntries.map((entry) => {
          const dict = idDictionaryMap[entry.dict]
          return {
            [t('word.word')]: entry.name,
            [t('wordBook.column.notation')]: entry.notation,
            [t('word.translation')]: entry.trans.join('；'),
            [t('wordBook.column.usPhonetic')]: stripPhoneticMarks(entry.usphone),
            [t('wordBook.column.ukPhonetic')]: stripPhoneticMarks(entry.ukphone),
            [t('word.dictionary')]: dict ? getDictionaryName(dict) : entry.dict,
            [t('wordBook.column.addedAt')]: dayjs(entry.addedAt).format('YYYY-MM-DD HH:mm:ss'),
          }
        }),
      )
      const book = utils.book_new()
      utils.book_append_sheet(book, sheet, t('wordBook.title'))
      saveAs(new Blob([write(book, { bookType, type: 'array' })]), `${t('wordBook.title')}-${getCurrentDate()}.${bookType}`)
    } catch (error) {
      console.error('Export failed:', error)
      showNotice(t('errorBook.exportFailed'))
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className={`phone:!px-3 ${GHOST_BUTTON}`} disabled={isExporting}>
        {t(isExporting ? 'errorBook.exporting' : 'errorBook.export')}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} className={`${PANEL} z-40 w-40 p-1.5`}>
          {FORMATS.map((format) => (
            <DropdownMenu.Item key={format} className={MENU_ITEM} onSelect={() => handleExport(format)}>
              {t(`wordBook.format.${format}`)}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
