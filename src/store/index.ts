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

export const pronunciationIsOpenAtom = atom((get) => get(pronunciationConfigAtom).isOpen)

export const pronunciationIsTransReadAtom = atom((get) => get(pronunciationConfigAtom).isTransRead)

export const randomConfigAtom = atomForConfig('randomConfig', {
  isOpen: false,
})

export const isShowPrevAndNextWordAtom = atomWithSafeStorage('isShowPrevAndNextWord', true)

/** The translation of the word in practice. `activeTransVisibleAtom` is what applies to the current practice. */
export const isTransVisibleAtom = atomWithSafeStorage('isTransVisible', readStoredValue('isTransVisible', true))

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

/** The dictation as it applies to the current practice. */
export const activeDictationConfigAtom = atom(
  (get) => {
    const config = get(wordDictationConfigAtom)
    const review = get(chapterReviewAtom)
    if (review) return { ...config, isOpen: review.isDictation, type: 'hideAll' as WordDictationType }
    const missedPractice = get(missedPracticeAtom)
    if (missedPractice) return { ...config, isOpen: missedPractice.isDictation }
    return get(currentDictIdAtom) === DAILY_REVIEW_ID ? { ...config, isOpen: get(dailyReviewConfigAtom).isDictation } : config
  },
  (get, set, isOpen: boolean) => {
    const review = get(chapterReviewAtom)
    if (review) {
      set(chapterReviewAtom, { ...review, isDictation: isOpen })
      return
    }
    const missedPractice = get(missedPracticeAtom)
    if (missedPractice) {
      set(missedPracticeAtom, { ...missedPractice, isDictation: isOpen })
      return
    }
    if (get(currentDictIdAtom) === DAILY_REVIEW_ID) set(dailyReviewConfigAtom, (old) => ({ ...old, isDictation: isOpen }))
    else set(wordDictationConfigAtom, (old) => (isOpen ? { ...old, isOpen, openBy: 'user' } : { ...old, isOpen }))
  },
)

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
