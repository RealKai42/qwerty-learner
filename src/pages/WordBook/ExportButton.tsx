import { TEXT_BUTTON } from './styles'
import { idDictionaryMap } from '@/resources/dictionary'
import { getCurrentDate } from '@/utils'
import type { IWordBookEntry } from '@/utils/db/record'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import dayjs from 'dayjs'
import { useState } from 'react'

const FORMATS = ['xlsx', 'csv'] as const
const LABELS = { xlsx: 'Excel（.xlsx）', csv: 'CSV（.csv）' }

export default function ExportButton({ entries }: { entries: IWordBookEntry[] }) {
  const [isExporting, setIsExporting] = useState(false)

  const handleExport = async (bookType: (typeof FORMATS)[number]) => {
    setIsExporting(true)
    try {
      const [{ utils, write }, { saveAs }] = await Promise.all([import('xlsx'), import('file-saver')])
      const sheet = utils.json_to_sheet(
        entries.map((entry) => ({
          单词: entry.name,
          注音: entry.notation,
          释义: entry.trans.join('；'),
          美式音标: entry.usphone,
          英式音标: entry.ukphone,
          词典: idDictionaryMap[entry.dict]?.name ?? entry.dict,
          加入时间: dayjs(entry.addedAt).format('YYYY-MM-DD HH:mm:ss'),
        })),
      )
      const book = utils.book_new()
      utils.book_append_sheet(book, sheet, '生词本')
      saveAs(new Blob([write(book, { bookType, type: 'array' })]), `生词本-${getCurrentDate()}.${bookType}`)
    } catch (error) {
      console.error('Export failed:', error)
      alert('导出失败，请重试')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button type="button" className={TEXT_BUTTON} disabled={isExporting}>
          {isExporting ? '导出中...' : '导出'}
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
            {LABELS[format]}
          </DropdownMenu.Item>
        ))}
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  )
}
