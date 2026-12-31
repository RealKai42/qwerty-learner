import type { Token } from '../analyse'
import type { SentenceTyper, TyperWord } from '@/pages/Sentence/SentenceTyper'
import type { ReactNode } from 'react'
import { memo, useCallback, useMemo, useSyncExternalStore } from 'react'

/** How a word looks: learned, maybe new, or as any other. */
export type WordLook = 'learned' | 'marked' | ''

const LOOKS: Record<WordLook, string> = {
  learned: 'font-semibold text-foreground',
  marked: 'underline decoration-brand-line decoration-dotted underline-offset-4',
  '': '',
}

type ReadingLineProps = {
  id: number
  text: string
  tokens: Token[]
  /** One for each token, joined by commas, so that the line is only drawn again when one changes. */
  looks: string
  typer?: SentenceTyper
  /** Its number in the typer. */
  typerLine: number
  isTyped: boolean
}

/** Changes when the sentence has to be drawn again. */
const readVersion = (typer: SentenceTyper | undefined, line: number) =>
  !typer || typer.line !== line ? '' : `${typer.current}/${typer.word.version}/${typer.isLineTyped}/${typer.isDone}`

/** A sentence of the article. Every word can be pressed, and the letters take the color of what is typed. */
export default memo(function ReadingLine({ id, text, tokens, looks, typer, typerLine, isTyped }: ReadingLineProps) {
  const subscribe = useCallback((listener: () => void) => typer?.subscribe(listener) ?? (() => undefined), [typer])
  const version = useSyncExternalStore(subscribe, () => readVersion(typer, typerLine))
  const words = useMemo(() => typer?.words.filter(({ line }) => line === typerLine) ?? [], [typer, typerLine])
  const isCurrent = version !== '' && !typer?.isDone
  const isGreen = isTyped && !(isCurrent && !typer?.isLineTyped)

  /** The class of each letter that is typed, and where the caret is. */
  const letters = useMemo(() => {
    void version
    const colors: string[] = []
    let caret = -1
    if (!typer || !isCurrent) return { colors, caret }
    let from = 0
    words.forEach((word: TyperWord) => {
      const start = text.indexOf(word.text, from)
      from = start + word.text.length
      let at = start
      word.characters.forEach((character, index) => {
        const mark = word.marks[index]
        if (index < word.position && mark !== undefined) colors[at] = mark === 'right' ? 'text-success' : 'text-destructive'
        if (word === typer.word && index === word.position) caret = at
        at += character.length
      })
      if (word === typer.word && word.position >= word.characters.length) caret = at
    })
    return { colors, caret }
  }, [typer, words, text, version, isCurrent])

  /** Letters of the same color are one element. */
  const draw = (from: number, to: number): ReactNode => {
    const { colors, caret } = letters
    if (!isCurrent) return text.slice(from, to)
    const parts: ReactNode[] = []
    for (let start = from; start < to;) {
      let end = start + 1
      while (end < to && colors[end] === colors[start] && end !== caret && start !== caret) end++
      parts.push(
        <span
          key={start}
          data-caret={start === caret || undefined}
          className={`${colors[start] ?? ''} ${start === caret ? 'shadow-[-2px_0_var(--brand)]' : ''}`}
        >
          {text.slice(start, end)}
        </span>,
      )
      start = end
    }
    return parts
  }

  const list = looks.split(',') as WordLook[]
  let end = 0
  return (
    <span data-line={id} className={isGreen ? 'text-success [&_[data-at]]:text-success' : ''}>
      {tokens.map(({ at, text: word }, index) => {
        const gap = draw(end, at)
        end = at + word.length
        return (
          <span key={index}>
            {gap}
            <span data-at={at} className={`cursor-pointer rounded-sm hover:bg-accent ${LOOKS[list[index] ?? '']}`}>
              {draw(at, end)}
            </span>
          </span>
        )
      })}
      {draw(end, text.length)}
      {/* The space after the sentence is typed too. */}
      <span
        data-caret={(isCurrent && letters.caret >= text.length) || undefined}
        className={isCurrent && letters.caret >= text.length ? 'shadow-[-2px_0_var(--brand)]' : ''}
      >
        {' '}
      </span>
    </span>
  )
})
