import ImportHint from './phone/ImportHint'
import { PHONE_ICON_BUTTON } from './phone/styles'
import type { EmptyArtKind } from '@/components/emptyArt'
import { drawEmptyArt } from '@/components/emptyArt'
import { ICON_BUTTON, SECONDARY_BUTTON } from '@/components/ui/styles'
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
  children: ReactNode
}

/** The title and the content of a page in the shell, beside the sidebar. */
export default function PageFrame({ title, tabTitle = title, meta, actions, sideAction, mainAction, onClose, children }: PageFrameProps) {
  const { t } = useTranslation()
  useDocumentTitle(tabTitle)
  const isPhone = useIsPhone()

  if (isPhone) {
    return (
      <div className="relative flex min-h-0 w-full flex-1 flex-col px-column">
        {/* The arrow does not fill its button, and is what stands at the edge. */}
        <header className="-mx-column flex h-12 shrink-0 items-center pl-[calc(var(--gutter)-17px)] pr-[calc(var(--gutter)-11px)]">
          <button type="button" aria-label={t('common.backToPractice')} onClick={onClose} className={PHONE_ICON_BUTTON}>
            <IconChevronLeft className="h-6 w-6" />
          </button>
          <h1 className="min-w-0 truncate text-[17px] font-semibold text-gray-900 dark:text-gray-100">{title}</h1>
          {meta && <span className="ml-2 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">{meta}</span>}
          {sideAction && <div className="ml-auto shrink-0">{sideAction}</div>}
        </header>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 pb-2">{actions}</div>}
        {children}
        {mainAction && (
          <div className="-mx-column flex shrink-0 gap-2.5 border-t border-gray-200 px-column pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 dark:border-gray-700 [&>button]:h-[52px] [&>button]:flex-1 [&>button]:rounded-xl [&>button]:text-[17px] [&>button]:font-semibold">
            {mainAction}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="relative flex min-h-0 w-full max-w-5xl flex-1 flex-col overflow-hidden px-4 pb-2 pt-2 lg:px-8">
      {/* In a narrow window the actions move below the title. */}
      <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="min-w-0 truncate text-2xl font-semibold text-gray-900 dark:text-gray-100">{title}</h1>
        {meta && <span className="whitespace-nowrap pt-1 text-sm text-gray-500 dark:text-gray-400">{meta}</span>}
        <div className="ml-auto flex min-w-0 items-center gap-1.5">
          {actions}
          {sideAction}
          {mainAction}
          <button
            type="button"
            aria-label={t('common.backToPractice')}
            title={t('hotkeys.tooltip', { text: t('common.backToPractice'), key: 'Esc' })}
            onClick={onClose}
            className={`ml-1 ${ICON_BUTTON}`}
          >
            <IconX className="h-5 w-5" />
          </button>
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
  /** The picture above the text. */
  art?: EmptyArtKind
}

export function EmptyMessage({ title, detail, onPractice, art }: EmptyMessageProps) {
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
            className="mb-2 hidden dark:block [@media(max-height:520px)]:!hidden"
            dangerouslySetInnerHTML={{ __html: drawEmptyArt(art, true) }}
          />
        </>
      )}
      <p className="text-lg font-medium text-gray-700 dark:text-gray-200">{title}</p>
      <p className="text-sm text-gray-500 phone:text-[15px] phone:leading-relaxed dark:text-gray-400">{detail}</p>
      {isPhone && <ImportHint />}
      {onPractice && (
        <button type="button" onClick={onPractice} className={`mt-3 ${SECONDARY_BUTTON} phone:h-11 phone:px-6 phone:text-[17px]`}>
          {t('common.goPractice')}
        </button>
      )}
    </div>
  )
}
