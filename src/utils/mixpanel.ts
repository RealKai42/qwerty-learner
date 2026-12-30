import type { TypingState } from '@/pages/Typing/store/type'
import {
  currentChapterAtom,
  currentDictInfoAtom,
  isListeningAtom,
  isOpenDarkModeAtom,
  keySoundsConfigAtom,
  phoneticConfigAtom,
  pronunciationConfigAtom,
  randomConfigAtom,
  wordDictationConfigAtom,
} from '@/store'
import { isAutoReviewAtom } from '@/store/autoReviewAtom'
import type { InfoPanelType } from '@/typings'
import type { PronunciationType } from '@/typings'
import type { WordResult } from '@/utils/clueGuess/game'
import { isCustomDictId } from '@/utils/db/custom-dict-db'
import { atom, useAtomValue } from 'jotai'
import mixpanel from 'mixpanel-browser'
import { useCallback } from 'react'

export type openInfoPanelLocation = 'footer' | 'resultScreen'
export function recordOpenInfoPanelAction(type: InfoPanelType, location: openInfoPanelLocation) {
  const props = {
    type,
    location,
  }
  mixpanel.track('openInfoPanel', props)
}

export type shareType = 'open' | 'download' | 'copy' | 'share'
/** `style` is which of the share pictures was saved or copied. */
export function recordShareAction(type: shareType, style?: string) {
  mixpanel.track('share', style ? { type, style } : { type })
}

/** How many missed words of a chapter are practiced once more. It never names a word or a dictionary. */
export function recordMissedPracticeAction(total: number) {
  mixpanel.track('missed-practice', { total })
}

/** The words from earlier after a chapter: how many there were, and how many were typed and remembered. It never names a word. */
export function recordChapterReview(counts: { total: number; typed: number; recalled: number }) {
  mixpanel.track('chapter-review', counts)
}

/** `isInReview`: turned off in the middle of the words from earlier. */
export function recordAutoReviewSwitch(isOpen: boolean, source: 'header' | 'phone' | 'results' | 'settings', isInReview = false) {
  mixpanel.track('auto-review', { isOpen, source, isInReview })
}

/**
 * A group of sentences, or an article, is typed to the end. Only that it happened: not which one, and not how well. The
 * address of the page is sent with every event, and has the id of the article, so it is cut.
 */
export function recordFinishedText(type: 'sentences' | 'article') {
  mixpanel.track(type === 'article' ? 'Article' : 'Sentences', { $current_url: window.location.origin + window.location.pathname })
}

/** The text of a chapter is opened from the results, or typed to its end. As above, not which one. */
export function recordChapterText(action: 'open' | 'finish') {
  mixpanel.track('chapter-text', { action, $current_url: window.location.origin + window.location.pathname })
}

/**
 * One word of the daily words is over: which question, how much help it took, and whether it was guessed. The questions are
 * the same for everyone, and this shows which of them are too hard. It never says who plays.
 */
export function recordClueGuess({ word, isGuessed, hints, tier }: WordResult, isDaily: boolean) {
  mixpanel.track('clue-guess', {
    question: word,
    isGuessed,
    // The clue at which the word was guessed or given up, from 1.
    step: hints + 1,
    tier,
    isDaily,
    $current_url: window.location.origin + window.location.pathname,
  })
}

export type analysisType = 'open'
export function recordAnalysisAction(type: analysisType) {
  const props = {
    type,
  }

  mixpanel.track('analysis', props)
}

export type errorBookType = 'open' | 'detail'
export function recordErrorBookAction(type: errorBookType) {
  const props = {
    type,
  }

  mixpanel.track('error-book', props)
}

export type DonationSource = 'invite' | 'footer' | 'header' | 'resultScreen' | 'about' | 'yearReview'
export type DonationEvent = {
  action:
    | 'show'
    | 'amount'
    | 'confirm'
    | 'close'
    | 'mute'
    | 'save-card'
    | 'open-card'
    | 'open-alipay'
    | 'copy-link'
    // Only on a phone: the page with the code for WeChat, the code on its way to the photos, and back on the page.
    | 'open-wechat'
    | 'save-code'
    | 'return'
  source: DonationSource
  /** The moment of the invitation, such as words:1000. It never names a word, a dictionary or an article. */
  scene?: string
  amount?: number | 'custom'
  /** The amount was preselected and the user kept it. */
  isDefaultAmount?: boolean
  isSupporter: boolean
  /** How the dialog explained the need. None for supporters. */
  reason?: string
}

export function recordDonationAction(event: DonationEvent) {
  mixpanel.track('donation', event)
}

/**
 * mixpanel 单词和章节统计事件
 */
export type ModeInfo = {
  modeDictation: boolean
  modeListening: boolean
  modeDark: boolean
  modeShuffle: boolean

  enabledKeyboardSound: boolean
  enabledPhotonicsSymbol: boolean
  enabledSingleWordLoop: boolean

  pronunciationAuto: boolean
  pronunciationOption: PronunciationType | 'none'
}

export type WordLogUpload = ModeInfo & {
  headword: string
  timeStart: string
  timeEnd: string
  countInput: number
  countCorrect: number
  countTypo: number
  order: number
  chapter: string
  wordlist: string
}

