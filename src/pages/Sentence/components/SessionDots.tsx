import type { Session } from '../session'
import { getItems } from '../session'
import classNames from 'classnames'
import { useTranslation } from 'react-i18next'

/** One mark for each sentence, so that the end of the group is in view. */
export default function SessionDots({ session }: { session: Session }) {
  const { t } = useTranslation()
  const items = getItems(session)
  const currentPart = items[session.index]?.part
  return (
    <ol className="flex items-end gap-4 lg:gap-5">
      {session.parts.map(({ name, mode }, part) => (
        <li
          key={part}
          aria-current={part === currentPart ? 'step' : undefined}
          className={`flex flex-col items-center gap-1.5 whitespace-nowrap text-xs ${
            part === currentPart ? 'text-gray-900 dark:text-gray-100' : 'text-gray-500 dark:text-gray-400'
          }`}
        >
          <span className="flex gap-1">
            {items.map((item, index) => {
              if (item.part !== part) return null
              const result = session.results[item.key]
              const state = index === session.index ? 'current' : !result ? 'open' : result.mistakes.length > 0 ? 'missed' : 'right'
              return (
                <span
                  key={item.key}
                  data-testid="dot"
                  data-state={state}
                  className={classNames('h-1 w-2.5 rounded-full transition-colors duration-300 lg:w-4', {
                    'bg-indigo-600 dark:bg-indigo-300': state === 'current',
                    'bg-gray-200 dark:bg-gray-700': state === 'open',
                    'bg-amber-500 dark:bg-amber-400': state === 'missed',
                    'bg-green-600 dark:bg-green-400': state === 'right',
                  })}
                />
              )
            })}
          </span>
          <span>{t(name === 'single' ? `sentence.parts.single.${mode}` : `sentence.parts.${name}`)}</span>
        </li>
      ))}
    </ol>
  )
}
