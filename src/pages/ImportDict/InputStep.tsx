import AiPrompt from './AiPrompt'
import type { FileProblem } from './readFile'
import { readFile } from './readFile'
import { OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import { useStableCallback } from '@/hooks/useStableCallback'
import type { ChangeEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconFileText from '~icons/tabler/file-text'

type InputStepProps = {
  text: string
  /** The name of the file, without its ending, becomes the name of the dictionary. */
  onChange: (text: string, name?: string) => void
  onNext: () => void
}

export default function InputStep({ text, onChange, onNext }: InputStepProps) {
  const { t } = useTranslation()
  const [problem, setProblem] = useState<FileProblem>()
  const [isReading, setIsReading] = useState(false)
  const [skipped, setSkipped] = useState<string[]>([])
  const [isOver, setIsOver] = useState(false)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const hasText = text.trim().length > 0
  const lineCount = hasText ? text.split('\n').filter((line) => line.trim()).length : 0

  useEffect(() => textRef.current?.focus(), [])

  // The last file counts when the user chooses another one while the first is being read.
  const latestRef = useRef<File>()
  const openFile = async (file: File | undefined) => {
    if (!file) return
    latestRef.current = file
    setProblem(undefined)
    setSkipped([])
    setIsReading(true)
    const result = await readFile(file)
    if (latestRef.current !== file) return
    setIsReading(false)
    if ('problem' in result) {
      setProblem(result.problem)
      return
    }
    setSkipped(result.skipped?.filter(Boolean) ?? [])
    onChange(result.text, file.name.replace(/\.[^.]+$/, ''))
    textRef.current?.focus()
  }

  const onChoose = (event: ChangeEvent<HTMLInputElement>) => {
    void openFile(event.target.files?.[0])
    // The same file can be chosen again.
    event.target.value = ''
  }

  // Anywhere in the window. Beside the text, the browser would open the file in place of the page or in a new tab.
  const onDrop = useStableCallback((event: DragEvent) => {
    setIsOver(false)
    const file = event.dataTransfer?.files[0]
    if (!file) return
    event.preventDefault()
    void openFile(file)
  })
  useEffect(() => {
    const onDragOver = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return
      event.preventDefault()
      setIsOver(true)
    }
    // Without a related target, the file has left the window.
    const onDragLeave = (event: DragEvent) => !event.relatedTarget && setIsOver(false)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [onDrop])

  return (
    <div className="customized-scrollbar -mx-3 mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pb-4">
      <p className="text-sm leading-6 text-gray-600 dark:text-gray-300">{t('importDict.input.lead')}</p>
      <textarea
        ref={textRef}
        value={text}
        aria-label={t('importDict.input.label')}
        placeholder={t('importDict.input.placeholder')}
        spellCheck={false}
        onChange={(event) => {
          // What is typed now must not be replaced by a file that is still being read.
          latestRef.current = undefined
          setIsReading(false)
          setProblem(undefined)
          setSkipped([])
          onChange(event.target.value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && hasText) onNext()
        }}
        className={`mt-3 min-h-[12rem] w-full flex-1 resize-none rounded-lg border bg-white px-4 py-3 font-mono text-sm leading-6 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-400 dark:bg-gray-900 dark:text-gray-100 dark:placeholder:text-gray-500 ${
          isOver ? 'border-indigo-400 ring-2 ring-indigo-400' : 'border-gray-200 dark:border-gray-700'
        }`}
      />
      {problem && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {t(`importDict.input.problem.${problem}`)}
        </p>
      )}
      {skipped.length > 0 && (
        <p role="status" className="mt-2 text-sm text-gray-600 dark:text-gray-300">
          {t('importDict.input.skipped', { names: skipped.join(t('importDict.input.nameSeparator')) })}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls,.csv,.tsv,.txt,.md,text/plain,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          className="hidden"
          onChange={onChoose}
        />
        <button type="button" className={OUTLINE_BUTTON} onClick={() => fileRef.current?.click()}>
          <IconFileText className="-ml-0.5 mr-1.5 h-4 w-4" aria-hidden />
          {t('importDict.input.chooseFile')}
        </button>
        <span className="text-[13px] text-gray-500 dark:text-gray-400">
          {t(isReading ? 'importDict.input.reading' : 'importDict.input.fileHint')}
        </span>
        <span className="ml-auto text-[13px] tabular-nums text-gray-500 dark:text-gray-400">
          {lineCount > 0 && t('importDict.input.lines', { count: lineCount })}
        </span>
        <button type="button" className={PRIMARY_BUTTON} disabled={!hasText} onClick={onNext}>
          {t('importDict.input.next')}
        </button>
      </div>
      <AiPrompt />
    </div>
  )
}
