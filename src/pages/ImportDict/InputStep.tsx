import AiPrompt from './AiPrompt'
import { decodeText } from './decodeText'
import { MAX_FILE_BYTES } from './limits'
import { OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import type { ChangeEvent, DragEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconFileText from '~icons/tabler/file-text'

type InputStepProps = {
  text: string
  /** The name of the file, without its ending, becomes the name of the dictionary. */
  onChange: (text: string, name?: string) => void
  onNext: () => void
}

type FileProblem = 'excel' | 'unreadable' | 'tooLarge'

export default function InputStep({ text, onChange, onNext }: InputStepProps) {
  const { t } = useTranslation()
  const [problem, setProblem] = useState<FileProblem>()
  const [isOver, setIsOver] = useState(false)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const hasText = text.trim().length > 0
  const lineCount = hasText ? text.split('\n').filter((line) => line.trim()).length : 0

  useEffect(() => textRef.current?.focus(), [])

  const readFile = async (file: File | undefined) => {
    if (!file) return
    if (file.size > MAX_FILE_BYTES) {
      setProblem('tooLarge')
      return
    }
    const decoded = decodeText(await file.arrayBuffer())
    if ('problem' in decoded) {
      setProblem(decoded.problem)
      return
    }
    setProblem(undefined)
    onChange(decoded.text, file.name.replace(/\.[^.]+$/, ''))
    textRef.current?.focus()
  }

  const onChoose = (event: ChangeEvent<HTMLInputElement>) => {
    void readFile(event.target.files?.[0])
    // The same file can be chosen again.
    event.target.value = ''
  }

  const onDrop = (event: DragEvent) => {
    setIsOver(false)
    const file = event.dataTransfer.files[0]
    if (!file) return
    event.preventDefault()
    void readFile(file)
  }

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
          setProblem(undefined)
          onChange(event.target.value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && hasText) onNext()
        }}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes('Files')) return
          event.preventDefault()
          setIsOver(true)
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={onDrop}
        className={`mt-3 min-h-[12rem] w-full flex-1 resize-none rounded-lg border bg-white px-4 py-3 font-mono text-sm leading-6 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-400 dark:bg-gray-900 dark:text-gray-100 dark:placeholder:text-gray-500 ${
          isOver ? 'border-indigo-400 ring-2 ring-indigo-400' : 'border-gray-200 dark:border-gray-700'
        }`}
      />
      {problem && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {t(`importDict.input.problem.${problem}`)}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,.md,text/plain,text/csv" className="hidden" onChange={onChoose} />
        <button type="button" className={OUTLINE_BUTTON} onClick={() => fileRef.current?.click()}>
          <IconFileText className="-ml-0.5 mr-1.5 h-4 w-4" aria-hidden />
          {t('importDict.input.chooseFile')}
        </button>
        <span className="text-[13px] text-gray-500 dark:text-gray-400">{t('importDict.input.fileHint')}</span>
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
