import Bottom from './Bottom'
import Face from './Face'
import PhoneKeys from './PhoneKeys'
import type { LastStep } from './useCards'
import { useCards } from './useCards'
import type { LoadedSession } from './useSession'
import { useTypedWord } from './useTypedWord'
import { getPronunciationText } from '@/components/WordPronunciationIcon'
import { RowButton } from '@/components/phone/KeyRow'
import { PHONE_BUTTON, PHONE_PRIMARY_BUTTON } from '@/components/phone/styles'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Progress } from '@/components/ui/progress'
import { useIsPhone } from '@/hooks/useIsPhone'
import { usePreloadPronunciationSound } from '@/hooks/usePronunciation'
import { useStableCallback } from '@/hooks/useStableCallback'
import { isKeyLetter, toPlain } from '@/pages/Typing/phone/WordTyping'
import { isKeyForControl, isKeyTaken } from '@/utils/hotkeys'
import type { CardWord } from '@/utils/memorize'
import { previewDays } from '@/utils/memorize/schedule'
import type { ReactNode } from 'react'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

/** In px, for each press of an arrow key. */
const SCROLL_STEP = 80

type PlayProps = {
  session: LoadedSession
  /** How far the user is, for the line of the title. */
  onProgress: (progress: string) => void
  onFinish: (undo?: LastStep) => void
  /** One more new word, besides these. */
  loadNewWord: (exclude: ReadonlySet<string>) => Promise<CardWord | undefined>
}

export default function Play({ session, onProgress, onFinish, loadNewWord }: PlayProps) {
  const cards = useCards(session, onFinish, loadNewWord)
  const { word, doneCount, total } = cards
  const progress = `${Math.min(total, doneCount + 1)} / ${total}`
  useEffect(() => onProgress(progress), [onProgress, progress])
  // The page loads what comes next.
  if (!word) return null
  return <CardOnShow session={session} cards={cards} word={word} />
}

type CardProps = { session: LoadedSession; cards: ReturnType<typeof useCards>; word: CardWord }

function CardOnShow({ session, cards, word }: CardProps) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const { phase, turn, queue, isRight, doneCount, total, flip, judge, goOn, markKnown, undo } = cards
  const typed = useTypedWord({
    word,
    phase,
    turn,
    onSpelled: cards.noteSpelling,
    onFinish: phase === 'copy' ? cards.finishCopy : cards.finishSpelling,
  })
  const { typing, type, giveUp, playKeySound } = typed
  const isTyping = phase === 'copy' || phase === 'spell'
  const nextWord = queue[1]
  usePreloadPronunciationSound(nextWord && getPronunciationText(nextWord, 'en'), undefined, true)

  const days =
    word.again && word.state ? { forgotten: 0, recalled: word.state.dueDay - session.today } : previewDays(word.state, session.today)
  const inDays = (count: number) => (count === 1 ? t('memorize.tomorrow') : t('memorize.inDays', { count }))

  const scrollRef = useRef<HTMLDivElement>(null)

  /** For the buttons: not for the second click of a double click, which was for the one before. */
  const onClick = (action: () => void) => () => {
    if (!cards.isTooSoon('click')) action()
  }

  const onKeyDown = useStableCallback((event: KeyboardEvent) => {
    if (event.isComposing || isKeyTaken(event) || isKeyForControl(event)) return
    const key = event.key.toLowerCase()
    if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && key === 'z') {
      event.preventDefault()
      if (!event.repeat) undo()
      return
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const isEnter = key === 'enter' || key === ' '
    if (isTyping) {
      // It would scroll the page, or take the focus away from it.
      if (isEnter || key === 'tab') event.preventDefault()
      if (event.repeat) return
      if (key === 'tab') giveUp()
      // The keys on the screen of a phone listen to the letters themselves.
      // The key of the answer pressed twice, or one letter too many at the end of the last word, is no mistake in this one.
      else if (!isPhone && key.length === 1 && isKeyLetter(key)) {
        if (toPlain(key) !== toPlain(typing.text[typing.at] ?? '') && cards.isTooSoon('key')) return
        playKeySound()
        type(key === 'ß' ? key : toPlain(key), performance.now())
      }
      return
    }
    if ((key === 'arrowdown' || key === 'arrowup') && !event.shiftKey) {
      // The back of a word with several meanings can be longer than the window.
      event.preventDefault()
      scrollRef.current?.scrollBy({ top: key === 'arrowdown' ? SCROLL_STEP : -SCROLL_STEP })
      return
    }
    if (!isEnter && !['f', 'j', 'k', 'z'].includes(key)) return
    event.preventDefault()
    if (event.repeat) return
    if (phase === 'spelled') {
      if (isEnter) goOn()
    } else if (key === 'z' || key === 'k') {
      if (cards.isTooSoon('key')) return
      if (key === 'z') undo()
      else markKnown()
    } else if (phase === 'front') {
      if (isEnter) flip()
    } else if (isEnter) {
      // As in Anki. Not for the second press of a double one, which would answer before the user has seen the back.
      if (!cards.isTooSoon('key')) judge(true)
    } else if (key === 'f') judge(false)
    else if (key === 'j') judge(true)
  })
  useLayoutEffect(() => {
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onKeyDown])

  const status =
    // Not over the page, where it would cover the buttons.
    cards.marked && typing.at === 0 && !(phase === 'spell' && typing.isShown)
      ? t('memorize.knownDone', { word: cards.marked })
      : phase === 'copy'
        ? t('memorize.copy')
        : phase === 'spell'
          ? t(typing.isShown ? 'memorize.shown' : 'memorize.spell')
          : phase === 'spelled'
            ? isRight
              ? t('memorize.spelled', { when: inDays(days.recalled) })
              : t('memorize.missed')
            : undefined
  const face = <Face key={turn} word={word} phase={phase} typed={typed} status={status} isRight={isRight} onFlip={onClick(flip)} />

  if (isPhone && isTyping)
    return (
      <PhoneKeys
        typing={typing}
        progress={<Progress label={t('memorize.progress')} value={doneCount} max={total} className="rounded-none" />}
        onPress={(letter, now, isFacing, isTouched) => type(letter, now, { isFacing, isTouched })}
        playKeySound={playKeySound}
        actions={cards.canUndo && <RowButton onClick={onClick(undo)}>{t('memorize.undo')}</RowButton>}
        extra={phase === 'spell' && !typing.isShown && <RowButton onClick={onClick(giveUp)}>{t('memorize.giveUp')}</RowButton>}
      >
        {face}
      </PhoneKeys>
    )

  const buttons: ReactNode =
    phase === 'front' ? (
      <Wide label={t('memorize.flip')} hotkey={t('memorize.keySpace')} onClick={onClick(flip)} />
    ) : phase === 'spelled' ? (
      <Wide label={t('memorize.next')} hotkey={t('memorize.keySpace')} onClick={onClick(goOn)} />
    ) : phase === 'back' ? (
      <div className="grid grid-cols-2 gap-3 phone:gap-2.5">
        <Answer label={t('memorize.forgotten')} detail={t('memorize.againSoon')} hotkey="F" onClick={onClick(() => judge(false))} />
        <Answer label={t('memorize.recalled')} detail={inDays(days.recalled)} hotkey="J" isMain onClick={onClick(() => judge(true))} />
      </div>
    ) : (
      <div className="flex h-10 justify-center">
        {phase === 'spell' && !typing.isShown && (
          <Button type="button" size="lg" variant="outline" onClick={onClick(giveUp)} className="gap-2">
            {t('memorize.giveUp')}
            <Kbd>Tab</Kbd>
          </Button>
        )}
      </div>
    )

  return (
    <>
      <Progress label={t('memorize.progress')} value={doneCount} max={total} className="mt-3 flex-none phone:mt-0" />
      <div
        ref={scrollRef}
        className="-mx-column flex min-h-0 flex-1 flex-col overflow-y-auto scroll-fade px-column not-phone:mx-0 not-phone:px-0"
      >
        {face}
      </div>
      <Bottom>
        {buttons}
        <div className="mt-2 flex h-8 items-center justify-center gap-2 phone:h-11 phone:low:mt-0 phone:low:empty:hidden">
          {cards.canUndo && phase !== 'spelled' && (
            <Quiet label={t('memorize.undo')} hotkey={isTyping ? undefined : 'Z'} onClick={onClick(undo)} />
          )}
          {(phase === 'front' || phase === 'back') && <Quiet label={t('memorize.known')} hotkey="K" onClick={onClick(markKnown)} />}
        </div>
      </Bottom>
    </>
  )
}

