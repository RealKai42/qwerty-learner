import { SentencePage } from '@/pages'
import { recordAnalysisAction, recordErrorBookAction } from '@/utils'
import type { ComponentType, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import IconSentences from '~icons/tabler/align-left'
import IconBookmarks from '~icons/tabler/bookmarks'
import IconChartBar from '~icons/tabler/chart-bar'
import IconWords from '~icons/tabler/letter-case'
import IconNotebook from '~icons/tabler/notebook'

const ITEM =
  'flex h-[52px] w-full shrink-0 flex-col items-center justify-center gap-1 rounded-lg text-[11px] leading-none transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 max-lg:[&:lang(en)]:text-[10px] lg:text-xs lg:leading-none'
const ITEM_OFF = 'text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100'
const ITEM_ON = 'bg-gray-100 font-semibold text-gray-900 dark:bg-gray-800 dark:text-gray-100'
const ICON = 'h-5 w-5 shrink-0'

const PRACTICES = [
  { name: 'words', path: '/', Icon: IconWords, preload: undefined },
  { name: 'sentences', path: '/sentences', Icon: IconSentences, preload: SentencePage.preload },
] as const

/**
 * What there is to practice, and the pages beside it. It lies over the empty edge of the practice, which stays in the
 * middle of the window. The parent has to be positioned.
 */
export default function PracticeSidebar({ children }: { children?: ReactNode }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  // The page that opens leads back to this practice.
  const open = (path: string) => navigate(path, { state: { from: pathname } })

  return (
    <div className="absolute inset-y-0 left-0 z-20 flex w-12 flex-col items-center gap-1 overflow-y-auto px-0.5 pt-2 [scrollbar-width:none] lg:w-[76px] lg:px-2 max-lg:[&:lang(en)]:w-14">
      <nav aria-label={t('sentence.switch.label')} className="flex w-full shrink-0 flex-col gap-1">
        {PRACTICES.map(({ name, path, Icon, preload }) => (
          <NavLink
            key={name}
            to={path}
            end
            // Without a connection, the page is loaded again when it is opened.
            onPointerEnter={() => preload?.().catch(() => undefined)}
            // The focus would take the next Space or Enter from the practice.
            onClick={(e) => e.currentTarget.blur()}
            className={({ isActive }) => `${ITEM} ${isActive ? ITEM_ON : ITEM_OFF}`}
          >
            {({ isActive }) => (
              <>
                <Icon className={`${ICON} ${isActive ? 'text-indigo-600 dark:text-indigo-300' : ''}`} />
                <span>{t(`sentence.switch.${name}`)}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <span aria-hidden="true" className="my-1 h-px w-8 shrink-0 bg-gray-200 dark:bg-gray-700" />
      <SidebarButton
        Icon={IconNotebook}
        text={t('sidebar.errorBook')}
        label={t('header.openErrorBook')}
        onClick={() => {
          open('/error-book')
          recordErrorBookAction('open')
        }}
      />
      <SidebarButton Icon={IconBookmarks} text={t('sidebar.wordBook')} label={t('wordBook.open')} onClick={() => open('/word-book')} />
      <SidebarButton
        Icon={IconChartBar}
        text={t('sidebar.statistics')}
        label={t('header.statistics')}
        onClick={() => {
          open('/analysis')
          recordAnalysisAction('open')
        }}
      />
      {children}
    </div>
  )
}

type SidebarButtonProps = {
  Icon: ComponentType<{ className?: string }>
  /** A word or two, to fit under the icon. */
  text: string
  label: string
  onClick: () => void
}

export function SidebarButton({ Icon, text, label, onClick }: SidebarButtonProps) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={`${ITEM} ${ITEM_OFF}`}>
      <Icon className={ICON} />
      <span>{text}</span>
    </button>
  )
}
