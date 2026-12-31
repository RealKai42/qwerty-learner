import { chooseRandomLetters, isLetterHidden } from '../../../../hiddenLetters'
import { ANSWER_PAUSE, MISTAKES_TO_ANSWER, MISTAKES_TO_MEANING, useLateSound, useListeningRepeat } from '../../../../listening'
import FingerKeyboard from '../FingerKeyboard'
import type { WordUpdateAction } from '../InputHandler'
import InputHandler from '../InputHandler'
import LetterKeyboard from '../LetterKeyboard'
import Phonetic from '../Phonetic'
import KnownWord from './KnownWord'
import Letter from './Letter'
import Notation from './Notation'
import SaveWord from './SaveWord'
import { BELOW_WORD } from './belowWord'
import style from './index.module.css'
import { initialWordState } from './type'
import type { WordState } from './type'
import type { WordPronunciationIconRef } from '@/components/WordPronunciationIcon'
import { WordPronunciationIcon } from '@/components/WordPronunciationIcon'
import { useFadeOnChange } from '@/components/ui/motion'
import { ICON_BUTTON } from '@/components/ui/styles'
import { EXPLICIT_SPACE } from '@/constants'
import { useActionHotkey, useHoldHotkey } from '@/hooks/useActionHotkey'
import useKeySounds from '@/hooks/useKeySounds'
import { useStableCallback } from '@/hooks/useStableCallback'
import { canBeExtraLetter, noteWordEnd, takeExtraLetter } from '@/pages/Typing/extraLetters'
import { useLetterTip } from '@/pages/Typing/letterTip'
import { isRepeatSpacePending } from '@/pages/Typing/repeatSpace'
import { isReviewJustStarted } from '@/pages/Typing/reviewStart'
import { takeShown } from '@/pages/Typing/shownWords'
import { forgetStartClick, isLeftFromStart } from '@/pages/Typing/startClick'
import { CurrentWordContext, TypingDispatchContext, TypingStateActionType } from '@/pages/Typing/store'
import {
  activeDictationConfigAtom,
  chapterReviewAtom,
  currentChapterAtom,
  currentDictInfoAtom,
  errorHandleConfigAtom,
  fontSizeConfigAtom,
  hotkeyConfigAtom,
  isIgnoreCaseAtom,
  isKeyboardExplainedAtom,
  isKunreiShikiEnabledAtom,
  isLetterCountHiddenAtom,
  isShowAnswerOnHoverAtom,
  isShowKeyboardAtom,
  isShowingFingersAtom,
  isTextSelectableAtom,
  phoneticConfigAtom,
  pronunciationConfigAtom,
  pronunciationIsOpenAtom,
  wordCompletionPauseConfigAtom,
} from '@/store'
import type { Word } from '@/typings'
import { getUtcStringForMixpanel, isImeText, straightenQuotes, withoutAccent } from '@/utils'
import { findStress } from '@/utils/cyrillic'
import { takeBackInterruptedWord, useCreateWordRecord, useSaveWordRecord } from '@/utils/db'
import { keepInterruptedWord } from '@/utils/db/interruptedWords'
import type { IWordRecord } from '@/utils/db/record'
import type { WordDraft } from '@/utils/db/wordDraft'
import { createWordDraft } from '@/utils/db/wordDraft'
import {
  ENDING_TIME,
  SHORT_ANSWER_BREAK,
  getAnswerEndings,
  getAnswerSpellings,
  getMoneySign,
  isExamAnswer,
  matchAnswer,
} from '@/utils/examAnswers'
import { getCharToPress } from '@/utils/fingers'
import { keyOfHangul } from '@/utils/hangul'
import { formatHotkey, isControlChosenByKeyboard } from '@/utils/hotkeys'
import { readImePunctuation } from '@/utils/inputMethod'
import { hepburnToKunreiShiki, matchRomajiInput } from '@/utils/kana'
import {
  NO_OPEN_KEYS,
  drawTyped,
  hasLatinAccents,
  hasLetterKeys,
  readLetterKey,
  readRest,
  readRestKey,
  splitLetter,
} from '@/utils/letterKeys'
import { getThinkingTime } from '@/utils/review/slowRecall'
import { hasOwnWriting, isWritingHidden } from '@/utils/writtenWord'
import { useAtom, useAtomValue } from 'jotai'
import type { MutableRefObject } from 'react'
import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useImmer } from 'use-immer'

/** How long a finished word waits for its pronunciation to end, on top of the pause, in milliseconds. */
const MAX_SOUND_WAIT = 3000

/** After a mistake, the fingers go on with the word for a moment. A longer break between two keys ends that, in milliseconds. */
const MAX_RUN_ON_GAP = 350

/** How long a word stays when an accent was left out from memory, in milliseconds. */
const ACCENT_NOTE_TIME = 1200

/** The e of `ue` can follow this late when the ü was the last letter of the word, in milliseconds. */
const SPARE_KEY_TIME = 600

/** In the review after a chapter, a word with this many mistakes is not remembered. Seeing it helps more than guessing on. */
const MAX_REVIEW_MISTAKES = 2

/** The tip about the keyboard on the screen stays for this many words. The first one can be a single letter. */
const WORDS_TO_KNOW_KEYBOARD = 3

let wordsWithKeyboard = 0

/** A word longer than this can also break after its hyphen. */
const LONG_WORD_LENGTH = 20

/** Sentences longer than this use smaller letters, so that they stay within a few lines. */
const LONG_TEXT_LENGTH = 40

/** Each part keeps the space or the hyphen that ends it. */
function splitIntoParts(text: string): { text: string; start: number }[] {
  const parts: { text: string; start: number }[] = []
  let start = 0
  while (start < text.length) {
    const space = text.indexOf(EXPLICIT_SPACE, start)
    let end = space === -1 ? text.length : space + 1
    const hyphen = text.indexOf('-', start + 1)
    if (end - start > LONG_WORD_LENGTH && hyphen !== -1 && hyphen < end - 1) end = hyphen + 1
    parts.push({ text: text.slice(start, end), start })
    start = end
  }
  return parts
}

/** Room for ten letters, whatever the word. The line gets longer once there are more. */
const getLineSize = (fontSize: number) => ({ minWidth: `min(${fontSize * 6 + 32}px, 60vw)`, minHeight: `${fontSize * 1.5}px` })

function getHeadword(word: Word, isKunreiShiki: boolean): string {
  try {
    const headword = word.name.replace(/ /g, EXPLICIT_SPACE).replace(/…/g, '..')
    return isKunreiShiki ? hepburnToKunreiShiki(headword) : headword
  } catch (e) {
    console.error('word.name is not a string', word)
    return ''
  }
}

type WordComponentProps = {
  word: Word
  /** Whether the word comes once more after this time. */
  willRepeat: boolean
  onFinish: () => void
  /** Types a letter in the word on show, which can be another component after the end of a word. */
  typeLetterRef: MutableRefObject<((action: WordUpdateAction) => void) | undefined>
  onMarkedKnown: (word: Word) => void
  /** While the user listens: the meaning may be on show now. Stays the same function. */
  onMeaningDue: (word: Word) => void
  /** The answer of a listening test is known, or there is no other way to it. Stays the same function. */
  onAnswerShown: (word: Word) => void
  keyboardPlace: HTMLElement | null
  /** The keyboard has the numbers and signs too. */
  isFullKeyboard: boolean
}

