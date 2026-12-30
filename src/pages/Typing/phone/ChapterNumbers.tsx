import { CurrentWordContext, TypingContext, getAccuracy } from '../store'
import KeyRow from '@/components/phone/KeyRow'
import { formatDuration } from '@/utils'
import { getPhrases } from '@/utils/getPhrases'
import type { ReactNode } from 'react'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'

/** In characters. A phrase of this length stays in one piece, and there are still no more than two lines above the keys. */
const SHORT_PHRASE = 8

type ChapterNumbersProps = {
  actions: ReactNode
  /** Something to say, in place of the numbers. */
  tip: ReactNode
  toast: ReactNode
}

/** How the chapter is going, right above the keys: the same numbers as under the word on a computer, but quiet, so that the word is what the eye goes to. */
export default function ChapterNumbers({ actions, tip, toast }: ChapterNumbersProps) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { isTyping, timerData, chapterData } = useContext(TypingContext)!.state
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { index, words } = useContext(CurrentWordContext)!
  const { time, wpm } = timerData

  return (
    <KeyRow
      actions={actions}
      toast={toast}
      progress={
        <div className="h-[3px] bg-border">
          <div
            className="h-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${(index / words.length) * 100}%` }}
          />
        </div>
      }
    >
      <div className="min-w-0 text-right text-[13px] leading-[17px] text-balance text-muted-foreground">
        <div role="status">
          {typeof tip === 'string'
            ? getPhrases(tip).map((phrase, i) => (
                <span key={i} className={phrase.length <= SHORT_PHRASE ? 'min-[350px]:inline-block' : undefined}>
                  {phrase}
                </span>
              ))
            : tip}
        </div>
        {!tip && (
          <p data-testid="chapter-numbers" className="whitespace-nowrap tabular-nums [@media(max-width:359px)]:[&:lang(en)]:hidden">
            {isTyping ? (
              <>
                {/* The first to give way to the buttons on a narrow phone. */}
                <span className="mr-3 [@media(max-width:399px)]:hidden [@media(max-width:429px)]:[&:lang(en)]:hidden">
                  <span className="sr-only">{t('speed.time')} </span>
                  {formatDuration(time)}
                </span>
                <span className="mr-3 [@media(max-width:340px)]:hidden">{`${wpm} WPM`}</span>
                <span className="sr-only">{t('result.accuracy')} </span>
                {`${getAccuracy(chapterData)}%`}
              </>
            ) : (
              `${index + 1} / ${words.length}`
            )}
          </p>
        )}
      </div>
    </KeyRow>
  )
}
