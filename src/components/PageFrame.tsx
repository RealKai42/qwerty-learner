import ImportHint from './phone/ImportHint'
import { PHONE_ICON_BUTTON } from './phone/styles'
import Tooltip from '@/components/Tooltip'
import type { EmptyArtKind } from '@/components/emptyArt'
import { drawEmptyArt } from '@/components/emptyArt'
import { Button } from '@/components/ui/button'
import { ICON_BUTTON } from '@/components/ui/styles'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useIsPhone } from '@/hooks/useIsPhone'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import IconChevronLeft from '~icons/tabler/chevron-left'
import IconX from '~icons/tabler/x'

type PageFrameProps = {
  title: string
  /** Names the tab where `title` is a name that the user gave, see `useDocumentTitle`. */
  tabTitle?: string
  /** A short note beside the title, such as a count. */
  meta?: string
  actions?: ReactNode
  /** After the other actions. On a phone, it is at the bottom, in the reach of the thumb. */
  mainAction?: ReactNode
  /** One small button after the other actions. On a phone, it is at the end of the line of the title. */
  sideAction?: ReactNode
  onClose: () => void
  /** Where the button that closes the page leads, unless it is the practice. */
  closeText?: string
  children: ReactNode
}

/** The title and the content of a page in the shell, beside the sidebar. */
export default function PageFrame({
  title,
  tabTitle = title,
  meta,
  actions,
  sideAction,
  mainAction,
  onClose,
  closeText,
  children,
}: PageFrameProps) {
  const { t } = useTranslation()
  const closeLabel = closeText ?? t('common.backToPractice')
  useDocumentTitle(tabTitle)
  const isPhone = useIsPhone()

  if (isPhone) {
    return (
      <div className="relative flex min-h-0 w-full flex-1 flex-col px-column">
        {/* The arrow does not fill its button, and is what stands at the edge. */}
        <header className="-mx-column flex h-12 shrink-0 items-center pr-[calc(var(--gutter)-11px)] pl-[calc(var(--gutter)-17px)]">
          <button type="button" aria-label={closeLabel} onClick={onClose} className={PHONE_ICON_BUTTON}>
            <IconChevronLeft className="h-6 w-6" />
          </button>
          <h1 className="min-w-0 truncate text-[17px] font-semibold text-foreground">{title}</h1>
          {meta && <span className="ml-2 text-sm whitespace-nowrap text-muted-foreground">{meta}</span>}
          {sideAction && <div className="ml-auto shrink-0">{sideAction}</div>}
        </header>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 pb-2">{actions}</div>}
        {children}
        {mainAction && (
          <div className="-mx-column flex shrink-0 gap-2.5 border-t border-border px-column pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            {mainAction}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="relative flex min-h-0 w-full max-w-5xl flex-1 flex-col overflow-hidden px-4 pt-2 pb-2 lg:px-8">
      {/* In a narrow window the actions move below the title. */}
      <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="min-w-0 truncate text-2xl font-semibold text-foreground">{title}</h1>
        {meta && <span className="pt-1 text-sm whitespace-nowrap text-muted-foreground">{meta}</span>}
        <div className="ml-auto flex min-w-0 items-center gap-1.5">
          {actions}
          {sideAction}
          {mainAction}
          <Tooltip content={closeLabel} hotkey="esc" placement="bottom" className="ml-1">
            <button type="button" aria-label={closeLabel} onClick={onClose} className={ICON_BUTTON}>
              <IconX className="h-5 w-5" />
            </button>
          </Tooltip>
        </div>
      </header>
      {children}
    </div>
  )
}

type EmptyMessageProps = {
  title: string
  detail: string
  /** With it, the page offers the way to the practice that fills it. */
  onPractice?: () => void
  /** The name of the button for it, where it leads to another kind of practice. */
  practiceText?: string
  /** The picture above the text. */
  art?: EmptyArtKind
}

export function EmptyMessage({ title, detail, onPractice, practiceText, art }: EmptyMessageProps) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 pb-16 text-center">
      {art && (
        // One picture for each theme, so that the right one is there before any script runs. It hides first in a low window.
        <>
          <div
            aria-hidden
            className="mb-2 dark:hidden [@media(max-height:520px)]:hidden"
            dangerouslySetInnerHTML={{ __html: drawEmptyArt(art, false) }}
          />
          <div
            aria-hidden
            className="mb-2 hidden dark:block [@media(max-height:520px)]:hidden!"
            dangerouslySetInnerHTML={{ __html: drawEmptyArt(art, true) }}
          />
        </>
      )}
      <p className="text-lg font-medium text-secondary-foreground">{title}</p>
      <p className="text-sm text-muted-foreground phone:text-[15px] phone:leading-relaxed">{detail}</p>
      {isPhone && <ImportHint />}
      {onPractice && (
        <Button type="button" onClick={onPractice} variant="secondary" className="mt-3 phone:h-11 phone:px-6 phone:text-[17px]">
          {practiceText ?? t('common.goPractice')}
        </Button>
      )}
    </div>
  )
}
