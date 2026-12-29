import style from './board.module.css'
import type { Clue, Game } from '@/utils/clueGuess/game'
import { getLetters, getView } from '@/utils/clueGuess/game'
import type { CSSProperties, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

/** The phrases, one below the other, so that their gaps are in one column. */
export default function Board({ game }: { game: Game }) {
  const { word } = game.question
  const { clues, hasTranslation, hasSentence, given } = getView(game)
  const { sentence } = game.question
  const letters = game.result ? word : getLetters(game)
  const gap = <Gap word={word} letters={letters} givenLength={game.result ? word.length : given.length} isOpen={!game.result} />
  const [before, after] = sentence[0].split('_')
  // Of all phrases, also of those that are still to come, so that the size of the text stays.
  const longest = Math.max(...game.question.clues.flatMap(([en]) => en.split(/[\s_-]+/)).map((part) => part.length))

  return (
    <div className={style.board} style={{ '--letters': word.length, '--longest': longest } as CSSProperties}>
      {/* A new element for each mistake, so that it shakes each time. */}
      <div key={game.wrongCount} className={`relative ${game.wrongCount > 0 ? style.wrong : ''}`}>
        <span aria-hidden className="absolute inset-y-0 left-1/2 w-(--column) -translate-x-1/2 rounded-2xl bg-brand-soft" />
        {clues.map((clue) => (
          <Phrase key={clue[0]} clue={clue} gap={gap} hasTranslation={hasTranslation} />
        ))}
      </div>
      {hasSentence && (
        <p className="mt-5 px-2 text-center text-xl leading-snug text-foreground select-text phone:mt-3 phone:px-0 phone:text-[17px] phone:leading-snug [@media(max-height:760px)]:mt-3">
          <span lang="en">
            {before}
            <span
              className={`font-semibold whitespace-pre text-brand underline decoration-brand-line decoration-2 underline-offset-4 ${game.result ? '' : 'font-mono'}`}
            >
              {letters.padEnd(word.length, '\u00a0')}
            </span>
            {after}
          </span>
          {hasTranslation && <span className="mt-1 block text-sm text-muted-foreground">{sentence[1]}</span>}
        </p>
      )}
    </div>
  )
}

function Phrase({ clue: [en, zh], gap, hasTranslation }: { clue: Clue; gap: ReactNode; hasTranslation: boolean }) {
  const [before, after] = en.split('_')
  return (
    <div
      className={`relative grid min-h-[88px] grid-cols-[minmax(0,1fr)_var(--column)_minmax(0,1fr)] grid-rows-[1fr_auto] items-center select-text ${style.phrase} phone:min-h-[58px] phone:low:min-h-[50px] [@media(max-height:760px)]:min-h-[72px]`}
    >
      <span lang="en" className="pr-3 text-right text-(length:--phrase) leading-tight wrap-break-word text-foreground phone:pr-2">
        {before.trim()}
      </span>
      {gap}
      <span lang="en" className="pl-3 text-(length:--phrase) leading-tight wrap-break-word text-foreground phone:pl-2">
        {after.trim()}
      </span>
      {hasTranslation && (
        // A long one takes two lines. It has to stay on the ground of the gaps.
        <span
          data-testid="clue-translation"
          className="col-start-2 px-1.5 pb-1.5 text-center text-sm leading-4 text-balance text-muted-foreground phone:pb-1 phone:text-[13px] phone:leading-4"
        >
          {zh}
        </span>
      )}
    </div>
  )
}

function Gap({ word, letters, givenLength, isOpen }: { word: string; letters: string; givenLength: number; isOpen: boolean }) {
  const { t } = useTranslation()
  return (
    // Letters of one width, as in the practice. An `l` alone would look like a caret in the font of the page.
    <span className="flex justify-center font-mono text-(length:--letter) leading-none font-semibold" data-testid="gap">
      <span className="sr-only">{isOpen ? `${t('dailyWords.gap', { total: word.length })} ${letters}` : word}</span>
      {Array.from(word, (_, index) => (
        <span
          key={index}
          aria-hidden
          translate="no"
          className={`relative flex h-[1.25em] w-(--slot) items-center justify-center ${isOpen && index < givenLength ? 'text-foreground' : 'text-brand'}`}
        >
          {letters[index]}
          {isOpen && <span className="absolute inset-x-[2.5px] bottom-0 h-0.5 rounded-full bg-brand-line" />}
        </span>
      ))}
    </span>
  )
}