export default function WordComponent({
  word,
  willRepeat,
  onFinish,
  typeLetterRef,
  onMarkedKnown,
  onMeaningDue,
  onAnswerShown,
  keyboardPlace,
  isFullKeyboard,
}: WordComponentProps) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { practiceId, words, index: wordIndex, isTyping, isFinished: isChapterFinished, startKey } = useContext(CurrentWordContext)!
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const dispatch = useContext(TypingDispatchContext)!
  const phoneticConfig = useAtomValue(phoneticConfigAtom)
  const [wordState, setWordState] = useImmer<WordState>(structuredClone(initialWordState))

  const wordDictationConfig = useAtomValue(activeDictationConfigAtom)
  const isReviewing = useAtomValue(chapterReviewAtom) !== null
  const { isListening } = wordDictationConfig
  const isTextSelectable = useAtomValue(isTextSelectableAtom)
  const currentLanguage = useAtomValue(currentDictInfoAtom).language
  const isAnswer = isExamAnswer(word, currentLanguage)
  // The test takes both cases.
  const isIgnoreCase = useAtomValue(isIgnoreCaseAtom) || isAnswer
  const canCorrectInput = useAtomValue(errorHandleConfigAtom).type === 'continue'
  const ownPauseConfig = useAtomValue(wordCompletionPauseConfigAtom)
  const hasKeys = hasLetterKeys(currentLanguage)
  // A word that was on show at first was not typed from memory, even when dictation is on at its end.
  const wasShownRef = useRef(false)
  /** The letters that were hidden and typed without their accent. The word is right, and they are pointed out at its end. */
  const notedLetters =
    wordState.isFinished && wordDictationConfig.isOpen && !wasShownRef.current
      ? wordState.plainLetters.filter((index) =>
          isLetterHidden(wordDictationConfig.type, wordState.displayWord[index], wordState.randomLetterVisible[index]),
        )
      : []
  const hasNotation = hasOwnWriting(currentLanguage) && Boolean(word.notation)
  const isNotationHidden = wordDictationConfig.isOpen && isWritingHidden(word, currentLanguage, isListening)
  // A word that was only heard is seen with its meaning before the next one is read, and so is a Japanese one that was hidden.
  const answerPauseConfig =
    isListening || isNotationHidden
      ? {
          isOpen: true,
          duration: Math.max(ownPauseConfig.isOpen ? ownPauseConfig.duration : 0, ANSWER_PAUSE),
          isOpenPronunciation: ownPauseConfig.isOpen && ownPauseConfig.isOpenPronunciation,
        }
      : ownPauseConfig
  const completionPauseConfig =
    notedLetters.length > 0
      ? {
          isOpen: true,
          duration: Math.max(answerPauseConfig.isOpen ? answerPauseConfig.duration : 0, ACCENT_NOTE_TIME),
          isOpenPronunciation: answerPauseConfig.isOpen && answerPauseConfig.isOpenPronunciation,
        }
      : answerPauseConfig
  const isShowAnswerOnHover = useAtomValue(isShowAnswerOnHoverAtom)
  const hotkeyConfig = useAtomValue(hotkeyConfigAtom)
  const createWordRecord = useCreateWordRecord()
  const saveWordRecord = useSaveWordRecord()
  // const wordLogUploader = useMixPanelWordLogUploader(state)
  const [playKeySound, playBeepSound, playHintSound] = useKeySounds()
  const pronunciationIsOpen = useAtomValue(pronunciationIsOpenAtom)
  const { isLoop: isLoopPronunciation, isAutoPlayInDictation, isAutoPlayAfterMistake } = useAtomValue(pronunciationConfigAtom)
  const [isHoveringWord, setIsHoveringWord] = useState(false)
  const currentLanguageCategory = useAtomValue(currentDictInfoAtom).languageCategory
  const isKunreiShikiEnabled = useAtomValue(isKunreiShikiEnabledAtom)
  const currentChapter = useAtomValue(currentChapterAtom)
  const isShowingFingers = useAtomValue(isShowingFingersAtom)
  const isLetterCountHidden = useAtomValue(isLetterCountHiddenAtom)
  const { foreignFont } = useAtomValue(fontSizeConfigAtom)

  const [isOftenWrong, setIsOftenWrong] = useState(false)
  const hasLetterKeyboard = currentLanguage === 'ko' || currentLanguage === 'ru'
  const isKeyboardShown = useAtomValue(isShowKeyboardAtom) && hasLetterKeyboard
  const [isKeyboardExplained, setIsKeyboardExplained] = useAtom(isKeyboardExplainedAtom)
  const { getLetterTip, noteLetter, noteMissedLetter } = useLetterTip(currentLanguage)
  const [showImeTip, setShowImeTip] = useState(false)
  const imeTipTimerRef = useRef<number>()
  // These languages are typed in Latin or ASCII. A CJK IME character is noise
  // unless the word itself asks for that character. Chinese and Japanese answers are not in this set.
  const guardImeNoise = ['en', 'romaji', 'code'].includes(currentLanguage) || hasLatinAccents(currentLanguage)

  const showImeTipForAWhile = useCallback(() => {
    setShowImeTip(true)
    window.clearTimeout(imeTipTimerRef.current)
    imeTipTimerRef.current = window.setTimeout(() => setShowImeTip(false), 4000)
  }, [])

  useEffect(() => {
    return () => window.clearTimeout(imeTipTimerRef.current)
  }, [])

  useEffect(() => {
    setIsOftenWrong(false)
    noteMissedLetter(undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word])

  const detailsRef = useFadeOnChange<HTMLDivElement>(word)
  const wordPronunciationIconRef = useRef<WordPronunciationIconRef>(null)
  /** The input length that has been judged. A shorter input means that the user deleted letters. */
  const judgedLengthRef = useRef(0)
  const isPausedOnFinishRef = useRef(false)
  /** Set while the finished word stays on show and practice is running. */
  const finishPauseRef = useRef<(() => void) | null>(null)
  const onFinishRef = useRef(onFinish)
  onFinishRef.current = onFinish
  /** When the word came into view, until its first key. Missing when practice was not running all the time since then. */
  const appearedAtRef = useRef<number>()
  const firstKeyTimeRef = useRef<number>()
  const getDictation = () => (wordDictationConfig.isOpen && !wasShownRef.current ? wordDictationConfig.type : undefined)
  const [silentWord, setSilentWord] = useState<Word>()
  const hasNoSound = silentWord === word
  // The meaning stays, even when the sound comes after all.
  const onSoundFailedChange = useStableCallback((hasFailed: boolean) => {
    if (hasFailed) setSilentWord(word)
  })
  const pendingRecordRef = useRef({
    word,
    createRecord: createWordRecord,
    practiceId,
    wrongCount: 0,
    letterTimeArray: [] as number[],
    letterMistake: {} as WordState['letterMistake'],
    dictation: undefined as IWordRecord['dictation'],
    isListening: false,
    firstKeyTime: undefined as number | undefined,
    saved: false,
    draft: undefined as WordDraft | undefined,
  })
  /** The mistakes in a word that is not finished. */
  const createPendingRecord = useCallback(() => {
    const { word, saved, createRecord, wrongCount, letterTimeArray, letterMistake, dictation, isListening, firstKeyTime } =
      pendingRecordRef.current
    if (saved || wrongCount <= 0) return undefined
    return createRecord({
      word: word.name,
      wrongCount,
      letterTimeArray: letterTimeArray.slice(),
      letterMistake: structuredClone(letterMistake),
      dictation,
      isListening,
      firstKeyTime,
    })
  }, [])
  const savePendingRecord = useCallback(() => {
    const record = createPendingRecord()
    if (!record) return
    const pending = pendingRecordRef.current
    pending.saved = true
    saveWordRecord(record, pending.draft ?? createWordDraft(), pending.practiceId)
  }, [createPendingRecord, saveWordRecord])

  // A refresh or closing the page does not unmount anything. The mistakes are in the database by then, unless it is slow or full.
  useEffect(() => {
    let kept: { record: IWordRecord; draft: WordDraft } | undefined
    const onPageHide = () => {
      const { draft } = pendingRecordRef.current
      const record = draft?.getUnsaved()
      if (!draft || !record) return
      kept = { record, draft }
      keepInterruptedWord(record)
    }
    const onPageShow = () => {
      if (kept) takeBackInterruptedWord(kept.record, kept.draft)
      kept = undefined
    }
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [])

  // From here on, everything that a key changes is a layout effect. It settles before the next key:
  // a later effect would lose or misjudge a letter when the page renders slowly.
  useLayoutEffect(() => {
    const pending = pendingRecordRef.current
    // Two words in a row can have the same name, so the names are not compared.
    if (pending.word !== word) {
      pendingRecordRef.current = {
        word,
        createRecord: createWordRecord,
        practiceId,
        wrongCount: 0,
        letterTimeArray: [],
        letterMistake: {},
        dictation: undefined,
        isListening: false,
        firstKeyTime: undefined,
        saved: false,
        draft: undefined,
      }
      return
    }

    pendingRecordRef.current = {
      word,
      createRecord: pending.createRecord,
      practiceId,
      wrongCount: wordState.wrongCount,
      letterTimeArray: wordState.letterTimeArray,
      letterMistake: wordState.letterMistake,
      dictation: getDictation(),
      isListening: isListening && !hasNoSound,
      firstKeyTime: firstKeyTimeRef.current,
      saved: pending.saved,
      draft: pending.draft,
    }
  })

  // Every mistake is saved at once. A browser can close the page without saving what it writes at that moment.
  useLayoutEffect(() => {
    const record = createPendingRecord()
    if (!record) return
    const pending = pendingRecordRef.current
    pending.draft ??= createWordDraft()
    pending.draft.keep(record)
  }, [wordState.wrongCount, createPendingRecord])

  useLayoutEffect(() => {
    return () => {
      savePendingRecord()
    }
  }, [wordIndex, word, savePendingRecord])

  useLayoutEffect(() => {
    // Skipping the last word finishes the chapter without changing its name.
    if (!isChapterFinished) return
    savePendingRecord()
  }, [isChapterFinished, savePendingRecord])

  useLayoutEffect(() => {
    // run only when word changes
    const headword = getHeadword(word, currentLanguage === 'romaji' && isKunreiShikiEnabled)
    const newWordState = structuredClone(initialWordState)
    newWordState.displayWord = headword
    newWordState.letterStates = new Array(headword.length).fill('normal')
    newWordState.startTime = getUtcStringForMixpanel()
    newWordState.randomLetterVisible = chooseRandomLetters(headword)
    setWordState(newWordState)
  }, [word, setWordState, currentLanguage, isKunreiShikiEnabled])

  const isWaitingForCorrection =
    canCorrectInput &&
    !wordState.isFinished &&
    wordState.displayWord.length > 0 &&
    wordState.inputWord.length >= wordState.displayWord.length &&
    wordState.letterStates.includes('wrong')

  /** What a key means for the letter before, when that one was wrong and has more keys. */
  const readRestOfWrong = useStableCallback((text: string) => {
    const { displayWord, inputWord, keysToPass } = wordState
    return keysToPass > 0 ? readRestKey(displayWord[inputWord.length - 1], text, keysToPass) : 'other'
  })

  /** Another right way to write a hidden answer, with this input. One that is on show is typed as it is. */
  const respellAnswer = (input: string): string | null => {
    if (!isAnswer || !wordDictationConfig.isOpen || (canCorrectInput && wordState.letterStates.includes('wrong'))) return null
    const toText = (text: string) => text.replaceAll(EXPLICIT_SPACE, ' ')
    return matchAnswer(word, toText(input), toText(wordState.displayWord))?.replace(/ /g, EXPLICIT_SPACE) ?? null
  }
  const canFollow = useStableCallback((text: string) => respellAnswer(wordState.inputWord + text) !== null)

  const noteEndings = (typed: string, extraTime = 0) => {
    const texts = getAnswerEndings(word, typed.replaceAll(EXPLICIT_SPACE, ' ')).map((text) => text.toLowerCase())
    endingsRef.current = { texts, time: Date.now() + extraTime, held: '' }
  }

  /** A space or a break after "27 Bridge St" says that nothing more comes. */
  const finishShortAnswer = useStableCallback(() => {
    const { inputWord, displayWord, isFinished, hasWrong } = wordState
    if (isFinished || hasWrong || displayWord[inputWord.length] === EXPLICIT_SPACE || respellAnswer(inputWord) === null) return false
    const typed = displayWord.slice(0, inputWord.length)
    if (!getAnswerSpellings(word).includes(typed.replaceAll(EXPLICIT_SPACE, ' '))) return false
    setWordState((state) => {
      state.displayWord = typed
      state.letterStates = state.letterStates.slice(0, typed.length)
      state.isFinished = true
      state.endTime = getUtcStringForMixpanel()
    })
    // The break was long, and so is the way back to the rest of the word.
    noteEndings(typed, SHORT_ANSWER_BREAK)
    playHintSound()
    return true
  })

  useEffect(() => {
    if (!isAnswer || !isTyping || wordState.inputWord === '') return
    const timer = window.setTimeout(finishShortAnswer, SHORT_ANSWER_BREAK)
    return () => window.clearTimeout(timer)
  }, [finishShortAnswer, isAnswer, isTyping, wordState.inputWord])

  /** The £ of a price that begins with its first digit. */
  const getLeftOutSign = (text: string) => {
    const sign = isAnswer && wordState.inputWord === '' ? getMoneySign(wordState.displayWord) : ''
    return sign && text === wordState.displayWord[1] ? sign : ''
  }

  /** Whether the text is right as the next letter, by the same rules as a typed letter. */
  const isNextLetter = (text: string) => {
    const { displayWord, inputWord, isFinished, hasWrong, letterStates } = wordState
    const expected = displayWord[inputWord.length]
    if (readRestOfWrong(text) !== 'other') return true
    if (isFinished || hasWrong || expected === undefined) return false
    if (getLeftOutSign(text) || respellAnswer(inputWord + text) !== null) return true
    if (currentLanguage === 'romaji' && !letterStates.includes('wrong')) {
      return matchRomajiInput(getHeadword(word, isKunreiShikiEnabled), inputWord + text, isIgnoreCase, word.notation) !== null
    }
    if (hasKeys) return readLetterKey(expected, text, wordState.openKeys, isIgnoreCase).kind !== 'other'
    const isSame = (letter: string) => (isIgnoreCase ? text.toLowerCase() === letter.toLowerCase() : text === letter)
    return isSame(expected) || (currentLanguage === 'en' && isSame(withoutAccent(expected)))
  }

  /** The letter that was typed, but may have been meant for something else: to start practice, or for the word before. Until another letter follows. */
  const startLetterRef = useRef<string>()

  const hearAgain = useStableCallback(() => {
    if (!wordPronunciationIconRef.current?.isPlaying()) wordPronunciationIconRef.current?.play()
  })

  /** A key that can still belong to the word before: the e for an umlaut at its end, or the second n for ん. */
  const spareAtEndRef = useRef({ key: '', time: 0 })

  /** What can still belong to the answer before. It outlives the word. `held` has the letters that were taken for that. */
  const endingsRef = useRef<{ texts: string[]; time: number; held: string }>({ texts: [], time: 0, held: '' })

  /** The keys of the letter that were right before the mistake on show: the ㅎ and ㅏ of 한, or the o of œ. */
  const rightKeysRef = useRef(0)

  const noteFirstKey = () => {
    if (appearedAtRef.current === undefined) return
    firstKeyTimeRef.current = Math.round(performance.now() - appearedAtRef.current)
    appearedAtRef.current = undefined
  }

  const addLetters = useStableCallback((text: string) => {
    const at = wordState.inputWord.length
    const rest = readRestOfWrong(text)
    if (rest !== 'other') {
      playKeySound()
      if (rest === 'right') dispatch({ type: TypingStateActionType.REPORT_CORRECT_WORD })
      setWordState((state) => {
        state.keysToPass -= 1
      })
      return
    }
    if (!hasKeys) {
      const sign = getLeftOutSign(text)
      setWordState((state) => {
        state.inputWord = state.inputWord + sign + text
        if (!sign) return
        state.letterStates[0] = 'correct'
        state.letterTimeArray.push(Date.now())
      })
      return
    }
    const reading = readLetterKey(wordState.displayWord[at], text, wordState.openKeys, isIgnoreCase)
    if (reading.kind === 'other') rightKeysRef.current = wordState.openKeys.typed.length
    if (reading.kind === 'half' || reading.kind === 'spare') playKeySound()
    if (reading.kind === 'half') {
      noteFirstKey()
      // Every key counts, as on a phone. The last one of the letter does below.
      dispatch({ type: TypingStateActionType.REPORT_CORRECT_WORD })
    }
    if (reading.kind === 'letter') noteLetter(reading.letter)
    if (reading.kind === 'other' && !isRunningOnRef.current && isLetterGiven(at)) noteMissedLetter(wordState.displayWord[at])
    setWordState((state) => {
      state.openKeys = reading.open
      state.keysToPass = 0
      // Whoever writes the e as well knows the accent.
      if (reading.kind === 'spare' && state.letterStates[at - 1] !== 'wrong') state.plainLetters.pop()
      if (reading.kind === 'other') {
        state.inputWord = state.inputWord + text
        if (canCorrectInput) {
          const { keysToPass, open } = readRest(wordState.displayWord[at] ?? '', wordState.openKeys)
          state.keysToPass = keysToPass
          state.openKeys = open
        }
      }
      if (reading.kind === 'letter') {
        state.inputWord = state.inputWord + reading.letter
        if (reading.isPlain) state.plainLetters.push(at)
      }
    })
    if (reading.kind === 'letter' && reading.open.spare && at === wordState.displayWord.length - 1) {
      spareAtEndRef.current = { key: 'e', time: Date.now() }
    }
  })

  const updateInput = useCallback(
    (updateAction: WordUpdateAction) => {
      switch (updateAction.type) {
        case 'add':
          // The key that restarted the chapter is not the first letter.
          if (updateAction.value === ' ' && isRepeatSpacePending()) {
            updateAction.event.preventDefault()
            return
          }

          if (wordState.isFinished) {
            // The word is on show before the next one. Space moves on at once.
            if (updateAction.value === ' ') {
              updateAction.event.preventDefault()
              finishPauseRef.current?.()
            }
            return
          }

          if (updateAction.value === ' ' && finishShortAnswer()) {
            updateAction.event.preventDefault()
            return
          }

          if (
            isListening &&
            updateAction.value === ' ' &&
            wordState.displayWord[wordState.inputWord.length] !== EXPLICIT_SPACE &&
            !canFollow(EXPLICIT_SPACE)
          ) {
            updateAction.event.preventDefault()
            hearAgain()
            return
          }

          if (wordState.hasWrong) return
          // A full word with a mistake waits for Backspace.
          if (isWaitingForCorrection && (updateAction.value === ' ' || readRestOfWrong(updateAction.value) === 'other')) {
            if (updateAction.value === ' ') updateAction.event.preventDefault()
            playBeepSound()
            return
          }

          // Many end a word with a space, as in any text. It belongs to the word before, and is no mistake in this one. Neither is one
          // that skips the pause of the word before a moment too late.
          if (updateAction.value === ' ' && wordState.inputWord.length === 0 && wordState.displayWord[0] !== EXPLICIT_SPACE) {
            updateAction.event.preventDefault()
            return
          }

          if (updateAction.value === ' ') {
            updateAction.event.preventDefault()
            setWordState((state) => {
              state.openKeys = NO_OPEN_KEYS
              state.keysToPass = 0
              state.inputWord = state.inputWord + EXPLICIT_SPACE
            })
          } else {
            addLetters(updateAction.value)
          }
          break

        case 'delete':
          if (!canCorrectInput || wordState.isFinished) return

          setWordState((state) => {
            const { typed } = state.openKeys
            state.openKeys = { typed: typed.slice(0, -1), spare: '' }
            state.keysToPass = 0
            if (typed.length > 0 || state.inputWord.length === 0) return
            state.inputWord = state.inputWord.slice(0, -updateAction.length)
            const start = state.inputWord.length
            state.letterStates = state.letterStates.map((letterState, index) => (index < start ? letterState : 'normal'))
            state.letterTimeArray = state.letterTimeArray.slice(0, start)
            state.plainLetters = state.plainLetters.filter((index) => index < start)
          })
          break

        default:
          console.warn('unknown update type', updateAction)
      }
    },
    [
      addLetters,
      canCorrectInput,
      canFollow,
      finishShortAnswer,
      hearAgain,
      isListening,
      isWaitingForCorrection,
      playBeepSound,
      readRestOfWrong,
      wordState.hasWrong,
      wordState.isFinished,
      wordState.inputWord.length,
      wordState.displayWord,
      setWordState,
    ],
  )

  const handleUpdateInput = useCallback(
    (action: WordUpdateAction) => {
      if (action.type !== 'add' || !guardImeNoise) {
        updateInput(action)
        return
      }

      // Curly quotes still complete don't / it's. Other IME text is not a mistake.
      const text = straightenQuotes(action.value)
      const marks = [wordState.displayWord[wordState.inputWord.length], ...Array.from(isAnswer ? ':./,$' : '').filter(canFollow)]
      const value = marks.map((mark) => readImePunctuation(text, mark)).find(Boolean) ?? text
      if (isImeText(value)) {
        const start = wordState.inputWord.length
        const expected = wordState.displayWord.slice(start, start + value.length)
        const same = isIgnoreCase ? expected.toLowerCase() === value.toLowerCase() : expected === value
        if (!same) {
          showImeTipForAWhile()
          return
        }
      }

      setShowImeTip(false)
      updateInput(value === action.value ? action : { ...action, value })
    },
    [canFollow, guardImeNoise, isAnswer, isIgnoreCase, showImeTipForAWhile, updateInput, wordState.displayWord, wordState.inputWord.length],
  )

  const lastKeyTimeRef = useRef(0)
  /** Set from a mistake to the first break. The keys until then were meant for the letters after the mistake. */
  const isRunningOnRef = useRef(false)
  useLayoutEffect(() => {
    isRunningOnRef.current = false
    startLetterRef.current = undefined
  }, [word])

  /** Whether a letter ends the time that the finished word is on show. A user who listens has to hear the next word first. */
  const canTypeOn = !isListening && !ownPauseConfig.isOpen && (willRepeat || wordIndex < words.length - 1)
  /** A second n for ん can be one. The e of `ue` for ü always belongs to the word before. */
  const isFirstOfNext = (letter: string) =>
    isNotationHidden && canTypeOn && (willRepeat ? word : words[wordIndex + 1])?.name[0].toLowerCase() === letter.toLowerCase()

  const startsWithInput = (input: string) => word.name.toLowerCase().startsWith(input.toLowerCase())

  /** The answer is right, and its writer goes on with the rest of a longer spelling. */
  const takeEnding = ({ value, event }: Extract<WordUpdateAction, { type: 'add' }>) => {
    const { texts, time, held } = endingsRef.current
    const rest = texts.filter((text) => text[0] === value.toLowerCase()).map((text) => text.slice(1))
    if (rest.length === 0 || Date.now() - time > ENDING_TIME) {
      endingsRef.current = { texts: [], time: 0, held: '' }
      const isOfThisWord = isAnswer ? respellAnswer(held + value) !== null : startsWithInput(held + value)
      if (held === '' || wordState.isFinished || !isOfThisWord) return false
      // They were the first letters of this word.
      for (const letter of held) flushSync(() => typeLetterRef.current?.({ type: 'add', value: letter, event }))
      typeLetterRef.current?.({ type: 'add', value, event })
      return true
    }
    // Space also goes on to the next word.
    endingsRef.current = { texts: rest, time: Date.now(), held: value === ' ' ? held : held + value }
    if (value === ' ') return false
    event.preventDefault()
    return true
  }

  const typeLetter = useStableCallback((action: WordUpdateAction) => {
    if (action.type === 'add') {
      if (endingsRef.current.texts.length > 0 && (wordState.isFinished || wordState.inputWord === '') && takeEnding(action)) return
      const now = Date.now()
      if (now - lastKeyTimeRef.current > MAX_RUN_ON_GAP) isRunningOnRef.current = false
      lastKeyTimeRef.current = now
      if (isReviewing && wordIndex === 0 && wordState.inputWord.length === 0 && isReviewJustStarted() && !isNextLetter(action.value)) {
        action.event.preventDefault()
        return
      }
      if (isLetterCountHidden && isWaitingForFirstKey && !isNextLetter(action.value) && takeExtraLetter(word, action.event.timeStamp)) {
        action.event.preventDefault()
        return
      }
    }
    if (
      action.type === 'add' &&
      action.value.toLowerCase() === spareAtEndRef.current.key &&
      Date.now() - spareAtEndRef.current.time < SPARE_KEY_TIME &&
      (wordState.isFinished ? !(canTypeOn && isFirstOfNext(action.value)) : wordState.inputWord.length === 0 && !isNextLetter(action.value))
    ) {
      spareAtEndRef.current = { key: '', time: 0 }
      if (wordState.isFinished) {
        setWordState((state) => {
          state.plainLetters.pop()
        })
      }
      return
    }
    // Who types on does not wait. The letter is the first one of the next word.
    if (action.type === 'add' && action.value !== ' ' && wordState.isFinished && canTypeOn && finishPauseRef.current) {
      flushSync(finishPauseRef.current)
      typeLetterRef.current?.(action)
      return
    }
    const startLetter = startLetterRef.current
    startLetterRef.current = undefined
    if (action.type === 'add' && startLetter !== undefined && action.value === startLetter) {
      // The key was only meant to start, and now the word is typed from its first letter.
      if (!isNextLetter(action.value)) return
      startLetterRef.current = startLetter
    }
    // The s of `cats` for `cat` can also be the first letter of the next word, which is then typed from its beginning.
    if (action.type === 'add' && isLetterCountHidden && isWaitingForFirstKey && canBeExtraLetter(word, action.event.timeStamp))
      startLetterRef.current = action.value
    handleUpdateInput(action)
  })
  useLayoutEffect(() => {
    typeLetterRef.current = typeLetter
  }, [typeLetterRef, typeLetter])

  // "Press any key" is often answered with the word itself. Losing its first letter would make the second one a mistake.
  const wasTypingRef = useRef(isTyping)
  useLayoutEffect(() => {
    const isStarting = isTyping && !wasTypingRef.current
    wasTypingRef.current = isTyping
    if (!isStarting) return
    startLetterRef.current = undefined
    if (!startKey || startKey === ' ') return
    // The word has not been heard yet.
    if (isListening && wordState.inputWord.length === 0) return
    const text = straightenQuotes(startKey)
    const letter = readImePunctuation(text, wordState.displayWord[wordState.inputWord.length]) ?? text
    if (!isNextLetter(letter)) return
    startLetterRef.current = startKey
    addLetters(letter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTyping])

  const handleHoverWord = useCallback((checked: boolean) => {
    setIsHoveringWord(checked)
  }, [])

  // In dictation, a word that needs a look at the answer is not remembered.
  const isPeekedRef = useRef(false)
  useLayoutEffect(() => {
    isPeekedRef.current = false
  }, [word])
  useLayoutEffect(() => {
    if (isHoveringWord && isShowAnswerOnHover && wordDictationConfig.isOpen && isTyping && !wordState.isFinished) {
      isPeekedRef.current = true
    }
  }, [word, isHoveringWord, isShowAnswerOnHover, wordDictationConfig.isOpen, isTyping, wordState.isFinished])

  useLayoutEffect(() => {
    wasShownRef.current = false
  }, [word])
  useLayoutEffect(() => {
    if (!wordDictationConfig.isOpen && isTyping && !wordState.isFinished) wasShownRef.current = true
  }, [word, wordDictationConfig.isOpen, isTyping, wordState.isFinished])

  useLayoutEffect(() => {
    appearedAtRef.current = isTyping ? performance.now() : undefined
    firstKeyTimeRef.current = undefined
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word])
  useLayoutEffect(() => {
    if (!isTyping) appearedAtRef.current = undefined
  }, [isTyping])

  // The time of a pause is not typing time.
  const pausedAtRef = useRef<number>()
  useLayoutEffect(() => {
    if (!isTyping) {
      pausedAtRef.current = Date.now()
      return
    }
    if (pausedAtRef.current === undefined) return
    const pause = Date.now() - pausedAtRef.current
    pausedAtRef.current = undefined
    setWordState((state) => {
      state.letterTimeArray = state.letterTimeArray.map((time) => time + pause)
    })
  }, [isTyping, setWordState])

  useHoldHotkey('peek', handleHoverWord, () => isTyping || (wordDictationConfig.isOpen && !isControlChosenByKeyboard()))
  useActionHotkey('pronounce', () => {
    if (isTyping) wordPronunciationIconRef.current?.play()
  })

  const canAutoPlay = isTyping && (isListening || isAutoPlayInDictation || !wordDictationConfig.isOpen)
  const readAfterMistake = useStableCallback(() => {
    if (canAutoPlay && (isListening || isAutoPlayAfterMistake)) wordPronunciationIconRef.current?.playAgain()
  })

  // The user begins to listen in the middle of the practice: from the first letter, and with the sound.
  const couldPlayRef = useRef(canAutoPlay)
  const wasListeningRef = useRef(isListening)
  useEffect(() => {
    const isBeginning = isListening && !wasListeningRef.current
    const couldPlay = couldPlayRef.current
    wasListeningRef.current = isListening
    couldPlayRef.current = canAutoPlay
    if (!isBeginning) return
    if (!wordState.isFinished) {
      setWordState((state) => {
        state.inputWord = ''
        state.openKeys = NO_OPEN_KEYS
        state.keysToPass = 0
        state.plainLetters = []
        state.letterStates = state.letterStates.map(() => 'normal')
        state.letterTimeArray = []
        state.hasWrong = false
      })
    }
    // Otherwise the icon reads it by itself.
    if (couldPlay) wordPronunciationIconRef.current?.play()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isListening, canAutoPlay])

  /** The letter that is typed in part. */
  const halfAt = wordState.openKeys.typed.length > 0 ? wordState.inputWord.length : -1
  const isWaitingForFirstKey =
    isTyping && wordState.inputWord.length === 0 && halfAt < 0 && wordState.wrongCount === 0 && !wordState.isFinished
  useLateSound(word, {
    isWaiting: isListening && canAutoPlay && !hasNoSound,
    isLoaded: () => wordPronunciationIconRef.current?.isLoaded() ?? false,
    onLate: () => setSilentWord(word),
  })
  useListeningRepeat(word, {
    isWaiting: isListening && isWaitingForFirstKey,
    isPlaying: () => wordPronunciationIconRef.current?.isPlaying() ?? false,
    playAgain: () => wordPronunciationIconRef.current?.playAgain() ?? false,
  })

  const isMeaningDue = isListening && (wordState.wrongCount >= MISTAKES_TO_MEANING || wordState.isFinished || hasNoSound)
  const seenWordRef = useRef<Word>()
  useLayoutEffect(() => {
    // Right after a switch, the state is still the one of the word before.
    const isStateOld = seenWordRef.current !== word
    seenWordRef.current = word
    if (isMeaningDue && !isStateOld) onMeaningDue(word)
  }, [isMeaningDue, onMeaningDue, word, wordState])

  const isAnswerDue = isListening && wordState.wrongCount >= MISTAKES_TO_ANSWER
  useLayoutEffect(() => {
    if (isAnswerDue) isPeekedRef.current = true
  }, [isAnswerDue])

  const isAnswerShown =
    isAnswerDue ||
    wordState.isFinished ||
    (isShowAnswerOnHover && isHoveringWord) ||
    (isReviewing && wordState.wrongCount >= MAX_REVIEW_MISTAKES)
  const isReadingDue = isAnswer && (isAnswerShown || hasNoSound)
  useLayoutEffect(() => {
    if (isReadingDue) onAnswerShown(word)
  }, [isReadingDue, onAnswerShown, word])
  /** Whether the user may know the letter, also when it is not on show. */
  const isLetterGiven = useCallback(
    (index: number) => {
      if (wordState.letterStates[index] === 'correct' || (isShowAnswerOnHover && isHoveringWord)) return true

      if (!wordDictationConfig.isOpen || isAnswerDue || (isReviewing && wordState.wrongCount >= MAX_REVIEW_MISTAKES)) return true
      return !isLetterHidden(wordDictationConfig.type, wordState.displayWord[index], wordState.randomLetterVisible[index])
    },
    [
      isAnswerDue,
      isHoveringWord,
      isReviewing,
      isShowAnswerOnHover,
      wordDictationConfig.isOpen,
      wordDictationConfig.type,
      wordState.displayWord,
      wordState.letterStates,
      wordState.randomLetterVisible,
      wordState.wrongCount,
    ],
  )

  /** Only what is typed is on show, on a line that does not tell how long the word is. */
  const isOnLine = isLetterCountHidden && !isAnswerShown
  const getLetterVisible = (index: number) => isOnLine || isLetterGiven(index)
  /** From memory, a Korean syllable grows as it does in any text field. */
  const drawnTyped = halfAt >= 0 && !isLetterGiven(halfAt) ? drawTyped(wordState.openKeys.typed) : ''
  const drawnWord = isOnLine
    ? wordState.inputWord.replace(/[^]/g, (typed, index: number) =>
        wordState.letterStates[index] === 'wrong' ? typed : (wordState.displayWord[index] ?? ''),
      ) + drawnTyped
    : wordState.displayWord

  useLayoutEffect(() => {
    const inputLength = wordState.inputWord.length
    const isDeleting = inputLength < judgedLengthRef.current
    judgedLengthRef.current = inputLength
    if (isDeleting) return

    /**
     * TODO: 当用户输入错误时，会报错
     * Cannot update a component (`App`) while rendering a different component (`WordComponent`). To locate the bad setState() call inside `WordComponent`, follow the stack trace as described in https://reactjs.org/link/setstate-in-render
     * 目前不影响生产环境，猜测是因为开发环境下 react 会两次调用 useEffect 从而展示了这个 warning
     * 但这终究是一个 bug，需要修复
     */
    if (wordState.hasWrong || inputLength === 0 || wordState.displayWord.length === 0) {
      return
    }

    noteFirstKey()

    const inputChar = wordState.inputWord[inputLength - 1]
    const correctChar = wordState.displayWord[inputLength - 1]
    let isEqual = false
    if (inputChar != undefined && correctChar != undefined) {
      const isSame = (expected: string) => (isIgnoreCase ? inputChar.toLowerCase() === expected.toLowerCase() : inputChar === expected)
      isEqual = isSame(correctChar) || (currentLanguage === 'en' && isSame(withoutAccent(correctChar)))
    }

    const hasMistakeBefore = canCorrectInput && wordState.letterStates.slice(0, inputLength - 1).includes('wrong')
    // After a mistake the input is no longer valid romaji, so the next letters are compared one by one.
    // Match against the word itself. The displayed word follows the spelling typed so far.
    const matchedSpelling =
      currentLanguage === 'romaji' && !hasMistakeBefore
        ? matchRomajiInput(getHeadword(word, isKunreiShikiEnabled), wordState.inputWord, isIgnoreCase, word.notation)
        : respellAnswer(wordState.inputWord)
    if (currentLanguage === 'romaji' && !hasMistakeBefore) isEqual = matchedSpelling !== null
    else if (matchedSpelling !== null) isEqual = true
    const displayWord = matchedSpelling ?? wordState.displayWord

    if (isEqual) {
      // 输入正确时
      setWordState((state) => {
        if (matchedSpelling !== null) {
          state.displayWord = matchedSpelling
          state.letterStates = matchedSpelling.split('').map((_, index) => (index < inputLength ? 'correct' : 'normal'))
          while (state.randomLetterVisible.length < matchedSpelling.length) {
            state.randomLetterVisible.push(Math.random() > 0.4)
          }
        }
        state.letterTimeArray.push(Date.now())
        state.correctCount += 1
      })

      if (inputLength >= displayWord.length && !hasMistakeBefore) {
        // 完成输入时
        setWordState((state) => {
          state.letterStates[inputLength - 1] = 'correct'
          state.isFinished = true
          state.endTime = getUtcStringForMixpanel()
        })
        if (isAnswer) noteEndings(displayWord)
        else if (matchedSpelling?.endsWith('n')) spareAtEndRef.current = { key: 'n', time: Date.now() }
        playHintSound()
      } else {
        setWordState((state) => {
          state.letterStates[inputLength - 1] = 'correct'
        })
        playKeySound()
      }

      dispatch({ type: TypingStateActionType.REPORT_CORRECT_WORD })
    } else {
      // 出错时
      playBeepSound()
      // The input stays. The other mistakes until it is right again are not read.
      if (canCorrectInput && !hasMistakeBefore) readAfterMistake()
      // A left out letter makes the next ones wrong too, and only the first of them is the mistake. When the word starts over,
      // the letters that were on their way are wrong from its first letter on.
      // Romaji can be longer or shorter than in the dictionary up to here, and is the same from here on.
      const wrongLetter =
        hasMistakeBefore ||
        isRunningOnRef.current ||
        (isAnswer && wordState.displayWord.replaceAll(EXPLICIT_SPACE, ' ') !== word.name) ||
        (wordState.hasMadeInputWrong && !canCorrectInput && inputLength === 1)
          ? undefined
          : inputLength - 1 + getHeadword(word, currentLanguage === 'romaji' && isKunreiShikiEnabled).length - wordState.displayWord.length
      isRunningOnRef.current = !canCorrectInput
      setWordState((state) => {
        state.letterStates[inputLength - 1] = 'wrong'
        state.hasMadeInputWrong = true
        state.wrongCount += 1
        if (canCorrectInput) {
          state.letterTimeArray.push(Date.now())
        } else {
          state.hasWrong = true
          state.letterTimeArray = []
        }

        if (state.letterMistake[inputLength - 1]) {
          state.letterMistake[inputLength - 1].push(inputChar)
        } else {
          state.letterMistake[inputLength - 1] = [inputChar]
        }

        // Only the new mistake: the chapter adds it to the ones it already has.
        dispatch({
          type: TypingStateActionType.REPORT_WRONG_WORD,
          payload: { letterMistake: { [inputLength - 1]: [inputChar] }, wrongLetter },
        })
      })

      if (currentChapter === 0 && wordIndex === 0 && wordState.wrongCount >= 3) {
        setIsOftenWrong(true)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wordState.inputWord])

  useEffect(() => {
    if (wordState.hasWrong) {
      const timer = setTimeout(() => {
        setWordState((state) => {
          state.inputWord = ''
          state.openKeys = NO_OPEN_KEYS
          state.keysToPass = 0
          state.plainLetters = []
          // An answer goes back to its own spelling.
          if (isAnswer) state.displayWord = getHeadword(word, false)
          state.letterStates = new Array(state.displayWord.length).fill('normal')
          state.hasWrong = false
        })
        readAfterMistake()
      }, 300)

      return () => {
        clearTimeout(timer)
      }
    }
  }, [wordState.hasWrong, setWordState, readAfterMistake, isAnswer, word])

  useLayoutEffect(() => {
    if (!wordState.isFinished) return

    // From memory, no key is lit and the tip does not show.
    if (isKeyboardShown && !isKeyboardExplained && !wordDictationConfig.isOpen) {
      wordsWithKeyboard++
      if (wordsWithKeyboard >= WORDS_TO_KNOW_KEYBOARD) setIsKeyboardExplained(true)
    }
    noteWordEnd(word)
    dispatch({ type: TypingStateActionType.SET_IS_SAVING_RECORD, payload: true })
    const pending = pendingRecordRef.current
    if (!pending.saved) {
      pending.saved = true
      const isPeeked = takeShown(word, pending.practiceId) || isPeekedRef.current
      if (isPeeked) dispatch({ type: TypingStateActionType.REPORT_PEEKED_WORD })
      const record = pending.createRecord({
        word: word.name,
        wrongCount: wordState.wrongCount,
        letterTimeArray: wordState.letterTimeArray,
        letterMistake: wordState.letterMistake,
        isPeeked,
        dictation: getDictation(),
        isListening: isListening && !hasNoSound,
        firstKeyTime: firstKeyTimeRef.current,
      })
      const thinkingTime = getThinkingTime(record)
      if (thinkingTime !== undefined) dispatch({ type: TypingStateActionType.REPORT_THINKING_TIME, time: thinkingTime })
      saveWordRecord(record, pending.draft ?? createWordDraft(), pending.practiceId)
    }
    if (!completionPauseConfig.isOpen) {
      onFinish()
      return
    }

    isPausedOnFinishRef.current = true
    dispatch({ type: TypingStateActionType.SET_IS_WORD_ON_SHOW, payload: true, willRepeat })
    if (completionPauseConfig.isOpenPronunciation) wordPronunciationIconRef.current?.play()
    return () => {
      isPausedOnFinishRef.current = false
      dispatch({ type: TypingStateActionType.SET_IS_WORD_ON_SHOW, payload: false })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wordState.isFinished])

  useEffect(() => {
    // The word stays while practice is paused, and the wait starts over when practice continues.
    if (!wordState.isFinished || !isPausedOnFinishRef.current || !isTyping) return

    let timer = 0
    const finish = () => {
      finishPauseRef.current = null
      window.clearTimeout(timer)
      onFinishRef.current()
    }
    const canWaitForSound = completionPauseConfig.isOpenPronunciation && !isLoopPronunciation
    const deadline = Date.now() + completionPauseConfig.duration + MAX_SOUND_WAIT
    const finishAfterSound = () => {
      // The next word would cut the pronunciation off.
      if (canWaitForSound && wordPronunciationIconRef.current?.isPlaying() && Date.now() < deadline) {
        timer = window.setTimeout(finishAfterSound, 100)
        return
      }
      finish()
    }
    timer = window.setTimeout(finishAfterSound, completionPauseConfig.duration)
    finishPauseRef.current = finish
    return () => {
      finishPauseRef.current = null
      window.clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wordState.isFinished, isTyping])

  useEffect(() => {
    if (wordState.wrongCount >= 4) {
      dispatch({ type: TypingStateActionType.SET_IS_SKIP, payload: true })
    }
  }, [wordState.wrongCount, dispatch])

  const getLetterState = (index: number) => {
    if (notedLetters.includes(index)) return 'noted'
    if (index === halfAt && (getLetterVisible(index) || drawnTyped)) return 'half'
    return wordState.letterStates[index]
  }

  /** For the keyboard under the word. A hidden letter is not given away there either. */
  const getNextKey = () => {
    const { keysToPass } = wordState
    const typedCount = wordState.inputWord.length
    // A mistake is on show for a moment before the word starts over. The right key stays until then.
    const isMistakeOnShow = !canCorrectInput && wordState.letterStates[typedCount - 1] === 'wrong'
    const at = typedCount - (keysToPass > 0 || isMistakeOnShow ? 1 : 0)
    const letter = wordState.displayWord[at]
    if (letter === undefined || wordState.isFinished || !isLetterGiven(at)) return undefined
    if (letter === EXPLICIT_SPACE) return ' '
    const letters = splitLetter(letter)
    let lettersTyped = wordState.openKeys.typed.length
    if (keysToPass > 0) lettersTyped = letters.length - keysToPass
    else if (isMistakeOnShow) lettersTyped = hasKeys ? rightKeysRef.current : 0
    if (isShowingFingers) return getCharToPress(letter, lettersTyped, isIgnoreCase)
    return keyOfHangul(letters[lettersTyped] ?? '') ?? letter.toLowerCase()
  }

  const stress = currentLanguage === 'ru' ? findStress(word.notation) : []
  const letterTip = getLetterTip(wordState.displayWord, isLetterGiven, wordState.isFinished)
  const nextKey = hasLetterKeyboard ? getNextKey() : undefined
  let hint = ''
  if (isWaitingForCorrection) hint = t('practice.correctMistake')
  else if (showImeTip) hint = t('practice.imeTip')
  else if (notedLetters.length > 0) {
    hint = t('practice.accentNote', { letters: Array.from(new Set(notedLetters.map((index) => wordState.displayWord[index]))).join(' ') })
  } else if (isListening && hasNoSound) hint = t('listening.noSound')
  else if (isAnswerDue && !wordState.isFinished) hint = t('listening.answer')
  else if (letterTip) hint = letterTip
  else if (isKeyboardShown && !isKeyboardExplained && nextKey) hint = t('practice.keyboardTip')
  // An input method does not change what the keys of these languages mean.
  else if (isOftenWrong && !hasKeys && !wordState.isFinished) hint = t('practice.wrongRepeatedly')
  else if (isListening && wordIndex === 0 && !isMeaningDue) {
    hint = hotkeyConfig.peek ? t('listening.tip', { key: formatHotkey(hotkeyConfig.peek) }) : t('listening.tipWithoutHotkey')
  }

  return (
    <>
      <InputHandler updateInput={typeLetter} onImeText={showImeTipForAWhile} />
      <div
        lang={currentLanguageCategory !== 'code' ? currentLanguageCategory : 'en'}
        className="flex flex-col items-center justify-center pt-4 pb-1 [@media(max-height:680px)]:group-data-keyboard/keyboard:pt-1"
      >
        {hasNotation && (
          <div className={isNotationHidden && !isAnswerShown ? 'invisible' : undefined}>
            <Notation notation={word.notation ?? ''} />
          </div>
        )}
        <div
          data-keep-clear
          className={`tooltip-info relative w-fit bg-transparent p-0 leading-normal shadow-none dark:bg-transparent ${
            wordDictationConfig.isOpen && isShowAnswerOnHover ? 'tooltip' : ''
          }`}
          data-tip={hotkeyConfig.peek ? t('practice.showWord', { key: formatHotkey(hotkeyConfig.peek) }) : t('practice.showWordOnHover')}
        >
          <div
            onMouseEnter={(event) => !isLeftFromStart(event) && handleHoverWord(true)}
            onMouseLeave={() => {
              forgetStartClick()
              handleHoverWord(false)
            }}
            className={`flex flex-wrap items-center ${isTextSelectable && 'select-all'} ${isOnLine ? style.line : 'justify-center'} ${
              wordState.hasWrong ? style.wrong : ''
            }`}
            // The answer takes the same place, so that it does not move away from the pointer that asks for it.
            style={isLetterCountHidden ? getLineSize(foreignFont) : undefined}
          >
            {splitIntoParts(drawnWord).map(({ text, start }) => (
              // A sentence breaks between its words. One word that is wider than the page breaks inside.
              <span key={start} className="inline-flex max-w-full flex-wrap">
                {text.split('').map((letter, offset) => {
                  const index = start + offset
                  return (
                    <Letter
                      key={`${index}-${letter}`}
                      letter={(index === halfAt && drawnTyped) || letter}
                      syllable={letter}
                      visible={getLetterVisible(index) || (index === halfAt && drawnTyped !== '')}
                      state={getLetterState(index)}
                      isStressed={stress.includes(index)}
                      isSmall={drawnWord.length > LONG_TEXT_LENGTH}
                    />
                  )
                })}
              </span>
            ))}
          </div>
        </div>
        <div ref={detailsRef} className="flex min-h-8 items-center justify-center gap-1.5">
          {/* The phonetic gives away much of the spelling. */}
          {phoneticConfig.isOpen && (!isListening || isMeaningDue || isHoveringWord) && (
            <Phonetic word={word} wordSize={drawnWord.length > LONG_TEXT_LENGTH ? undefined : foreignFont} />
          )}
          {pronunciationIsOpen && (
            <WordPronunciationIcon
              word={word}
              lang={currentLanguage}
              autoPlay={canAutoPlay}
              canUsePreloaded
              isPaused={!isTyping}
              onFailedChange={onSoundFailedChange}
              ref={wordPronunciationIconRef}
              label={t('common.playPronunciation')}
              tooltip={t('common.playPronunciation')}
              hotkey={hotkeyConfig.pronounce}
              tooltipPlace={BELOW_WORD}
              className={ICON_BUTTON}
              iconClassName="h-[18px] w-[18px]"
            />
          )}
          <SaveWord word={word} isTyping={isTyping} />
          <KnownWord word={word} isTyping={isTyping} onMarked={onMarkedKnown} />
        </div>
      </div>
      {hasLetterKeyboard &&
        keyboardPlace &&
        createPortal(<LetterKeyboard language={currentLanguage} nextKey={nextKey} hint={hint} />, keyboardPlace)}
      {isShowingFingers &&
        keyboardPlace &&
        createPortal(
          <FingerKeyboard
            nextChar={getNextKey()}
            note={
              wordDictationConfig.isOpen && !wordState.isFinished
                ? t(isListening ? 'fingerKeyboard.listening' : 'fingerKeyboard.dictation')
                : ''
            }
            isFull={isFullKeyboard}
          />,
          keyboardPlace,
        )}
      {hint && !isKeyboardShown && (
        // Placed below the translation by the word panel, so that the word does not move. In a low window, the keyboard is there.
        <p
          role="status"
          className={`absolute top-full left-1/2 mt-3 w-max max-w-[calc(100vw-4rem)] -translate-x-1/2 text-center text-sm text-muted-foreground [@media(max-height:800px)]:group-data-keyboard/keyboard:top-auto [@media(max-height:800px)]:group-data-keyboard/keyboard:max-xl:max-w-85 ${
            // The reading over a character reaches above its line.
            hasNotation
              ? '[@media(max-height:800px)]:group-data-keyboard/keyboard:bottom-[calc(100%+10px)]'
              : '[@media(max-height:800px)]:group-data-keyboard/keyboard:bottom-[calc(100%-8px)]'
          }`}
        >
          {hint}
        </p>
      )}
    </>
  )
}
