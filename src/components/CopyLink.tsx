import { PHONE_BUTTON } from '@/components/phone/styles'
import { Button } from '@/components/ui/button'
import type { PropsWithChildren } from 'react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconCheck from '~icons/tabler/check'
import IconCopy from '~icons/tabler/copy'

export const SITE_URL = window.location.origin + (REACT_APP_DEPLOY_ENV === 'pages' ? '/qwerty-learner/' : '/')
const MESSAGE_DURATION = 2500

/** Browsers inside other apps may not have the clipboard API, or may refuse it. */
function copyWithSelection(text: string): boolean {
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.readOnly = true
  textarea.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'
  document.body.appendChild(textarea)
  textarea.select()
  textarea.setSelectionRange(0, text.length)
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    textarea.remove()
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return copyWithSelection(text)
  }
}

type CopyLinkButtonProps = {
  compact?: boolean
  /** As large as the other buttons of a page on a phone. */
  isPhone?: boolean
  url?: string
  onCopy?: (isCopied: boolean) => void
}

/** Copies the address of the home page, or another one. */
export function CopyLinkButton({ compact = false, isPhone = false, url = SITE_URL, onCopy }: CopyLinkButtonProps) {
  const { t } = useTranslation()
  const [result, setResult] = useState<'copied' | 'failed'>()

  useEffect(() => {
    if (!result) return
    const timer = window.setTimeout(() => setResult(undefined), MESSAGE_DURATION)
    return () => window.clearTimeout(timer)
  }, [result])

  const label =
    result === 'copied'
      ? t('keyboard.copied')
      : result === 'failed'
        ? t('keyboard.copyFailed')
        : t(compact ? 'keyboard.copyShort' : 'keyboard.copyLink')
  const Icon = result === 'copied' ? IconCheck : IconCopy

  const onClick = async () => {
    const isCopied = await copyText(url)
    setResult(isCopied ? 'copied' : 'failed')
    onCopy?.(isCopied)
  }
  const content = (
    <>
      <Icon className={`shrink-0 ${compact ? 'h-4 w-4' : 'h-5 w-5'}`} aria-hidden />
      <span aria-live="polite">{label}</span>
    </>
  )
  if (isPhone) {
    return (
      <button type="button" className={`gap-2 ${PHONE_BUTTON}`} onClick={onClick}>
        {content}
      </button>
    )
  }
  return (
    <Button
      type="button"
      variant={compact ? 'secondary' : 'default'}
      className={compact ? 'gap-2' : 'h-11 min-w-60 gap-2 rounded-lg px-5 text-base'}
      onClick={onClick}
    >
      {content}
    </Button>
  )
}

/** The button with the address below it, for people who would rather select or type it. Another button can stand beside it. */
export default function CopyLink({ children }: PropsWithChildren) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex flex-wrap justify-center gap-3">
        <CopyLinkButton />
        {children}
      </div>
      <span className="text-sm break-all text-muted-foreground select-all">{SITE_URL}</span>
    </div>
  )
}
