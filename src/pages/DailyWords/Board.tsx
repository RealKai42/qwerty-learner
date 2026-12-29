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

  return (
    <div className={style.board} style={{ '--letters': word.length } as CSSProperties}>
      {/* A new element for each mistake, so that it shakes each time. */}
      <div key={game.wrongCount} className={`relative ${game.wrongCount > 0 ? style.wrong : ''}`}>
        <span aria-hidden className="absolute inset-y-0 left-1/2 w-(--column) -translate-x-1/2 rounded-2xl bg-brand-soft" />
        {clues.map((clue) => (
          <Phrase key={clue[0]} clue={clue} gap={gap} hasTranslation={hasTranslation} />
        ))}
      </div>
      {hasSentence && (
        <p className="mt-5 px-2 text-center text-xl leading-snug text-foreground select-text phone:mt-3 phone:px-0 phone:text-[17px] phone:leading-snug">
          <span lang="en">
            {before}
            <span className="font-semibold whitespace-pre text-brand underline decoration-brand-line decoration-2 underline-offset-4">
              {letters.padEnd(word.length, '\u2002')}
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
      className={`relative grid min-h-[88px] grid-cols-[minmax(0,1fr)_var(--column)_minmax(0,1fr)] items-center select-text ${style.phrase} phone:min-h-[58px] phone:low:min-h-[50px] ${hasTranslation ? 'pb-5' : ''}`}
    >
      <span
        lang="en"
        className="pr-3 text-right text-2xl leading-tight wrap-break-word text-foreground phone:pr-2 phone:text-[17px] phone:leading-tight"
      >
        {before.trim()}
      </span>
      {gap}
      <span
        lang="en"
        className="pl-3 text-2xl leading-tight wrap-break-word text-foreground phone:pl-2 phone:text-[17px] phone:leading-tight"
      >
        {after.trim()}
      </span>
      {hasTranslation && (
        <span className="absolute inset-x-0 bottom-1.5 text-center text-sm leading-4 text-muted-foreground phone:bottom-1 phone:text-[13px]">
          {zh}
        </span>
      )}
    </div>
  )
}

function Gap({ word, letters, givenLength, isOpen }: { word: string; letters: string; givenLength: number; isOpen: boolean }) {
  const { t } = useTranslation()
  return (
    <span className="flex justify-center text-[38px] leading-none font-semibold phone:text-[23px]" data-testid="gap">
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
