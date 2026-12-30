import type { Phase } from './useCards'
import { useExampleSound } from './useExampleSound'
import type { useTypedWord } from './useTypedWord'
import ExampleSoundButton from '@/components/ExampleSoundButton'
import Tooltip from '@/components/Tooltip'
import { WordBookButton } from '@/components/WordBookButton'
import type { WordPronunciationIconRef } from '@/components/WordPronunciationIcon'
import { WordPronunciationIcon } from '@/components/WordPronunciationIcon'
import { useIsLow } from '@/components/phone/useIsLow'
import { useActionHotkey } from '@/hooks/useActionHotkey'
import { useIsPhone } from '@/hooks/useIsPhone'
import { ExampleText, StudyNotesCard, useDictExample, useDictNote } from '@/pages/Typing/components/WordPanel/components/Example'
import Phonetic from '@/pages/Typing/components/WordPanel/components/Phonetic'
import PhoneWord from '@/pages/Typing/phone/PhoneWord'
import { hotkeyConfigAtom, isLetterCountShownAtom, phoneticConfigAtom, pronunciationConfigAtom, wordDictationConfigAtom } from '@/store'
import { useIsInWordBook, useToggleWordBook } from '@/utils/db/word-book'
import type { CardWord } from '@/utils/memorize'
import noop from '@/utils/noop'
import { getSensesUrl, sensesFetcher } from '@/utils/wordListFetcher'
import { useAtomValue } from 'jotai'
import { useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import useSWR from 'swr'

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

/** The common meanings of a word, when it has several. The file comes with the front, so that it is there for the back. */
function useSenses(dictId: string, name: string) {
  const { data } = useSWR(getSensesUrl(dictId) ?? null, sensesFetcher, { revalidateOnFocus: false })
  const senses = data?.[name]
  // Every object has a "constructor", also without such a word.
  return Array.isArray(senses) ? senses : undefined
}

/** One card. The word keeps its place in all phases, and the rest comes below it. */
export default function Face({ word, phase, typed, status, isRight, onFlip }: FaceProps) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const isLow = useIsLow()
  const { typing, version, wrong, shakeCount } = typed
  const { example } = useDictExample(word.dict, word.name)
  const senses = useSenses(word.dict, word.name)
  const { note } = useDictNote(word.dict, word.name, undefined, true)
  const isPhoneticOpen = useAtomValue(phoneticConfigAtom).isOpen
  const isAutoPlay = useAtomValue(pronunciationConfigAtom).isOpen
  const soundRef = useRef<WordPronunciationIconRef>(null)

  const isFront = phase === 'front'
  const isLetterCountShown = useAtomValue(isLetterCountShownAtom)
  // With the other ways to hide a word, the switch is on.
  const { type: hiddenType } = useAtomValue(wordDictationConfigAtom)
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

  const exampleButton = example?.en && !isHidden && <ExampleSoundButton sound={exampleSound} hotkey={isTyping ? undefined : 'S'} />

  const isSaved = useIsInWordBook(word, word.language)
  const { dict: id, language, languageCategory } = word
  const source = useMemo(() => ({ id, language, languageCategory }), [id, language, languageCategory])
  const toggleSaved = useToggleWordBook(word, source)
  useActionHotkey('toggleWordBook', (event) => isOpen && !event.repeat && toggleSaved())
  const saveHotkey = useAtomValue(hotkeyConfigAtom).toggleWordBook

  const kind = word.again ? 'again' : word.kind
  return (
    <div
      className={`mx-auto w-full max-w-[640px] flex-1 text-center low:flex low:flex-col ${isTyping && isPhone ? 'pt-1 pb-3 low:pb-1' : 'pt-[clamp(8px,calc((100vh-640px)*0.4),96px)] pb-6 phone:pt-[clamp(4px,calc((100svh-600px)*0.35),64px)]'}`}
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
          isLetterCountHidden={phase === 'spell' && !isLetterCountShown && hiddenType === 'hideAll'}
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
            {isPhoneticOpen && <Phonetic word={word} isEnglish />}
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
      {isOpen && senses && (
        <ul
          aria-label={t('memorize.senses')}
          className="mx-auto mt-4 flex max-w-[560px] flex-col gap-4 text-left text-lg phone:mt-3 phone:gap-3 phone:px-5 phone:text-[17px] low:phone:mt-1 low:phone:px-0 low:phone:text-base"
        >
          {senses.map(({ pos, zh, enZh, ...sentence }) => (
            <li key={sentence.en}>
              <p lang="zh-CN" className="mb-0.5 text-[0.8em] font-medium text-foreground">
                {pos} {zh}
              </p>
              <ExampleText
                example={{ ...sentence, zh: enZh }}
                word={word.name}
                showTrans
                isWordHidden={false}
                inlineNotes={false}
                action={sentence.en === example?.en ? exampleButton : undefined}
              />
            </li>
          ))}
        </ul>
      )}
      {example && !(isOpen && senses) && (
        <div className="mx-auto mt-4 max-w-[560px] text-lg phone:mt-3 phone:px-5 phone:text-[17px] low:phone:mt-1 low:phone:px-0 low:phone:text-base">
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
