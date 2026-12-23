import SettingScroll from './SettingScroll'
import { SettingGroup, SettingRow } from '@/components/ui/setting-row'
import { OUTLINE_BUTTON } from '@/components/ui/styles'
import type { ExportProgress, ImportProgress } from '@/utils/db/data-export'
import { exportDatabase, importDatabase } from '@/utils/db/data-export'
import * as Progress from '@radix-ui/react-progress'
import { useCallback, useState } from 'react'

export default function DataSetting() {
  const [isExporting, setIsExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState(0)

  const [isImporting, setIsImporting] = useState(false)
  const [importProgress, setImportProgress] = useState(0)

  const exportProgressCallback = useCallback(({ totalRows, completedRows, done }: ExportProgress) => {
    if (done) {
      setIsExporting(false)
      setExportProgress(100)
      return true
    }
    if (totalRows) {
      setExportProgress(Math.floor((completedRows / totalRows) * 100))
    }

    return true
  }, [])

  const onClickExport = useCallback(() => {
    setExportProgress(0)
    setIsExporting(true)
    exportDatabase(exportProgressCallback)
  }, [exportProgressCallback])

  const importProgressCallback = useCallback(({ totalRows, completedRows, done }: ImportProgress) => {
    if (done) {
      setIsImporting(false)
      setImportProgress(100)
      return true
    }
    if (totalRows) {
      setImportProgress(Math.floor((completedRows / totalRows) * 100))
    }

    return true
  }, [])

  const onStartImport = useCallback(() => {
    setImportProgress(0)
    setIsImporting(true)
  }, [])

  const onClickImport = useCallback(() => {
    importDatabase(onStartImport, importProgressCallback)
  }, [importProgressCallback, onStartImport])

  return (
    <SettingScroll>
      <SettingGroup title="备份">
        <SettingRow
          label="导出数据"
          description="练习记录只保存在这台设备的浏览器里，建议定期备份。换设备或浏览器时，可以导入备份。请不要修改导出的文件。"
        >
          <button type="button" className={`${OUTLINE_BUTTON} shrink-0`} onClick={onClickExport} disabled={isExporting}>
            导出数据
          </button>
        </SettingRow>
        {exportProgress > 0 && <ProgressRow label="导出进度" progress={exportProgress} />}
        <SettingRow
          label="导入数据"
          description={
            <>
              导入会<strong className="font-semibold text-red-600 dark:text-red-400">完全覆盖</strong>当前的练习记录，无法撤销。
            </>
          }
        >
          <button type="button" className={`${OUTLINE_BUTTON} shrink-0`} onClick={onClickImport} disabled={isImporting}>
            导入数据
          </button>
        </SettingRow>
        {(isImporting || importProgress > 0) && <ProgressRow label="导入进度" progress={importProgress} />}
      </SettingGroup>
    </SettingScroll>
  )
}

function ProgressRow({ label, progress }: { label: string; progress: number }) {
  return (
    <div className="flex items-center gap-4 py-3">
      <Progress.Root aria-label={label} value={progress} className="h-1 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
        <Progress.Indicator className="h-full rounded-full bg-indigo-500 transition-all duration-500" style={{ width: `${progress}%` }} />
      </Progress.Root>
      <span className="w-10 text-right text-[13px] tabular-nums text-gray-500 dark:text-gray-400">{progress}%</span>
    </div>
  )
}
