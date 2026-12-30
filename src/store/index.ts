import atomForConfig from './atomForConfig'
import atomWithSafeStorage from './atomWithSafeStorage'
import { customDictsVersionAtom } from './customDictsAtom'
import { readStoredValue } from './readStoredValue'
import { reviewInfoAtom } from './reviewInfoAtom'
import type { PracticeWord } from './wordBookAtom'
import { DAILY_REVIEW_ID, isPracticeListId, toPracticeListDictionary, wordBookPracticeAtom } from './wordBookAtom'
import { defaultFontSizeConfig } from '@/constants'
import { idDictionaryMap } from '@/resources/dictionary'
import { correctSoundResources, keySoundResources, wrongSoundResources } from '@/resources/soundResource'
import type {
  ChapterProgress,
  Dictionary,
  ErrorHandleType,
  InfoPanelState,
  LoopWordTimesOption,
  PhoneticType,
  PronunciationType,
  WordDictationOpenBy,
  WordDictationType,
  WordWithIndex,
} from '@/typings'
import type { ReviewRecord } from '@/utils/db/record'
import { defaultsBeside } from '@/utils/hotkeys'
import { atom } from 'jotai'

// The first render needs the saved place. Otherwise the word of another chapter shows for a moment, and the words
// are set up again when the place arrives, which loses the letters typed until then.
export const currentDictIdAtom = atomWithSafeStorage('currentDict', readStoredValue('currentDict', 'cet4'))
export const currentDictInfoAtom = atom<Dictionary>((get) => {
  const id = get(currentDictIdAtom)
  // A dictionary of the user can change.
  get(customDictsVersionAtom)
  let dict = isPracticeListId(id) ? toPracticeListDictionary(id, get(wordBookPracticeAtom).words) : idDictionaryMap[id]
  // 如果 dict 不存在，则返回 cet4. Typing 中会检查 DictId 是否存在，如果不存在则会重置为 cet4
  if (!dict) {
    dict = idDictionaryMap.cet4
  }
  return dict
})

export const currentChapterAtom = atomWithSafeStorage('currentChapter', readStoredValue('currentChapter', 0))

export const chapterProgressAtom = atomWithSafeStorage<ChapterProgress | null>('chapterProgress', null)

export const loopWordConfigAtom = atomForConfig<{ times: LoopWordTimesOption }>('loopWordConfig', {
  times: 1,
})

export const keySoundsConfigAtom = atomForConfig('keySoundsConfig', {
  isOpen: true,
  isOpenClickSound: true,
  volume: 1,
  resource: keySoundResources[0],
})

export const hintSoundsConfigAtom = atomForConfig('hintSoundsConfig', {
  isOpen: true,
  volume: 1,
  isOpenWrongSound: true,
  isOpenCorrectSound: true,
  wrongResource: wrongSoundResources[0],
  correctResource: correctSoundResources[0],
})

export const pronunciationConfigAtom = atomForConfig('pronunciation', {
  isOpen: true,
  volume: 1,
  type: 'us' as PronunciationType,
  name: '美音',
  isLoop: false,
  /** Whether a hidden word is read aloud when it is its turn. The key and the button for it always work. */
  isAutoPlayInDictation: true,
  /** Whether a word is read aloud again after a mistake in it. */
  isAutoPlayAfterMistake: true,
  isTransRead: false,
  transVolume: 1,
  rate: 1,
})

export const fontSizeConfigAtom = atomForConfig('fontsize', defaultFontSizeConfig)

/** Whether the words are read aloud. While the user listens to them, they are in any case. */
export const pronunciationIsOpenAtom = atom((get) => get(pronunciationConfigAtom).isOpen || get(isListeningAtom))

export const pronunciationIsTransReadAtom = atom((get) => get(pronunciationConfigAtom).isTransRead)

export const randomConfigAtom = atomForConfig('randomConfig', {
  isOpen: false,
})

export const isShowPrevAndNextWordAtom = atomWithSafeStorage('isShowPrevAndNextWord', true)

/** The translation of the word in practice. `activeTransVisibleAtom` is what applies to the current practice. */
export const isTransVisibleAtom = atomWithSafeStorage('isTransVisible', readStoredValue('isTransVisible', true))

/** For a language with letters of its own, the keyboard under the word that shows where they are. */
export const isShowKeyboardAtom = atomWithSafeStorage('isShowKeyboard', readStoredValue('isShowKeyboard', true))

/** The keyboard under the word that shows the next key and its finger. */
export const isShowFingersAtom = atomWithSafeStorage('isShowFingers', readStoredValue('isShowFingers', false))

