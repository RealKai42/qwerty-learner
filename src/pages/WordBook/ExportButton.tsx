import { useLoadCurrentEntries } from './currentEntries'
import { buttonVariants } from '@/components/ui/button'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { showNotice } from '@/store/noticeAtom'
import { getCurrentDate } from '@/utils'
import type { IWordBookEntry } from '@/utils/db/record'
import { stripPhoneticMarks } from '@/utils/phonetic'
import { cn } from '@/utils/ui'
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
    <Menu>
      <MenuTrigger className={cn(buttonVariants({ variant: 'ghost' }), 'phone:px-3')} disabled={isExporting}>
        {t(isExporting ? 'errorBook.exporting' : 'errorBook.export')}
      </MenuTrigger>
      <MenuContent align="end" className="w-40">
        {FORMATS.map((format) => (
          <MenuItem key={format} onSelect={() => handleExport(format)}>
            {t(`wordBook.format.${format}`)}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  )
}
