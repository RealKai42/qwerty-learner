import { buttonVariants } from '@/components/ui/button'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu'
import { showNotice } from '@/store/noticeAtom'
import type { ICustomWord } from '@/utils/db/custom-dict-db'
import { stripPhoneticMarks } from '@/utils/phonetic'
import { useTranslation } from 'react-i18next'

const FORMATS = ['xlsx', 'csv'] as const

const quote = (text: string) => (/[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text)

/** A file to share or to print. The page for importing reads the CSV again. */
export default function ExportMenu({ name, rows }: { name: string; rows: ICustomWord[] }) {
  const { t } = useTranslation()

  const save = async (format: (typeof FORMATS)[number]) => {
    try {
      const { saveAs } = await import('file-saver')
      const table = [
        [t('word.word'), t('ownDict.phonetic'), t('word.translation')],
        ...rows.map(({ name, usphone, ukphone, trans }) => {
          const phonetic = stripPhoneticMarks(usphone) || stripPhoneticMarks(ukphone)
          return [name, phonetic && `/${phonetic}/`, trans.join('；')]
        }),
      ]
      const fileName = `${name.replace(/[\\/:*?"<>|]/g, ' ')}.${format}`
      if (format === 'csv') {
        // With the mark at the start, Excel reads the Chinese.
        saveAs(
          new Blob(['\ufeff', table.map((cells) => cells.map(quote).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }),
          fileName,
        )
        return
      }
      const { utils, write } = await import('xlsx')
      const book = utils.book_new()
      utils.book_append_sheet(book, utils.aoa_to_sheet(table), t('ownDict.words'))
      saveAs(new Blob([write(book, { bookType: 'xlsx', type: 'array' })]), fileName)
    } catch (error) {
      console.error('Export failed:', error)
      showNotice(t('errorBook.exportFailed'))
    }
  }

  return (
    <Menu>
      <MenuTrigger className={buttonVariants({ variant: 'ghost' })}>{t('errorBook.export')}</MenuTrigger>
      <MenuContent align="end" className="w-40">
        {FORMATS.map((format) => (
          <MenuItem key={format} onSelect={() => save(format)}>
            {t(`wordBook.format.${format}`)}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  )
}