type CardButtonProps = { label: string; hotkey?: string; onClick: () => void }

/** The one thing to do next. */
function Wide({ label, hotkey, onClick }: CardButtonProps) {
  const isPhone = useIsPhone()
  if (isPhone)
    return (
      <button type="button" className={`${PHONE_PRIMARY_BUTTON} h-16! low:h-12!`} onClick={onClick}>
        {label}
      </button>
    )
  return (
    <Button type="button" size="lg" onClick={onClick} className="mx-auto h-14 w-full max-w-[312px] gap-2">
      {label}
      <Kbd isOnColor>{hotkey}</Kbd>
    </Button>
  )
}

/** One of the two answers, with what comes of it. */
function Answer({ label, detail, hotkey, isMain = false, onClick }: CardButtonProps & { detail: string; isMain?: boolean }) {
  const isPhone = useIsPhone()
  const text = (
    <span className="flex flex-col items-center gap-0.5 low:gap-0 low:leading-tight">
      <span className="flex items-center gap-2 text-[15px] phone:text-[17px]">
        {label}
        {!isPhone && <Kbd isOnColor={isMain}>{hotkey}</Kbd>}
      </span>
      <span className={`text-xs font-normal phone:text-[13px] ${isMain ? 'opacity-80' : 'text-muted-foreground'}`}>{detail}</span>
    </span>
  )
  if (isPhone)
    return (
      <button type="button" className={`${isMain ? PHONE_PRIMARY_BUTTON : PHONE_BUTTON} h-16! low:h-12!`} onClick={onClick}>
        {text}
      </button>
    )
  return (
    <Button type="button" size="lg" variant={isMain ? 'default' : 'outline'} onClick={onClick} className="h-14">
      {text}
    </Button>
  )
}

/** Something that is seldom needed. */
function Quiet({ label, hotkey, onClick }: CardButtonProps) {
  const isPhone = useIsPhone()
  return (
    <Button type="button" variant="ghost" onClick={onClick} className="gap-1.5 text-muted-foreground">
      {label}
      {!isPhone && hotkey && <Kbd>{hotkey}</Kbd>}
    </Button>
  )
}
