import type { ArticleResultsProps } from '../useArticleResults'
import { useArticleResults } from '../useArticleResults'
import ArticleSource from './ArticleSource'
import TroubleWordCard from './TroubleWordCard'
import ShareResultButton from '@/components/ShareCard/ShareResultButton'
import { GHOST_BUTTON, OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import BackupReminder from '@/pages/Typing/components/ResultScreen/BackupReminder'
import { isDialogOpen, isKeyForControl, leaveControl } from '@/utils/hotkeys'
import { useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'

const MAX_TROUBLE_WORDS = 9
/** Two quick presses of Enter at the end must not pass over the results. In milliseconds. */
const MIN_TIME_TO_GO_ON = 500
const LARGE = '!h-10 !px-5 !text-[15px]'

export default function ArticleResults(props: ArticleResultsProps) {
  const { library } = props.article
  const { t } = useTranslation()
  const { title, place, facts, troubleWords, main, others, shareSource } = useArticleResults(props)
  const [shownAt] = useState(() => performance.now())

  useHotkeys(
    'enter',
    (event) => {
      if (isKeyForControl(event)) return
      event.preventDefault()
      // Still held down from the last sentence.
      if (event.repeat || !main.isReady || performance.now() - shownAt < MIN_TIME_TO_GO_ON) return
      leaveControl()
      main.onClick()
    },
    { ignoreEventWhen: isDialogOpen },
    [main.onClick, main.isReady],
  )

  return (
    <div className="scroll-fade flex w-full flex-1 overflow-y-auto px-16">
      <section aria-label={t('result.label')} className="m-auto w-full max-w-2xl py-6">
        <h2 className="text-[26px] font-semibold leading-9 text-gray-900 dark:text-gray-100">{title}</h2>
        <p className="mt-0.5 text-[15px] text-gray-500 dark:text-gray-400">{place}</p>
        {facts.length > 0 && (
          <dl className="mt-6 flex gap-9">
            {facts.map(({ value, name, before }) => (
              <div key={name} className="flex flex-col">
                <dt className="order-2 text-[13px] text-gray-500 dark:text-gray-400">{name}</dt>
                <dd className="order-1 text-[26px] font-semibold tabular-nums leading-9 text-gray-900 dark:text-gray-100">{value}</dd>
                {before && <dd className="order-3 text-[13px] tabular-nums text-gray-500 dark:text-gray-400">{before}</dd>}
              </div>
            ))}
          </dl>
        )}
        {troubleWords.length > 0 && (
          <>
            <h3 className="mb-2.5 mt-7 text-[15px] font-semibold text-gray-900 dark:text-gray-100">{t('sentence.result.trouble')}</h3>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] gap-2.5">
              {troubleWords.slice(0, MAX_TROUBLE_WORDS).map((word) => (
                <TroubleWordCard key={word.word} {...word} />
              ))}
            </ul>
          </>
        )}
        <div className="mt-7 flex flex-wrap gap-3">
          <button type="button" className={`gap-2 ${PRIMARY_BUTTON} ${LARGE} ${main.isReady ? '' : 'invisible'}`} onClick={main.onClick}>
            {main.text}
            <kbd className="font-sans text-xs font-normal opacity-75">Enter</kbd>
          </button>
          {others.map(({ text, onClick }) => (
            <button key={text} type="button" className={`${OUTLINE_BUTTON} ${LARGE}`} onClick={onClick}>
              {text}
            </button>
          ))}
          {shareSource && <ShareResultButton source={shareSource} className={`${GHOST_BUTTON} ${LARGE}`} />}
        </div>
        {library && props.outcome.kind !== 'open' && <ArticleSource library={library} className="mt-6" />}
        <BackupReminder className="mt-7" />
      </section>
    </div>
  )
}
