import { Button } from '@/components/ui/button'
import { Disclosure } from '@/components/ui/disclosure'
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
    <Disclosure
      isFramed
      className="mt-6 text-sm"
      title={
        <>
          <span className="font-medium text-foreground">{t('importDict.ai.title')}</span>
          <span className="ml-2 text-muted-foreground">{t('importDict.ai.subtitle')}</span>
        </>
      }
    >
      <div className="px-4 pt-1 pb-4">
        <ol className="list-decimal space-y-1 pl-5 leading-6 text-secondary-foreground">
          <li>{t('importDict.ai.step1')}</li>
          <li>{t('importDict.ai.step2')}</li>
          <li>{t('importDict.ai.step3')}</li>
        </ol>
        <pre
          tabIndex={0}
          aria-label={t('importDict.ai.promptLabel')}
          className="customized-scrollbar mt-3 max-h-56 overflow-y-auto rounded-md bg-muted/60 px-3.5 py-3 font-sans text-[13px] leading-6 whitespace-pre-wrap text-secondary-foreground focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          {prompt}
        </pre>
        <div className="mt-3 flex items-center gap-3">
          <Button type="button" variant="outline" onClick={copy}>
            {state === 'copied' ? (
              <IconCheck className="mr-1.5 -ml-0.5 h-4 w-4" aria-hidden />
            ) : (
              <IconCopy className="mr-1.5 -ml-0.5 h-4 w-4" aria-hidden />
            )}
            {state === 'copied' ? t('importDict.ai.copied') : t('importDict.ai.copy')}
          </Button>
          <span role="status" className="text-[13px] text-muted-foreground">
            {state === 'failed' && t('importDict.ai.copyFailed')}
          </span>
        </div>
      </div>
    </Disclosure>
  )
}
