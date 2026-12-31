import type { Analysis, Token } from '../analyse'
import CodeRow from './CodeRow'
import type { ArticleLine } from '@/utils/db/articles'
import { memo, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** A whole book takes seconds to draw. The rest comes as the user gets there. */
export const FIRST_LINES = 300

/** How many of the lines to draw, and what goes at the end of them. `needed` is a line that must be there. */
export function useShownLines(total: number, needed = 0) {
  const [count, setCount] = useState(FIRST_LINES)
  const endRef = useRef<HTMLSpanElement>(null)
  const shown = Math.max(count, needed + 1)
  useEffect(() => {
    const end = endRef.current
    if (!end) return
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setCount(shown + FIRST_LINES), {
      root: end.closest('[data-scroll]'),
      rootMargin: '1500px',
    })
    observer.observe(end)
    return () => observer.disconnect()
  }, [shown, total])
  return { shown, end: shown < total && <span ref={endRef} className="block h-10" /> }
}

type ArticleTextProps = {
  analysis: Analysis
  lines: ArticleLine[]
  /** Where the sections begin. */
  starts: number[]
  /** Not when the title of the page is the first line already. */
  isTitleShown: boolean
  chosen: ReadonlySet<string>
  /** The word that the list has led to. */
  lit?: string
  onHover: (key: string | undefined, element: Element) => void
  onPress: (key: string, element: Element) => void
}

const findWord = (event: React.SyntheticEvent) => (event.target as Element).closest('[data-key]')

/** The article with the new words marked. Every word can be pressed. */
export default function ArticleText({ analysis, lines, starts, isTitleShown, chosen, lit, onHover, onPress }: ArticleTextProps) {
  const { t } = useTranslation()
  const { shown, end } = useShownLines(lines.length, lit === undefined ? 0 : analysis.items.get(lit)?.places[0].line)
  return (
    <div
      lang="en"
      translate="no"
      data-testid="study-text"
      className="text-[17px] leading-[1.85] wrap-break-word text-secondary-foreground"
      onPointerOver={(event) => {
        if (event.pointerType !== 'mouse') return
        const word = findWord(event)
        onHover(word?.getAttribute('data-key') ?? undefined, word ?? event.currentTarget)
      }}
      onClick={(event) => {
        const word = findWord(event)
        const key = word?.getAttribute('data-key')
        if (word && key) onPress(key, word)
      }}
    >
      {lines.slice(0, shown).map((line, index) => {
        const section = starts.length > 1 ? starts.indexOf(index) : -1
        const isParagraph = index > (isTitleShown ? 0 : 1) && line.paragraph !== lines[index - 1].paragraph
        const tokens = analysis.tokens[index]
        return (
          <span key={line.id}>
            {section >= 0 ? (
              <span lang="zh-Hans" className={`block pb-1 text-[13px] text-muted-foreground ${index > 0 ? 'pt-6' : ''}`}>
                {t('article.part', { number: section + 1 })}
              </span>
            ) : (
              isParagraph && line.code === undefined && <span className="block h-4" />
            )}
            {index === 0 && !isTitleShown && lines.length > 1 ? null : line.code !== undefined ? (
              <CodeRow line={line} before={lines[index - 1]} after={lines[index + 1]} />
            ) : (
              <Line
                text={line.text}
                tokens={tokens}
                marks={tokens.map(({ key }) => (key !== undefined && chosen.has(key) ? '1' : '0')).join('')}
                lit={tokens.some(({ key }) => key === lit) ? lit : undefined}
              />
            )}{' '}
          </span>
        )
      })}
      {end}
    </div>
  )
}

type LineProps = { text: string; tokens: Token[]; /** 1 for each word that is chosen. */ marks: string; lit?: string }

const Line = memo(function Line({ text, tokens, marks, lit }: LineProps) {
  let end = 0
  return (
    <>
      {tokens.map(({ at, text: word, key }, index) => {
        const gap = text.slice(end, at)
        end = at + word.length
        if (key === undefined) return gap + word
        const look =
          marks[index] === '1'
            ? 'rounded-t-[3px] bg-brand-soft font-medium text-brand-strong shadow-[inset_0_-2px_var(--brand-line)]'
            : 'rounded-sm hover:bg-accent'
        return (
          <span key={index}>
            {gap}
            <span
              data-key={key}
              data-chosen={marks[index] === '1' || undefined}
              className={`cursor-pointer py-0.5 transition-colors ${look} ${lit === key ? 'bg-brand-line!' : ''}`}
            >
              {word}
            </span>
          </span>
        )
      })}
      {text.slice(end)}
    </>
  )
})
