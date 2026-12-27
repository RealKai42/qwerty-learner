import { OUTLINE_BUTTON } from '@/components/ui/styles'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconCheck from '~icons/tabler/check'
import IconCopy from '~icons/tabler/copy'

/** Words to give to an AI, which turns notes, a photo or a PDF into lines that the page reads without mistakes. */
export default function AiPrompt() {
  const { t } = useTranslation()
  const prompt = t('importDict.ai.prompt')
  const [state, setState] = useState<'copied' | 'failed'>()

  useEffect(() => {
    if (!state) return
    const timer = window.setTimeout(() => setState(undefined), 2500)
    return () => window.clearTimeout(timer)
  }, [state])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt)
      setState('copied')
    } catch {
      setState('failed')
    }
  }

  return (
    <details className="group mt-6 rounded-lg border border-gray-200 text-sm dark:border-gray-700">
      <summary className="cursor-pointer rounded-lg px-4 py-3 font-medium text-gray-800 select-none focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-gray-100">
        {t('importDict.ai.title')}
        <span className="ml-2 font-normal text-gray-500 dark:text-gray-400">{t('importDict.ai.subtitle')}</span>
      </summary>
      <div className="px-4 pb-4">
        <ol className="list-decimal space-y-1 pl-5 leading-6 text-gray-600 dark:text-gray-300">
          <li>{t('importDict.ai.step1')}</li>
          <li>{t('importDict.ai.step2')}</li>
          <li>{t('importDict.ai.step3')}</li>
        </ol>
        <pre
          tabIndex={0}
          aria-label={t('importDict.ai.promptLabel')}
          className="customized-scrollbar mt-3 max-h-56 overflow-y-auto rounded-md bg-gray-50 px-3.5 py-3 font-sans text-[13px] leading-6 whitespace-pre-wrap text-gray-700 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400 dark:bg-gray-800 dark:text-gray-200"
        >
          {prompt}
        </pre>
        <div className="mt-3 flex items-center gap-3">
          <button type="button" className={OUTLINE_BUTTON} onClick={copy}>
            {state === 'copied' ? (
              <IconCheck className="mr-1.5 -ml-0.5 h-4 w-4" aria-hidden />
            ) : (
              <IconCopy className="mr-1.5 -ml-0.5 h-4 w-4" aria-hidden />
            )}
            {state === 'copied' ? t('importDict.ai.copied') : t('importDict.ai.copy')}
          </button>
          <span role="status" className="text-[13px] text-gray-500 dark:text-gray-400">
            {state === 'failed' && t('importDict.ai.copyFailed')}
          </span>
        </div>
      </div>
    </details>
  )
}