/** The languages that are typed with the keys of a Latin keyboard. Korean has a keyboard of its own. */
export const canShowFingersAtom = atom((get) =>
  ['en', 'code', 'romaji', 'de', 'fr', 'es', 'it', 'pt', 'id'].includes(get(currentDictInfoAtom).language),
)
export const isShowingFingersAtom = atom((get) => get(isShowFingersAtom) && get(canShowFingersAtom))

/** The German letters that the user has typed on a usual keyboard, and needs no tip for any more. */
export const knownLetterKeysAtom = atomWithSafeStorage<string[]>('knownLetterKeys', readStoredValue<string[]>('knownLetterKeys', []))

/** Someone who has typed a few words with that keyboard knows that no other one has to be set up. */
export const isKeyboardExplainedAtom = atomWithSafeStorage('isKeyboardExplained', readStoredValue('isKeyboardExplained', false))

/** An example sentence under the translation. */
export const isShowExampleAtom = atomWithSafeStorage('isShowExample', readStoredValue('isShowExample', true))

export const isIgnoreCaseAtom = atomWithSafeStorage('isIgnoreCase', readStoredValue('isIgnoreCase', true))

export const isShowAnswerOnHoverAtom = atomWithSafeStorage('isShowAnswerOnHover', true)

// 'clear' starts the word over after a mistake. 'continue' keeps the input for the user to correct.
export const errorHandleConfigAtom = atomForConfig('errorHandleConfig', {
  type: 'clear' as ErrorHandleType,
})

export const wordCompletionPauseConfigAtom = atomForConfig('wordCompletionPauseConfig', {
  isOpen: false,
  /** milliseconds */
  duration: 1000,
  isOpenPronunciation: true,
})

export const hotkeyConfigAtom = atomForConfig('hotkeyConfig', defaultsBeside(readStoredValue('hotkeyConfig', {})))

export const isTextSelectableAtom = atomWithSafeStorage('isTextSelectable', false)

// Display preference only; both spelling systems are always accepted as input.
export const isKunreiShikiEnabledAtom = atomWithSafeStorage('isKunreiShikiEnabled', readStoredValue('isKunreiShikiEnabled', false))

export const reviewModeInfoAtom = reviewInfoAtom({
  isReviewMode: false,
  reviewRecord: undefined as ReviewRecord | undefined,
})
export const isReviewModeAtom = atom((get) => get(reviewModeInfoAtom).isReviewMode)

export const phoneticConfigAtom = atomForConfig('phoneticConfig', {
  isOpen: true,
  type: 'us' as PhoneticType,
})

// `index.html` reads the same value before the app loads. Another first value here would flash.
export const isOpenDarkModeAtom = atomWithSafeStorage(
  'isOpenDarkModeAtom',
  readStoredValue('isOpenDarkModeAtom', window.matchMedia('(prefers-color-scheme: dark)').matches),
)

export const isShowSkipAtom = atom(false)

export const isInDevModeAtom = atom(false)

export const infoPanelStateAtom = atom<InfoPanelState>({
  vsc: false,
  community: false,
  redBook: false,
})

export const wordDictationConfigAtom = atomForConfig('wordDictationConfig', {
  isOpen: false,
  type: 'hideAll' as WordDictationType,
  openBy: 'auto' as WordDictationOpenBy,
})

/**
 * A review has switches of its own: typing a word that is in view does not show that the user remembers it, and without
 * the translation, there is nothing that tells which word is hidden.
 */
export const dailyReviewConfigAtom = atomForConfig('dailyReviewConfig', {
  isDictation: true,
  isTransVisible: true,
})

/**
 * Set while the words that the user missed in a chapter are typed once more. They are typed from memory, and the switches
 * for that and for the translation are not the ones of the chapters. `chapterWords` leads back to the whole chapter.
 */
export const missedPracticeAtom = atom<{ isDictation: boolean; isTransVisible: boolean; chapterWords: WordWithIndex[] } | null>(null)

/**
 * Set while words from earlier are typed after a chapter, see `isAutoReviewAtom`. A change to a switch lasts until the end of
 * them, and the next ones are typed from memory again. `chapterWords` leads back to the whole chapter.
 */
export const chapterReviewAtom = atom<{
  isDictation: boolean
  isTransVisible: boolean
  /** The words with the dictionaries that they came from. */
  words: PracticeWord[]
  /** How many of them were not missed in the chapter itself. */
  earlierCount: number
  chapterWords: WordWithIndex[]
} | null>(null)

/** The languages whose words are read aloud as they are spelled, and typed with letters. */
const LISTENING_LANGUAGES = ['en', 'de', 'fr', 'es', 'it', 'pt', 'ko', 'ru', 'id', 'romaji']

