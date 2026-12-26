import { CurrentWordContext, TypingContext } from '../store'
import KeyRow from '@/components/phone/KeyRow'
import { formatDuration } from '@/utils'
import type { ReactNode } from 'react'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'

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
  const { isTyping, timerData } = useContext(TypingContext)!.state
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { index, words } = useContext(CurrentWordContext)!
  const { time, wpm, accuracy } = timerData

  return (
    <KeyRow
      actions={actions}
      toast={toast}
      progress={
        <div className="h-[3px] bg-gray-200 dark:bg-gray-700">
          <div
            className="h-full bg-indigo-600 transition-[width] duration-300 motion-reduce:transition-none dark:bg-indigo-400"
            style={{ width: `${(index / words.length) * 100}%` }}
          />
        </div>
      }
    >
      <div className="min-w-0 text-right text-[13px] leading-[17px] text-gray-500 [text-wrap:balance] dark:text-gray-400">
        <div role="status">{tip}</div>
        {!tip && (
          <p data-testid="chapter-numbers" className="whitespace-nowrap tabular-nums">
            {isTyping ? (
              <>
                {/* The first to give way to the buttons on a narrow phone. */}
                <span className="[@media(max-width:374px)]:hidden">
                  <span className="sr-only">{t('speed.time')} </span>
                  {`${formatDuration(time)} · `}
                </span>
                {`${wpm} WPM · `}
                <span className="sr-only">{t('result.accuracy')} </span>
                {`${accuracy}%`}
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
