import { SaveButton } from '../../Articles/components/TroubleWordCard'
import type { Meaning } from '../../Articles/meanings'
import { useMeaning } from '../../Articles/useMeaning'
import type { TroubleWord } from '../session'
import { useTextLanguage } from '../textLanguage'
import ShareResultButton from '@/components/ShareCard/ShareResultButton'
import SupportButton from '@/components/phone/SupportButton'
import { PHONE_BUTTON, PHONE_ICON_BUTTON, PHONE_PRIMARY_BUTTON, TYPED, UNTYPED } from '@/components/phone/styles'
import { useIsJustShown } from '@/hooks/useIsJustShown'
import BackupReminder from '@/pages/Typing/components/ResultScreen/BackupReminder'
import HomeScreenTip from '@/pages/Typing/phone/HomeScreenTip'
import style from '@/pages/Typing/phone/index.module.css'
import type { ComponentProps, MouseEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

/** The last letters of a sentence that was typed on are not a choice, in milliseconds. */
const GRACE_TIME = 500

type Action = { text: string; onClick: () => void }

type TextResultsProps = {
  title: string
  /** What was typed. */
  place: string
  facts: { value: string; name: string; before?: string }[]
  troubleTitle?: string
  troubleWords: (TroubleWord & { isLooked?: boolean })[]
  /** For the words that the page has a meaning of already. */
  findMeaning?: (word: string) => Meaning | undefined
  /** `undefined` when there is no speed to show. */
  shareSource?: ComponentProps<typeof ShareResultButton>['source']
  notes: ReactNode[]
  others: Action[]
  /** `isReady` is false while nobody knows yet where it leads. */
  main: Action & { isReady?: boolean }
  children?: ReactNode
}

/** The results of sentences or of an article. As for words, the ways to go on are in the reach of the thumb. */
export default function TextResults(props: TextResultsProps) {
  const { title, place, facts, troubleTitle, troubleWords, findMeaning, shareSource, notes, others, main, children } = props
  const { t } = useTranslation()
  const isJustShown = useIsJustShown(GRACE_TIME)
  const ignoreEarlyTap = (event: MouseEvent) => {
    if (!isJustShown()) return
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <section
      aria-label={t('result.label')}
      className={`flex min-h-0 flex-1 flex-col ${style.rise}`}
      onClickCapture={ignoreEarlyTap}
      data-testid="phone-results"
    >
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-column pt-4 pb-3">
        <div className="flex items-start gap-2">
          <h2 className="min-w-0 flex-1 text-[22px] leading-snug font-semibold text-balance text-foreground">{title}</h2>
          {shareSource && <ShareResultButton source={shareSource} isIcon className={PHONE_ICON_BUTTON} />}
        </div>
        <p className="mt-0.5 text-sm wrap-break-word text-muted-foreground">{place}</p>
        {facts.length > 0 && (
          <dl className="mt-4 flex justify-between gap-2 pr-2">
            {facts.map(({ value, name, before }) => (
              <div key={name} className="flex flex-col">
                <dt className="order-2 text-[13px] text-muted-foreground">{name}</dt>
                <dd className="order-1 text-[22px] leading-8 font-semibold text-foreground tabular-nums">{value}</dd>
                {before && <dd className="order-3 text-[13px] text-muted-foreground tabular-nums">{before}</dd>}
              </div>
            ))}
          </dl>
        )}
        {troubleWords.length > 0 && (
          <>
            <h3 className="mt-5 text-[15px] font-semibold text-foreground">{troubleTitle ?? t('sentence.result.trouble')}</h3>
            <ul className="mt-1.5 divide-y divide-border border-y border-border">
              {troubleWords.map((word) => (
                <TroubleWordRow key={word.word} {...word} known={findMeaning?.(word.word)} />
              ))}
            </ul>
          </>
        )}
        {notes.some(Boolean) && (
          <div className="mt-4 flex flex-col gap-1 text-[15px] leading-relaxed text-secondary-foreground">
            {notes.map((note, index) => note && <p key={index}>{note}</p>)}
          </div>
        )}
        {children}
        <HomeScreenTip />
        <BackupReminder className="mt-4" />
        <SupportButton />
      </div>
      <div className="shrink-0 border-t border-border px-column pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-2 gap-2.5 low:flex low:*:flex-1">
          {others.map(({ text, onClick }, i) => (
            <button
              key={text}
              type="button"
              onClick={onClick}
              className={`${PHONE_BUTTON} h-12! text-[15px]! ${others.length % 2 === 1 && i === others.length - 1 ? 'col-span-2' : ''}`}
            >
              <span className="truncate">{text}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={main.onClick}
            className={`${PHONE_PRIMARY_BUTTON} col-span-2 ${main.isReady === false ? 'invisible' : ''}`}
          >
            <span className="truncate">{main.text}</span>
          </button>
        </div>
      </div>
    </section>
  )
}

function TroubleWordRow({ word, count, isPeeked, isLooked, known }: TroubleWord & { known?: Meaning; isLooked?: boolean }) {
  const { t } = useTranslation()
  const language = useTextLanguage()
  const found = useMeaning(word, known)
  return (
    <li className="flex items-center gap-1 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2.5">
          <p
            lang={language}
            translate="no"
            className={`min-w-0 font-mono text-[17px] leading-snug wrap-break-word ${count > 0 ? UNTYPED : TYPED}`}
          >
            {word}
          </p>
          <p className="text-sm text-muted-foreground">
            {count > 0
              ? t('sentence.result.mistakes', { total: count })
              : t(isLooked ? 'study.end.looked' : isPeeked ? 'sentence.result.peeked' : 'sentence.result.slow')}
          </p>
        </div>
        {found && <p className="mt-0.5 line-clamp-2 text-sm leading-snug text-secondary-foreground">{found.text}</p>}
      </div>
      {found && (
        <span className="-my-1 -mr-2 [&_button]:h-11 [&_button]:w-11">
          <SaveButton meaning={found.meaning} />
        </span>
      )}
    </li>
  )
}
