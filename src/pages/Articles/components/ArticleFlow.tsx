import type { SentenceTyper, TyperWord } from '../../Sentence/SentenceTyper'
import { HEIGHT_OF_CURRENT } from '../../Sentence/components/Flow'
import styles from '../../Sentence/components/Flow.module.css'
import TypedSentence from '../../Sentence/components/TypedSentence'
import type { Article, Results } from '../article'
import { getHeading } from '../article'
import { Kbd } from '@/components/ui/kbd'
import { TEXT_LINK } from '@/components/ui/styles'
import { getByline, needsCredit } from '@/resources/articles'
import type { SentenceMode } from '@/utils/db/sentences'
import classNames from 'classnames'
import type { ReactNode } from 'react'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'

/** More sentences are never in view. A book has thousands. */
const AROUND = 5
const LONG_TEXT = 110

type ArticleFlowProps = {
  typer: SentenceTyper
  article: Article
  /** The sentences to type, by their place in the article. */
  indexes: number[]
  current: number
  /** The sentences whose last letter is typed. */
  typed: ReadonlySet<number>
  results: Results
  mode: SentenceMode
  isTranslationShown: boolean
  /** Whether it is the whole article, and not some sentences of it. */
  isWhole: boolean
  isPaused: boolean
  /** What stands below a typed sentence, beside the key that goes on. */
  renderNote: (line: number) => ReactNode
  onChoose: (line: number) => void
}

/** Like the flow of the sentences, but it can be as long as a book: only the sentences around the current one exist. */
export default function ArticleFlow(props: ArticleFlowProps) {
  const { typer, article, indexes, current, typed, results, mode, isTranslationShown, isWhole, isPaused, renderNote, onChoose } = props
  const portRef = useRef<HTMLDivElement>(null)
  const flowRef = useRef<HTMLDivElement>(null)
  /** Where the sentences were the last time, by their number. */
  const topsRef = useRef(new Map<number, number>())
  const wordsByLine = useMemo(() => {
    const lines: TyperWord[][] = indexes.map(() => [])
    typer.words.forEach((word) => lines[word.line].push(word))
    return lines
  }, [indexes, typer])

  useLayoutEffect(() => {
    const port = portRef.current
    const flow = flowRef.current
    if (!port || !flow) return
    const getTops = () =>
      new Map(Array.from(flow.querySelectorAll<HTMLElement>('[data-line]'), (line) => [Number(line.dataset.line), line.offsetTop]))
    const place = () => {
      const line = flow.querySelector<HTMLElement>(`[data-line="${current}"]`)
      if (!line) return
      const top = port.clientHeight * HEIGHT_OF_CURRENT - line.offsetTop - line.offsetHeight / 2
      flow.style.transform = `translateY(${Math.round(top)}px)`
      topsRef.current = getTops()
    }
    const jump = (transform?: string) => {
      flow.style.transition = 'none'
      if (transform) flow.style.transform = transform
      else place()
      // The browser has to see it before the transition is back.
      flow.getBoundingClientRect()
      flow.style.transition = ''
    }

    // Sentences that came or went above have moved the others. That must not be seen.
    const oldTops = topsRef.current
    const shared = Array.from(getTops()).find(([line]) => oldTops.has(line))
    if (!shared) jump()
    else {
      const [line, top] = shared
      const shift = (oldTops.get(line) ?? top) - top
      if (shift !== 0) jump(`translateY(${new DOMMatrixReadOnly(window.getComputedStyle(flow).transform).m42 + shift}px)`)
      place()
    }

    const observer = new ResizeObserver(place)
    observer.observe(port)
    observer.observe(flow)
    return () => observer.disconnect()
  }, [current])

  const first = Math.max(0, current - AROUND)
  const shown = indexes.slice(first, current + AROUND + 1)
  return (
    <div ref={portRef} className={styles.port}>
      <div ref={flowRef} className={styles.flow}>
        {isWhole && first === 0 && <ArticleTitle article={article} isGone={current > 1} />}
        {shown.map((index, position) => {
          const line = first + position
          const { id, text, zh, paragraph } = article.lines[index]
          const isCurrent = line === current
          const distance = Math.abs(line - current)
          const hasTranslation = zh !== undefined && (isTranslationShown || mode === 'translation')
          return (
            <div
              key={line}
              data-line={line}
              data-testid="sentence"
              data-mode={mode}
              aria-current={isCurrent || undefined}
              className={classNames(
                styles.line,
                isCurrent ? styles.now : { [styles.past]: results.has(id), [styles.far]: distance > 1, [styles.gone]: distance > 4 },
                {
                  [styles.long]: text.length > LONG_TEXT,
                  [styles.bare]: zh === undefined,
                  [styles.paragraph]: isWhole && line > 0 && article.lines[index - 1].paragraph !== paragraph,
                },
              )}
              onClick={isCurrent ? undefined : () => onChoose(line)}
            >
              <TypedSentence
                typer={typer}
                words={wordsByLine[line]}
                targets={article.library?.chapterText?.targets}
                isCurrent={isCurrent}
                isPaused={isPaused}
              />
              {hasTranslation && (
                <p
                  data-testid="translation"
                  className={classNames(styles.translation, {
                    [styles.leading]: mode === 'translation',
                    [styles.secret]: mode === 'dictation' && !typed.has(line),
                  })}
                >
                  {zh}
                </p>
              )}
              <div data-testid="note" className={classNames(styles.note, { [styles.noteShown]: typed.has(line) })}>
                {typed.has(line) && renderNote(line)}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function GoOnKey({ text }: { text: string }) {
  const { t } = useTranslation()
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      <Kbd>{t('sentence.space')}</Kbd>
      <span>{text}</span>
    </span>
  )
}

/** The name of the article and where it is from. A name that is only the first words would say them twice. */
function ArticleTitle({ article, isGone }: { article: Article; isGone: boolean }) {
  const { t, i18n } = useTranslation()
  const heading = getHeading(article)
  if (!heading) return null
  const { library } = article
  return (
    <div className={classNames(styles.title, { [styles.gone]: isGone })}>
      <h1 translate="no" className="text-[17px] font-semibold text-foreground">
        {heading}
      </h1>
      {library && (
        <p className="text-[13px] text-muted-foreground">
          {library.chapterText
            ? `${library.titleZh}${t('common.comma')}${t('chapterText.byAI')}`
            : `${library.titleZh}，${getByline(library, i18n.language === 'en')}`}
          {/* Nobody should take the words for those of a known translation. The end of the article names the license. */}
          {library.authorZh && ` · ${t('article.aiEnglish')}`}
          {!library.authorZh && needsCredit(library) && (
            <>
              {' · '}
              <a
                href={library.licenseUrl}
                target="_blank"
                rel="noreferrer"
                // The keys belong to the text.
                tabIndex={-1}
                data-testid="license"
                className={`underline decoration-gray-300 underline-offset-2 dark:decoration-gray-600 ${TEXT_LINK}`}
              >
                {t('article.license', { name: library.license })}
              </a>
            </>
          )}
        </p>
      )}
    </div>
  )
}