export type ChapterLogUpload = ModeInfo & {
  chapter: string
  wordlist: string
  timeEnd: string
  duration: number
  countInput: number
  countCorrect: number
  countTypo: number
  modeAutoReview: boolean
}

const reportedDictNameAtom = atom((get) => {
  const { id, name } = get(currentDictInfoAtom)
  return isCustomDictId(id) ? 'custom' : name
})

export function useMixPanelWordLogUploader(typingState: TypingState) {
  const currentChapter = useAtomValue(currentChapterAtom)
  // The name of a dictionary of the user is theirs, and stays in this browser.
  const dictName = useAtomValue(reportedDictNameAtom)
  const isDarkMode = useAtomValue(isOpenDarkModeAtom)
  const keySoundsConfig = useAtomValue(keySoundsConfigAtom)
  const phoneticConfig = useAtomValue(phoneticConfigAtom)
  const pronunciationConfig = useAtomValue(pronunciationConfigAtom)
  const randomConfig = useAtomValue(randomConfigAtom)
  const wordDictationConfig = useAtomValue(wordDictationConfigAtom)
  const isListening = useAtomValue(isListeningAtom)

  const wordLogUploader = useCallback(
    (wordLog: { headword: string; timeStart: string; timeEnd: string; countInput: number; countCorrect: number; countTypo: number }) => {
      const props: WordLogUpload = {
        ...wordLog,
        order: typingState.chapterData.index + 1,
        chapter: (currentChapter + 1).toString(),
        wordlist: dictName,
        modeDictation: wordDictationConfig.isOpen,
        modeListening: isListening,
        modeDark: isDarkMode,
        modeShuffle: randomConfig.isOpen,
        enabledKeyboardSound: keySoundsConfig.isOpen,
        enabledPhotonicsSymbol: phoneticConfig.isOpen,
        enabledSingleWordLoop: typingState.isLoopSingleWord,
        pronunciationAuto: pronunciationConfig.isOpen,
        pronunciationOption: pronunciationConfig.isOpen === false ? 'none' : pronunciationConfig.type,
      }
      mixpanel.track('Word', props)
    },
    [
      typingState,
      currentChapter,
      dictName,
      isDarkMode,
      keySoundsConfig.isOpen,
      phoneticConfig.isOpen,
      pronunciationConfig.isOpen,
      pronunciationConfig.type,
      randomConfig.isOpen,
      wordDictationConfig.isOpen,
      isListening,
    ],
  )

  return wordLogUploader
}

export function useMixPanelChapterLogUploader(typingState: TypingState) {
  const currentChapter = useAtomValue(currentChapterAtom)
  // The name of a dictionary of the user is theirs, and stays in this browser.
  const dictName = useAtomValue(reportedDictNameAtom)
  const isDarkMode = useAtomValue(isOpenDarkModeAtom)
  const keySoundsConfig = useAtomValue(keySoundsConfigAtom)
  const phoneticConfig = useAtomValue(phoneticConfigAtom)
  const pronunciationConfig = useAtomValue(pronunciationConfigAtom)
  const randomConfig = useAtomValue(randomConfigAtom)
  const wordDictationConfig = useAtomValue(wordDictationConfigAtom)
  const isAutoReview = useAtomValue(isAutoReviewAtom)
  const isListening = useAtomValue(isListeningAtom)

  const chapterLogUploader = useCallback(() => {
    const props: ChapterLogUpload = {
      timeEnd: getUtcStringForMixpanel(),
      duration: typingState.timerData.time,
      countInput: typingState.chapterData.correctCount + typingState.chapterData.wrongCount,
      countTypo: typingState.chapterData.wrongCount,
      countCorrect: typingState.chapterData.correctCount,
      chapter: (currentChapter + 1).toString(),
      wordlist: dictName,
      modeDictation: wordDictationConfig.isOpen,
      modeListening: isListening,
      modeDark: isDarkMode,
      modeAutoReview: isAutoReview,
      modeShuffle: randomConfig.isOpen,
      enabledKeyboardSound: keySoundsConfig.isOpen,
      enabledPhotonicsSymbol: phoneticConfig.isOpen,
      enabledSingleWordLoop: typingState.isLoopSingleWord,
      pronunciationAuto: pronunciationConfig.isOpen,
      pronunciationOption: pronunciationConfig.isOpen === false ? 'none' : pronunciationConfig.type,
    }
    mixpanel.track('Chapter', props)
  }, [
    typingState,
    currentChapter,
    dictName,
    isDarkMode,
    isAutoReview,
    keySoundsConfig.isOpen,
    phoneticConfig.isOpen,
    pronunciationConfig.isOpen,
    pronunciationConfig.type,
    randomConfig.isOpen,
    wordDictationConfig.isOpen,
    isListening,
  ])
  return chapterLogUploader
}

export function recordDataAction({
  type,
  size,
  wordCount,
  chapterCount,
}: {
  type: 'export' | 'import'
  size: number
  wordCount: number
  chapterCount: number
}) {
  const props = {
    type,
    size,
    wordCount,
    chapterCount,
  }

  mixpanel.track('dataAction', props)
}

export function getUtcStringForMixpanel() {
  const now = new Date()
  const isoString = now.toISOString()
  const utcString = isoString.substring(0, 19).replace('T', ' ')

  return utcString
}
