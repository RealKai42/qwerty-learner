import { GHOST_BUTTON, MENU_ITEM, PANEL } from '@/components/ui/styles'
import { showNotice } from '@/store/noticeAtom'
import type { ICustomWord } from '@/utils/db/custom-dict-db'
import { stripPhoneticMarks } from '@/utils/phonetic'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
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
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className={GHOST_BUTTON}>{t('errorBook.export')}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} className={`${PANEL} z-40 w-40 p-1.5`}>
          {FORMATS.map((format) => (
            <DropdownMenu.Item key={format} className={MENU_ITEM} onSelect={() => save(format)}>
              {t(`wordBook.format.${format}`)}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
