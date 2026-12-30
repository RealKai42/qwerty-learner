import type { groupedWordRecords } from './type'
import { buttonVariants } from '@/components/ui/button'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu'
import { getDictionaryName } from '@/i18n/dictionary'
import { toLookupUrl } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import { showNotice } from '@/store/noticeAtom'
import type { Word } from '@/typings'
import { cn } from '@/utils/ui'
import { wordListFetcher } from '@/utils/wordListFetcher'
import { findByName, hasOwnWriting } from '@/utils/writtenWord'
import type { FC } from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { BookType } from 'xlsx'

type DropdownProps = {
  renderRecords: groupedWordRecords[]
}

type ExportRow = { word: string; notation: string; translation: string; mistakes: number; dictionary: string }

const DropdownExport: FC<DropdownProps> = ({ renderRecords }) => {
  const { t } = useTranslation()
  const [isExporting, setIsExporting] = useState(false)

  const formatTimestamp = (date: Date) => {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0') // 月份从0开始
    const day = String(date.getDate()).padStart(2, '0')
    const hours = String(date.getHours()).padStart(2, '0')
    const minutes = String(date.getMinutes()).padStart(2, '0')
    const seconds = String(date.getSeconds()).padStart(2, '0')

    return `${year}-${month}-${day} ${hours}-${minutes}-${seconds}`
  }

  const handleExport = async (bookType: string) => {
    setIsExporting(true)

    try {
      // 获取所有需要的词典数据
      const dictUrls: string[] = []
      renderRecords.forEach((item) => {
        const dictInfo = idDictionaryMap[item.dict]
        if (dictInfo?.url && !dictUrls.includes(dictInfo.url)) {
          dictUrls.push(dictInfo.url)
        }
      })

      // 并行获取所有词典数据
      const dictDataPromises = dictUrls.map(async (url) => {
        try {
          const data = await wordListFetcher(toLookupUrl(url))
          return { url, data }
        } catch (error) {
          console.error(`Failed to fetch dictionary data from ${url}:`, error)
          return { url, data: [] as Word[] }
        }
      })

      const dictDataResults = await Promise.all(dictDataPromises)
      const dictDataMap = new Map(dictDataResults.map((result) => [result.url, result.data]))

      const ExportData: ExportRow[] = []

      renderRecords.forEach((item) => {
        const dictInfo = idDictionaryMap[item.dict]
        let translation = ''
        let notation = ''

        if (dictInfo?.url && dictDataMap.has(dictInfo.url)) {
          const wordList = dictDataMap.get(dictInfo.url) || []
          const found = findByName(wordList, item.word)
          translation = found?.trans.join('；') ?? ''
          if (hasOwnWriting(dictInfo.language)) notation = found?.notation ?? ''
        }

        ExportData.push({
          word: item.word,
          notation,
          translation,
          mistakes: item.wrongCount,
          dictionary: dictInfo ? getDictionaryName(dictInfo) : item.dict,
        })
      })

      const { saveAs } = await import('file-saver')
      let blob: Blob

      if (bookType === 'txt') {
        const content = ExportData.map((item) => `${item.word}: ${item.translation}`).join('\n')
        blob = new Blob([content], { type: 'text/plain' })
      } else {
        const hasNotations = ExportData.some(({ notation }) => notation)
        const { utils, write } = await import('xlsx')
        const worksheet = utils.json_to_sheet(
          ExportData.map((row) => ({
            [t('word.word')]: row.word,
            ...(hasNotations && { [t('wordBook.column.notation')]: row.notation }),
            [t('word.translation')]: row.translation,
            [t('word.mistakes')]: row.mistakes,
            [t('word.dictionary')]: row.dictionary,
          })),
        )
        const workbook = utils.book_new()
        utils.book_append_sheet(workbook, worksheet, 'Sheet1')
        const excelBuffer = write(workbook, { bookType: bookType as BookType, type: 'array' })
        blob = new Blob([excelBuffer], { type: 'application/octet-stream' })
      }

      const timestamp = formatTimestamp(new Date())
      const fileName = `ErrorBook_${timestamp}.${bookType}`

      if (blob && fileName) {
        saveAs(blob, fileName)
      }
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
        <MenuItem onSelect={() => handleExport('xlsx')}>{t('wordBook.format.xlsx')}</MenuItem>
        <MenuItem onSelect={() => handleExport('csv')}>{t('wordBook.format.csv')}</MenuItem>
      </MenuContent>
    </Menu>
  )
}

export default DropdownExport