/** The daily review asks for the meaning. A word that is only heard does not show that the user knows it. */
export const canListenAtom = atom(
  (get) =>
    get(currentDictIdAtom) !== DAILY_REVIEW_ID &&
    !get(chapterReviewAtom) &&
    LISTENING_LANGUAGES.includes(get(currentDictInfoAtom).language),
)

/**
 * The choice of the user to spell the words from their sound. It is not a part of `wordDictationConfig`: a version that does not
 * know it would hide the words without the user having asked for that.
 */
export const listeningChoiceAtom = atomWithSafeStorage('isListening', readStoredValue('isListening', false))

/** The dictation as it applies to the current practice. With `isListening`, the word comes from its sound and not from its meaning. */
export const activeDictationConfigAtom = atom(
  (get) => {
    const config = get(wordDictationConfigAtom)
    const review = get(chapterReviewAtom)
    if (review) return { ...config, isOpen: review.isDictation, type: 'hideAll' as WordDictationType, isListening: false }
    const missedPractice = get(missedPracticeAtom)
    // The dictation from the results comes first. It is for one chapter only, and then the user listens again.
    const isFromMemory = missedPractice ? missedPractice.isDictation : !(config.isOpen && config.openBy === 'auto')
    if (get(listeningChoiceAtom) && get(canListenAtom) && isFromMemory) {
      return { ...config, type: 'hideAll' as WordDictationType, isOpen: true, isListening: true }
    }
    const active = { ...config, isListening: false }
    if (missedPractice) return { ...active, isOpen: missedPractice.isDictation }
    return get(currentDictIdAtom) === DAILY_REVIEW_ID ? { ...active, isOpen: get(dailyReviewConfigAtom).isDictation } : active
  },
  (get, set, isOpen: boolean) => {
    const review = get(chapterReviewAtom)
    if (review) {
      set(chapterReviewAtom, { ...review, isDictation: isOpen })
      return
    }
    // The review has a choice of its own.
    if (get(currentDictIdAtom) !== DAILY_REVIEW_ID) set(listeningChoiceAtom, false)
    const missedPractice = get(missedPracticeAtom)
    if (missedPractice) {
      set(missedPracticeAtom, { ...missedPractice, isDictation: isOpen })
      return
    }
    if (get(currentDictIdAtom) === DAILY_REVIEW_ID) set(dailyReviewConfigAtom, (old) => ({ ...old, isDictation: isOpen }))
    else set(wordDictationConfigAtom, (old) => (isOpen ? { ...old, isOpen, openBy: 'user' } : { ...old, isOpen }))
  },
)

/** Whether the user spells the words from their sound. The words are on show, asked for by their meaning, or read aloud: one of the three. */
export const isListeningAtom = atom(
  (get) => get(activeDictationConfigAtom).isListening,
  (get, set, isListening: boolean) => {
    // Without the other one, so that the words are on show once the user has enough of listening.
    set(activeDictationConfigAtom, false)
    set(listeningChoiceAtom, isListening)
    const missedPractice = get(missedPracticeAtom)
    if (isListening && missedPractice) set(missedPracticeAtom, { ...missedPractice, isDictation: true })
  },
)

/** Each hidden letter has a place of its own, which tells how many there are. Without that, a dictation is closer to an exam. */
export const isLetterCountShownAtom = atomWithSafeStorage('isLetterCountShown', readStoredValue('isLetterCountShown', true))

/** Whether the current practice keeps the number of letters to itself. A word that is hidden in part shows where its letters are. */
export const isLetterCountHiddenAtom = atom((get) => {
  const { isOpen, type } = get(activeDictationConfigAtom)
  return isOpen && type === 'hideAll' && !get(isLetterCountShownAtom)
})

/** The translation as it applies to the current practice. */
export const activeTransVisibleAtom = atom(
  (get) => {
    const review = get(chapterReviewAtom)
    if (review) return review.isTransVisible
    const missedPractice = get(missedPracticeAtom)
    if (missedPractice) return missedPractice.isTransVisible
    return get(currentDictIdAtom) === DAILY_REVIEW_ID ? get(dailyReviewConfigAtom).isTransVisible : get(isTransVisibleAtom)
  },
  (get, set, isTransVisible: boolean) => {
    const review = get(chapterReviewAtom)
    const missedPractice = get(missedPracticeAtom)
    if (review) set(chapterReviewAtom, { ...review, isTransVisible })
    else if (missedPractice) set(missedPracticeAtom, { ...missedPractice, isTransVisible })
    else if (get(currentDictIdAtom) === DAILY_REVIEW_ID) set(dailyReviewConfigAtom, (old) => ({ ...old, isTransVisible }))
    else set(isTransVisibleAtom, isTransVisible)
  },
)

export const hasSeenReviewIntroAtom = atomWithSafeStorage('hasSeenReviewIntro', readStoredValue('hasSeenReviewIntro', false))
