import { idDictionaryMap } from '@/resources/dictionary'
import { getCurrentDate } from '@/utils'
import type { IWordBookEntry } from '@/utils/db/record'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import dayjs from 'dayjs'
import { useState } from 'react'

const FORMATS = ['xlsx', 'csv'] as const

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
        <button
          type="button"
          className="my-btn-primary h-9 bg-white text-base text-gray-700 shadow dark:bg-gray-600 dark:text-white"
          disabled={isExporting}
        >
          {isExporting ? '导出中...' : '导出'}
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content className="z-10 mt-1 rounded bg-white text-gray-700 shadow-lg dark:bg-gray-600 dark:text-white">
        {FORMATS.map((format) => (
          <DropdownMenu.Item
            key={format}
            className="cursor-pointer rounded px-4 py-2 outline-none hover:bg-indigo-400 hover:text-white focus:bg-indigo-400 focus:text-white"
            onSelect={() => handleExport(format)}
          >
            .{format}
          </DropdownMenu.Item>
        ))}
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  )
}
