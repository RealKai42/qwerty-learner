import Board from './Board'
import type { Bank } from './useBank'
import { WordPronunciationIcon } from '@/components/WordPronunciationIcon'
import KeyRow, { RowButton } from '@/components/phone/KeyRow'
import { PHONE_BUTTON, PHONE_PRIMARY_BUTTON } from '@/components/phone/styles'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { useIsPhone } from '@/hooks/useIsPhone'
import useKeySounds from '@/hooks/useKeySounds'
import { useStableCallback } from '@/hooks/useStableCallback'
import Keyboard from '@/pages/Typing/phone/Keyboard'
import { WordTyping } from '@/pages/Typing/phone/WordTyping'
import { allowSound } from '@/pages/Typing/phone/allowSound'
import { usePhoneKeyboard } from '@/pages/Typing/phone/usePhoneKeyboard'
import { keySoundsConfigAtom, pronunciationConfigAtom } from '@/store'
import { addClueResultAtom, clueGuessTierAtom } from '@/store/clueGuessAtom'
import type { Game } from '@/utils/clueGuess/game'
import {
  TIER_STEPS,
  canSubmit,
  changeTier,
  choose,
  countHints,
  eraseLetter,
  getOptions,
  getView,
  startGame,
  submit,
  takeHint,
  toResult,
  typeLetter,
} from '@/utils/clueGuess/game'
import type { Round } from '@/utils/clueGuess/rounds'
import { isKeyForControl, isKeyTaken } from '@/utils/hotkeys'
import { recordClueGuess } from '@/utils/mixpanel'
import { useAtomValue, useSetAtom } from 'jotai'
import type { ReactNode } from 'react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconBackspace from '~icons/tabler/backspace'

/** The keyboard helps the finger to the letter that comes next. Here it must not know any, or it would tell the word. */
const NO_WORD = new WordTyping('', true)

type PlayProps = {
  bank: Bank
  round: Round
  /** The place of the first word that is not played. */
  firstIndex: number
  onIndex: (index: number) => void
  onFinish: () => void
}

