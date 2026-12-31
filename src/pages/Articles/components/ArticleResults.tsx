import type { OwnResultsProps } from '../study/useOwnResults'
import { useOwnResults } from '../study/useOwnResults'
import type { ArticleResultsProps, ArticleResultsView } from '../useArticleResults'
import { useArticleResults } from '../useArticleResults'
import ArticleSource from './ArticleSource'
import TroubleWordCard from './TroubleWordCard'
import ShareResultButton from '@/components/ShareCard/ShareResultButton'
import { Button, buttonVariants } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { useIsJustShown } from '@/hooks/useIsJustShown'
import BackupReminder from '@/pages/Typing/components/ResultScreen/BackupReminder'
import type { LibraryArticle } from '@/resources/articles'
import { isDialogOpen, isKeyForControl, leaveControl } from '@/utils/hotkeys'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'

const MAX_TROUBLE_WORDS = 9
/** Two quick presses of Enter at the end must not pass over the results. In milliseconds. */
const MIN_TIME_TO_GO_ON = 500

export default function ArticleResults(props: ArticleResultsProps) {
  const { library } = props.article
  return <ResultsView {...useArticleResults(props)} library={props.outcome.kind === 'open' ? undefined : library} />
}

/** The end of an article that the user has pasted, with its words. */
export function OwnArticleResults(props: OwnResultsProps) {
  return <ResultsView {...useOwnResults(props)} />
}

function ResultsView(props: ArticleResultsView & { library?: LibraryArticle }) {
  const { title, place, facts, troubleTitle, troubleWords, findMeaning, main, others, shareSource, library } = props
  const { t } = useTranslation()
  const isJustShown = useIsJustShown(MIN_TIME_TO_GO_ON)

  useHotkeys(
    'enter',
    (event) => {
      if (isKeyForControl(event)) return
      event.preventDefault()
      // Still held down from the last sentence.
      if (event.repeat || !main.isReady || isJustShown()) return
      leaveControl()
      main.onClick()
    },
    { ignoreEventWhen: isDialogOpen },
    [main.onClick, main.isReady],
  )

  return (
    <div className="flex w-full flex-1 overflow-y-auto scroll-fade px-16">
      <section aria-label={t('result.label')} className="m-auto w-full max-w-2xl py-6">
        <h2 className="text-[28px] leading-9 font-semibold text-foreground">{title}</h2>
        <p className="mt-0.5 text-[15px] text-muted-foreground">{place}</p>
        {facts.length > 0 && (
          <dl className="mt-6 flex gap-9">
            {facts.map(({ value, name, before }) => (
              <div key={name} className="flex flex-col">
                <dt className="order-2 text-[13px] text-muted-foreground">{name}</dt>
                <dd className="order-1 text-[28px] leading-9 font-semibold text-foreground tabular-nums">{value}</dd>
                {before && <dd className="order-3 text-[13px] text-muted-foreground tabular-nums">{before}</dd>}
              </div>
            ))}
          </dl>
        )}
        {troubleWords.length > 0 && (
          <>
            <h3 className="mt-7 mb-2.5 text-[15px] font-semibold text-foreground">{troubleTitle}</h3>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] gap-2.5">
              {troubleWords.slice(0, MAX_TROUBLE_WORDS).map((word) => (
                <TroubleWordCard key={word.word} {...word} known={findMeaning(word.word)} />
              ))}
            </ul>
          </>
        )}
        <div className="mt-7 flex flex-wrap gap-3">
          <Button type="button" size="lg" className={`gap-2 ${main.isReady ? '' : 'invisible'}`} onClick={main.onClick}>
            {main.text}
            <Kbd isOnColor>Enter</Kbd>
          </Button>
          {others.map(({ text, onClick }) => (
            <Button key={text} type="button" variant="outline" size="lg" onClick={onClick}>
              {text}
            </Button>
          ))}
          {shareSource && <ShareResultButton source={shareSource} className={buttonVariants({ variant: 'ghost', size: 'lg' })} />}
        </div>
        {library && <ArticleSource library={library} className="mt-6" />}
        <BackupReminder className="mt-7" />
      </section>
    </div>
  )
}
