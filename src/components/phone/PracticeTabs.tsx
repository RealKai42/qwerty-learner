import { FOCUS_RING } from '@/components/ui/styles'
import { goBack } from '@/utils/goBack'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'

const TABS = [
  { id: 'words', path: '/' },
  { id: 'sentences', path: '/sentences' },
  { id: 'articles', path: '/articles' },
] as const

export type PracticeTab = (typeof TABS)[number]['id']

type PracticeTabsProps = {
  current: PracticeTab
  /** For the tab that is open already. */
  onCurrent?: () => void
}

/** What to practice. All of it has one entry in the history, so that the back button leaves the site. */
export default function PracticeTabs({ current, onCurrent }: PracticeTabsProps) {
  const { t, i18n } = useTranslation()
  // The English words leave no room for the name on the narrowest phones.
  const size =
    i18n.language === 'en' ? 'px-2 text-sm [@media(max-width:359px)]:px-1.5 [@media(max-width:359px)]:text-[13px]' : 'px-2 text-sm'
  const navigate = useNavigate()
  const { state } = useLocation()
  const open = (path: string) => {
    const change = () => navigate(path, { replace: true })
    if (!(state as { isFromList?: boolean } | null)?.isFromList) return change()
    // An article is one step after the list, which is the entry to replace.
    window.addEventListener('popstate', change, { once: true })
    goBack(navigate, 1)
  }
  return (
    <nav aria-label={t('sentence.switch.label')} className="ml-1 mr-0.5 flex shrink-0 rounded-lg bg-gray-100 px-0.5 dark:bg-gray-800">
      {TABS.map(({ id, path }) => (
        <button
          key={id}
          type="button"
          aria-current={id === current ? 'page' : undefined}
          onClick={() => (id === current ? onCurrent?.() : open(path))}
          className={`-my-1.5 flex h-11 min-w-[2.75rem] items-center justify-center rounded-md ${FOCUS_RING}`}
        >
          <span
            className={`rounded-md py-1 text-center leading-5 ${size} ${
              id === current
                ? 'bg-white font-semibold text-gray-900 shadow-sm dark:bg-gray-600 dark:text-gray-100'
                : 'text-gray-600 dark:text-gray-300'
            }`}
          >
            {t(`sentence.switch.${id}`)}
          </span>
        </button>
      ))}
    </nav>
  )
}
