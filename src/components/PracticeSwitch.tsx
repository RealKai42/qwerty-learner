import { SentencePage } from '@/pages'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router-dom'
import IconSentences from '~icons/tabler/align-left'
import IconWords from '~icons/tabler/letter-case'

const PAGES = [
  { name: 'words', path: '/', Icon: IconWords, preload: undefined },
  { name: 'sentences', path: '/sentences', Icon: IconSentences, preload: SentencePage.preload },
] as const

/** Goes between the words and the sentences. Each keeps its own place. */
export default function PracticeSwitch() {
  const { t, i18n } = useTranslation()
  // Icons take the place of the names where these do not fit. The English ones are longer.
  const [nameClass, iconClass] = i18n.language.startsWith('zh') ? ['hidden md:block', 'md:hidden'] : ['hidden lg:block', 'lg:hidden']
  return (
    <div role="group" aria-label={t('sentence.switch.label')} className="flex shrink-0 rounded-lg bg-gray-100 p-0.5 dark:bg-gray-800">
      {PAGES.map(({ name, path, Icon, preload }) => (
        <NavLink
          key={name}
          to={path}
          end
          aria-label={t(`sentence.switch.${name}`)}
          title={t(`sentence.switch.${name}`)}
          // Without a connection, the page is loaded again when it is opened.
          onPointerEnter={() => preload?.().catch(() => undefined)}
          // The focus would take the next Space or Enter from the practice.
          onClick={(e) => e.currentTarget.blur()}
          className={({ isActive }) =>
            `flex h-7 items-center whitespace-nowrap rounded-md px-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 md:px-2.5 xl:px-3.5 ${
              isActive
                ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-gray-100'
                : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
            }`
          }
        >
          <Icon className={`h-4 w-4 ${iconClass}`} />
          <span className={nameClass}>{t(`sentence.switch.${name}`)}</span>
        </NavLink>
      ))}
    </div>
  )
}
