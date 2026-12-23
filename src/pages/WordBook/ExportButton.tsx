import { TEXT_BUTTON } from './styles'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { getCurrentDate } from '@/utils'
import type { IWordBookEntry } from '@/utils/db/record'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import dayjs from 'dayjs'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

const FORMATS = ['xlsx', 'csv'] as const

export default function ExportButton({ entries }: { entries: IWordBookEntry[] }) {
  const { t } = useTranslation()
  const [isExporting, setIsExporting] = useState(false)

  const handleExport = async (bookType: (typeof FORMATS)[number]) => {
    setIsExporting(true)
    try {
      const [{ utils, write }, { saveAs }] = await Promise.all([import('xlsx'), import('file-saver')])
      const sheet = utils.json_to_sheet(
        entries.map((entry) => {
          const dict = idDictionaryMap[entry.dict]
          return {
            [t('word.word')]: entry.name,
            [t('wordBook.column.notation')]: entry.notation,
            [t('word.translation')]: entry.trans.join('；'),
            [t('wordBook.column.usPhonetic')]: entry.usphone,
            [t('wordBook.column.ukPhonetic')]: entry.ukphone,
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
      alert(t('errorBook.exportFailed'))
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button type="button" className={TEXT_BUTTON} disabled={isExporting}>
          {t(isExporting ? 'errorBook.exporting' : 'errorBook.export')}
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content
        align="end"
        sideOffset={4}
        className="z-10 min-w-[8rem] rounded-lg border border-gray-200 bg-white p-1 text-sm text-gray-700 shadow-lg dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
      >
        {FORMATS.map((format) => (
          <DropdownMenu.Item
            key={format}
            className="cursor-pointer rounded-md px-3 py-1.5 outline-none data-[highlighted]:bg-gray-100 dark:data-[highlighted]:bg-gray-700"
            onSelect={() => handleExport(format)}
          >
            {t(`wordBook.format.${format}`)}
          </DropdownMenu.Item>
        ))}
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  )
}
