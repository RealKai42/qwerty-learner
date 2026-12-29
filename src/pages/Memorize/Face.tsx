import type { Phase } from './useCards'
import { useExampleSound } from './useExampleSound'
import type { useTypedWord } from './useTypedWord'
import Tooltip from '@/components/Tooltip'
import { WordBookButton } from '@/components/WordBookButton'
import type { WordPronunciationIconRef } from '@/components/WordPronunciationIcon'
import { WordPronunciationIcon } from '@/components/WordPronunciationIcon'
import { SoundIcon } from '@/components/WordPronunciationIcon/SoundIcon'
import { useIsLow } from '@/components/phone/useIsLow'
import { useActionHotkey } from '@/hooks/useActionHotkey'
import { useIsPhone } from '@/hooks/useIsPhone'
import { ExampleText, StudyNotesCard, useDictExample, useDictNote } from '@/pages/Typing/components/WordPanel/components/Example'
import Phonetic from '@/pages/Typing/components/WordPanel/components/Phonetic'
import PhoneWord from '@/pages/Typing/phone/PhoneWord'
import { hotkeyConfigAtom, phoneticConfigAtom, pronunciationConfigAtom } from '@/store'
import { useIsInWordBook, useToggleWordBook } from '@/utils/db/word-book'
import type { CardWord } from '@/utils/memorize'
import noop from '@/utils/noop'
import { useAtomValue } from 'jotai'
import { useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'

/** The word is as wide as this at most, on a computer. */
const WIDTH = 640

type FaceProps = {
  word: CardWord
  phase: Phase
  typed: ReturnType<typeof useTypedWord>
  /** What to do, or what came of it. */
  status?: string
  isRight?: boolean
  onFlip: () => void
}

/** One card. The word keeps its place in all phases, and the rest comes below it. */
export default function Face({ word, phase, typed, status, isRight, onFlip }: FaceProps) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const isLow = useIsLow()
  const { typing, version, wrong, shakeCount } = typed
  const { example } = useDictExample(word.dict, word.name)
  const { note } = useDictNote(word.dict, word.name, undefined, true)
  const isPhoneticOpen = useAtomValue(phoneticConfigAtom).isOpen
  const isAutoPlay = useAtomValue(pronunciationConfigAtom).isOpen
  const soundRef = useRef<WordPronunciationIconRef>(null)

  const isFront = phase === 'front'
  const isTyping = phase === 'copy' || phase === 'spell'
  // Its sound or its phonetic would tell the word.
  const isHidden = phase === 'spell' && !typing.isShown
  const isOpen = phase === 'back' || phase === 'spelled'
  const exampleSound = useExampleSound({ text: example?.en, isHidden, isTyping, isOpen, wordRef: soundRef })
  useActionHotkey('pronounce', () => {
    if (isHidden) return
    exampleSound.stop()
    soundRef.current?.play()
  })

  const { hasFailed } = exampleSound
  const exampleButton = example?.en && !isHidden && (
    <span className="inline-block align-middle" onClick={(event) => event.stopPropagation()}>
      <Tooltip
        content={hasFailed ? t('memorize.readExampleFailed') : t('memorize.readExample')}
        hotkey={hasFailed || isTyping ? undefined : 'S'}
        placement="bottom"
      >
        <SoundIcon
          animated={exampleSound.isReading}
          onClick={exampleSound.toggle}
          label={t('memorize.readExample')}
          error={hasFailed ? t('memorize.readExampleFailed') : undefined}
          className="-my-1.5 block h-8 w-8 cursor-pointer text-muted-foreground phone:-my-2.5 phone:h-11 phone:w-11"
          iconClassName="mx-auto h-[18px] w-[18px]"
        />
      </Tooltip>
    </span>
  )

  const isSaved = useIsInWordBook(word, word.language)
  const { dict: id, language, languageCategory } = word
  const source = useMemo(() => ({ id, language, languageCategory }), [id, language, languageCategory])
  const toggleSaved = useToggleWordBook(word, source)
  useActionHotkey('toggleWordBook', (event) => isOpen && !event.repeat && toggleSaved())
  const saveHotkey = useAtomValue(hotkeyConfigAtom).toggleWordBook

  const kind = word.again ? 'again' : word.kind
  return (
    <div
      className={`mx-auto w-full max-w-[640px] flex-1 pb-3 text-center low:flex low:flex-col low:pb-1 ${isTyping && isPhone ? 'pt-1' : 'pt-[clamp(8px,calc((100vh-640px)*0.4),96px)] phone:pt-[clamp(4px,calc((100svh-600px)*0.35),64px)]'}`}
      // On a phone, the whole card is a button. A reader of the screen has the one below it.
      onClick={isPhone && isFront ? onFlip : undefined}
    >
      {/* What to do comes in the same place, so that nothing below it moves. A phone on its side has no room for it. */}
      <p
        role={status ? 'status' : undefined}
        className={`text-[13px] ${phase === 'spelled' ? 'low:mb-0' : 'low:sr-only'} ${status ? 'phone:text-[15px]' : ''} ${isPhone && isTyping && isLow ? 'mb-0' : 'mb-3 phone:mb-2'} ${isRight && phase === 'spelled' ? 'text-success' : 'text-muted-foreground'}`}
      >
        {status ?? t(`memorize.kind.${kind}`)}
      </p>
      {/* The same letters in all phases, so that the word does not move when it is typed. */}
      <div role="heading" aria-level={2} aria-label={isHidden ? undefined : word.name}>
        <PhoneWord
          typing={typing}
          version={version}
          width={isPhone ? Math.min(window.innerWidth, 520) - 16 : WIDTH}
          scale={isPhone && isLow ? 0.75 : 1}
          isPeeking={false}
          wrong={wrong}
          shakeCount={shakeCount}
          onPeek={noop}
        />
      </div>
      {/* On its side, a phone shows the meaning before it. */}
      <div
        className={`mt-1 flex min-h-9 items-center justify-center gap-1.5 phone:min-h-11 low:order-1 low:mt-0 ${isHidden ? 'low:hidden' : ''}`}
      >
        {!isHidden && (
          <>
            {isPhoneticOpen && <Phonetic word={word} />}
            <span
              onClick={(event) => {
                event.stopPropagation()
                exampleSound.stop()
              }}
            >
              <WordPronunciationIcon
                ref={soundRef}
                word={word}
                lang="en"
                autoPlay={isAutoPlay}
                canUsePreloaded
                label={t('common.playPronunciation')}
                className="h-8 w-8 phone:h-11 phone:w-11"
                iconClassName="mx-auto h-5 w-5"
              />
            </span>
            {isOpen && (
              // Space still belongs to the card.
              <span onClick={() => (document.activeElement as HTMLElement | null)?.blur()}>
                <Tooltip content={t(isSaved ? 'wordBook.remove' : 'wordBook.add')} hotkey={saveHotkey} placement="bottom">
                  <WordBookButton isSaved={isSaved} onToggle={toggleSaved} />
                </Tooltip>
              </span>
            )}
          </>
        )}
      </div>
      {!isFront && (
        <div lang="zh-CN" className="mt-3 text-xl leading-relaxed text-foreground phone:mt-2 phone:text-lg low:mt-0 low:text-base">
          {word.trans.map((line, index) => (
            <p key={index}>{line}</p>
          ))}
        </div>
      )}
      {example && (
        <div className="mx-auto mt-4 max-w-[560px] text-lg phone:mt-3 phone:text-[17px] low:phone:mt-1 low:phone:text-base">
          <ExampleText
            example={example}
            word={word.name}
            showTrans={!isFront}
            isWordHidden={isHidden}
            inlineNotes={false}
            action={exampleButton}
          />
        </div>
      )}
      {isOpen && note && (
        <div className="mx-auto w-full max-w-[560px] text-left low:order-2">
          <StudyNotesCard note={note} word={word.name} />
        </div>
      )}
    </div>
  )
}
