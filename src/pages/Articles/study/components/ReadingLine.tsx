import type { Token } from '../analyse'
import { memo } from 'react'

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
  /** Whether the typing begins here. */
  isNext: boolean
  hasCaret: boolean
}

/** A sentence of the article. Every word can be pressed. */
export default memo(function ReadingLine({ id, text, tokens, looks, isNext, hasCaret }: ReadingLineProps) {
  const list = looks.split(',') as WordLook[]
  let end = 0
  return (
    <>
      {isNext && hasCaret && (
        <span aria-hidden data-caret className="mr-[-2px] inline-block h-[1.15em] w-0.5 rounded-full bg-brand align-text-bottom" />
      )}
      <span
        data-line={id}
        data-next={isNext || undefined}
        className={isNext ? 'rounded-sm bg-brand-soft box-decoration-clone py-1 transition-colors' : 'transition-colors'}
      >
        {tokens.map(({ at, text: word }, index) => {
          const gap = text.slice(end, at)
          end = at + word.length
          return (
            <span key={index}>
              {gap}
              <span data-at={at} className={`cursor-pointer rounded-sm hover:bg-accent ${LOOKS[list[index] ?? '']}`}>
                {word}
              </span>
            </span>
          )
        })}
        {text.slice(end)}
      </span>{' '}
    </>
  )
})