export default function Play({ bank, round, firstIndex, onIndex, onFinish }: PlayProps) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const tier = useAtomValue(clueGuessTierAtom)
  const addResult = useSetAtom(addClueResultAtom)
  const [playKeySound, playWrongSound, playCorrectSound] = useKeySounds()
  const [index, setIndex] = useState(firstIndex)
  const [game, setGame] = useState<Game>(() => startGame(bank.get(round.words[index]), tier))
  const scrollRef = useRef<HTMLDivElement>(null)
  const isLast = index + 1 >= round.words.length

  /** Two keys can come before the page is drawn again, so each one goes on from what the one before has left. */
  const gameRef = useRef(game)
  const update = (change: (game: Game) => Game) => {
    const before = gameRef.current
    const after = change(before)
    if (after === before) return
    gameRef.current = after
    setGame(after)
    if (after.result && !before.result) {
      // At once, because nothing can be saved any more when the page is closed.
      const result = toResult(after)
      addResult(round.key, result)
      recordClueGuess(result, round.isDaily)
      if (after.result === 'guessed') playCorrectSound()
    }
    if (after.wrongCount > before.wrongCount) playWrongSound()
  }

  const followTier = useStableCallback(() => update((game) => changeTier(game, tier)))
  useEffect(followTier, [tier, followTier])

  const goOn = () => {
    if (!gameRef.current.result) return
    if (isLast) return onFinish()
    const next = startGame(bank.get(round.words[index + 1]), tier)
    gameRef.current = next
    setGame(next)
    setIndex(index + 1)
    onIndex(index + 1)
  }

  const { nextHint, hasOptions, clues, hasSentence } = getView(game)
  const options = useMemo(() => getOptions(game.question), [game.question])

  // What a hint adds is below the edge of a low screen.
  useLayoutEffect(() => {
    const box = scrollRef.current
    if (box) box.scrollTop = game.result || game.step === 0 ? 0 : box.scrollHeight
  }, [index, game.step, game.result, clues.length, hasSentence])

  const type = (letter: string) => {
    playKeySound()
    update((game) => typeLetter(game, letter))
  }

  const onKeyDown = useStableCallback((event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing || isKeyTaken(event) || isKeyForControl(event)) return
    const { key } = event
    const isLetter = /^[a-z]$/i.test(key)
    if (!isLetter && !/^[1-4]$/.test(key) && !['Enter', ' ', 'Backspace'].includes(key)) return
    // Space would scroll the page, and press a button that was clicked.
    event.preventDefault()
    if (event.repeat && key !== 'Backspace') return
    const { result } = gameRef.current
    if (result) {
      if (key === 'Enter') goOn()
      return
    }
    if (key === 'Enter') update(submit)
    else if (key === ' ') update(takeHint)
    else if (key === 'Backspace') update(eraseLetter)
    else if (!isLetter) update((game) => choose(game, options[Number(key) - 1] ?? ''))
    // The keys on the screen of a phone listen to the letters themselves.
    else if (!isPhone) type(key.toLowerCase())
  })
  useLayoutEffect(() => {
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onKeyDown])

  const hintText = t(`dailyWords.take.${nextHint ?? 'answer'}`)
  const isReady = canSubmit(game)
  const content = (
    <>
      <Dots total={round.words.length} index={index} />
      <Board game={game} />
      <p
        role="status"
        className={`mt-4 min-h-6 text-center text-[15px] phone:mt-2 [@media(max-height:760px)]:mt-2 ${game.result === 'guessed' ? 'text-success' : game.feedback?.kind === 'wrong' || game.feedback?.kind === 'spelling' ? 'text-destructive' : 'text-muted-foreground'}`}
      >
        <Message game={game} />
      </p>
      {game.result && <Answer key={index} game={game} />}
    </>
  )

  if (isPhone) {
    return (
      <>
        <div ref={scrollRef} className="-mx-column flex min-h-0 flex-1 flex-col overflow-y-auto px-column">
          {/* Its top is at the same height for every word, with or without the keys, so that a hint only adds below. */}
          <div className="pt-[max(0px,calc((100svh-640px)*0.4))]">{content}</div>
        </div>
        {game.result ? (
          <PhoneBottom>
            <button type="button" className={PHONE_PRIMARY_BUTTON} onClick={goOn}>
              {t(isLast ? 'dailyWords.showResults' : 'dailyWords.next')}
            </button>
          </PhoneBottom>
        ) : hasOptions ? (
          <PhoneBottom>
            <div role="group" aria-label={t('dailyWords.options')} className="grid grid-cols-2 gap-2.5">
              {options.map((option) => (
                <button
                  key={option}
                  type="button"
                  lang="en"
                  disabled={game.crossed.includes(option)}
                  className={`${PHONE_BUTTON} disabled:line-through`}
                  onClick={() => update((game) => choose(game, option))}
                >
                  {option}
                </button>
              ))}
            </div>
            <div className="mt-1.5 flex justify-center">
              <RowButton onClick={() => update(takeHint)}>{hintText}</RowButton>
            </div>
          </PhoneBottom>
        ) : (
          <PhoneKeys
            onLetter={(letter) => update((game) => typeLetter(game, letter))}
            playKeySound={playKeySound}
            actions={<RowButton onClick={() => update(takeHint)}>{hintText}</RowButton>}
          >
            <div className="flex gap-1.5">
              <RowButton label={t('dailyWords.erase')} onClick={() => update(eraseLetter)}>
                <IconBackspace className="h-5 w-5" />
              </RowButton>
              <RowButton isMain disabled={!isReady} onClick={() => update(submit)}>
                {t('dailyWords.check')}
              </RowButton>
            </div>
          </PhoneKeys>
        )}
      </>
    )
  }

  return (
    <div ref={scrollRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      {/* The top stays where it is, and what a hint adds goes below. The room above leaves enough for the answer. */}
      <div className="mx-auto w-full max-w-[760px] pt-[max(8px,calc((100vh-700px)/2))] pb-2">
        {content}
        {!game.result && hasOptions && (
          <div role="group" aria-label={t('dailyWords.options')} className="mx-auto mt-3 grid max-w-[480px] grid-cols-2 gap-3">
            {options.map((option, place) => (
              <Button
                key={option}
                type="button"
                variant="outline"
                lang="en"
                disabled={game.crossed.includes(option)}
                className="h-12 justify-between text-lg disabled:line-through"
                onClick={(event) => {
                  event.currentTarget.blur()
                  update((game) => choose(game, option))
                }}
              >
                {option}
                <Kbd>{place + 1}</Kbd>
              </Button>
            ))}
          </div>
        )}
        <div className="mt-5 flex justify-center gap-3 [@media(max-height:760px)]:mt-3">
          {game.result ? (
            <Button type="button" size="lg" onClick={goOn} className="gap-2">
              {t(isLast ? 'dailyWords.showResults' : 'dailyWords.next')}
              <Kbd isOnColor>Enter</Kbd>
            </Button>
          ) : (
            <>
              <Button type="button" size="lg" variant="outline" onClick={() => update(takeHint)} className="gap-2">
                {hintText}
                <Kbd>{t('dailyWords.keySpace')}</Kbd>
              </Button>
              {!hasOptions && (
                <Button type="button" size="lg" disabled={!isReady} onClick={() => update(submit)} className="gap-2">
                  {t('dailyWords.check')}
                  <Kbd isOnColor>Enter</Kbd>
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function PhoneBottom({ children }: { children: ReactNode }) {
  return <div className="shrink-0 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">{children}</div>
}

type PhoneKeysProps = {
  onLetter: (letter: string) => void
  playKeySound: () => void
  actions: ReactNode
  children: ReactNode
}

function PhoneKeys({ onLetter, playKeySound, actions, children }: PhoneKeysProps) {
  const { areaRef, layout } = usePhoneKeyboard()
  const { isOpen, isOpenClickSound } = useAtomValue(keySoundsConfigAtom)
  return (
    <div ref={areaRef} className="-mx-column shrink-0 touch-manipulation select-none [-webkit-touch-callout:none]">
      <KeyRow actions={actions} progress={null}>
        {children}
      </KeyRow>
      <Keyboard
        layout={layout}
        getWord={() => NO_WORD}
        onPress={({ letter }) => letter && onLetter(letter)}
        onTouch={() => {
          playKeySound()
          if (isOpen && isOpenClickSound) navigator.vibrate?.(8)
        }}
        onRelease={allowSound}
      />
    </div>
  )
}

function Dots({ total, index }: { total: number; index: number }) {
  const { t } = useTranslation()
  return (
    <div
      role="img"
      aria-label={t('dailyWords.place', { number: index + 1, total })}
      className="mb-5 flex justify-center gap-1.5 phone:mb-3 low:hidden [@media(max-height:760px)]:mb-3"
    >
      {Array.from({ length: total }, (_, place) => (
        <span
          key={place}
          className={`h-1.5 w-7 rounded-full ${place < index ? 'bg-primary' : place === index ? 'bg-brand-line' : 'bg-muted'}`}
        />
      ))}
    </div>
  )
}

function Message({ game }: { game: Game }) {
  const { t, i18n } = useTranslation()
  const { feedback, result, step, tier } = game
  if (result) {
    const count = countHints(game)
    return (
      <>{result === 'missed' ? t('dailyWords.missed') : count === 0 ? t('dailyWords.guessedAtOnce') : t('dailyWords.guessed', { count })}</>
    )
  }
  if (feedback?.kind === 'spelling') return <>{t('dailyWords.spelling', { letters: Array.from(feedback.letters).join(' ') })}</>
  if (feedback) {
    const { word, hint } = feedback
    return (
      <>
        {t(`dailyWords.${feedback.kind}`, { word })}
        {i18n.language === 'zh' ? '' : ' '}
        {hint ? t(`dailyWords.given.${hint}`) : t('dailyWords.tryAgain')}
      </>
    )
  }
  const hint = TIER_STEPS[tier][step].hint
  return <>{hint ? t(`dailyWords.given.${hint}`) : t(`dailyWords.start.${tier}`)}</>
}

/** What there is to learn from the word, once it is known. */
function Answer({ game: { question, tier } }: { game: Game }) {
  const { t } = useTranslation()
  const isAutoPlay = useAtomValue(pronunciationConfigAtom).isOpen
  const { word, meaning, note, clues } = question
  const [before, after] = clues[0][0].split('_')
  const soundWord = useMemo(() => ({ name: word, trans: [], usphone: '', ukphone: '' }), [word])
  return (
    <div className="mt-2 text-center select-text">
      <p className="flex items-center justify-center gap-2 text-lg text-foreground phone:text-[17px]">
        {meaning}
        <WordPronunciationIcon
          word={soundWord}
          lang="en"
          autoPlay={isAutoPlay}
          label={t('common.playPronunciation')}
          className="h-8 w-8 phone:h-11 phone:w-11"
          iconClassName="mx-auto h-5 w-5"
        />
      </p>
      {(tier !== 'hard' || note) && (
        <div className="mx-auto mt-3 max-w-[560px] space-y-1 border-t border-border pt-3 text-[15px] leading-relaxed text-secondary-foreground phone:mt-1 phone:pt-2">
          {tier !== 'hard' && (
            <p>
              <span className="text-muted-foreground">{t('dailyWords.otherUse')}</span>{' '}
              <span lang="en" className="font-medium text-foreground">
                {before}
                <span className="text-brand">{word}</span>
                {after}
              </span>{' '}
              {clues[0][1]}
            </p>
          )}
          {note && <p>{note}</p>}
        </div>
      )}
    </div>
  )
}
