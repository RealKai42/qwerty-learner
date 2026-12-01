import atomForConfig from './atomForConfig'
import { reviewInfoAtom } from './reviewInfoAtom'
import { DISMISS_START_CARD_DATE_KEY, defaultFontSizeConfig } from '@/constants'
import { idDictionaryMap } from '@/resources/dictionary'
import { correctSoundResources, keySoundResources, wrongSoundResources } from '@/resources/soundResource'
import type {
  Dictionary,
  InfoPanelState,
  LoopWordTimesOption,
  MarkdownPracticeInfo,
  PhoneticType,
  PronunciationType,
  WordDictationOpenBy,
  WordDictationType,
} from '@/typings'
import type { ReviewRecord } from '@/utils/db/record'
import { atom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'

export const currentDictIdAtom = atomWithStorage('currentDict', 'cet4')
export const currentDictInfoAtom = atom<Dictionary>((get) => {
  const id = get(currentDictIdAtom)
  let dict = idDictionaryMap[id]
  // 如果 dict 不存在，则返回 cet4. Typing 中会检查 DictId 是否存在，如果不存在则会重置为 cet4
  if (!dict) {
    dict = idDictionaryMap.cet4
  }
  return dict
})

export const currentChapterAtom = atomWithStorage('currentChapter', 0)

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
  isTransRead: false,
  transVolume: 1,
  rate: 1,
})

export const fontSizeConfigAtom = atomForConfig('fontsize', defaultFontSizeConfig)

/** 错词加练：把本次打错的词追加到练习队列末尾（持久化开关） */
export const wrongWordsPracticeConfigAtom = atomForConfig('wrongWordsPracticeConfig', {
  isOpen: false,
})

/** 阅读模式上次选择的 Markdown 列表；0 表示使用默认「阅读生词」 */
export const readingListIdAtom = atomWithStorage('readingListId', 0)

/** 长文本朗读配置（持久化到 localStorage 的 readingConfig） */
export type ReadingConfig = {
  /** 进入句子时是否自动开始朗读第一块 */
  autoRead: boolean
  /** 朗读下一块前是否等待用户输入（跟随输入） */
  followInput: boolean
  /** 语音 URI；空字符串表示按发音设置自动选择 */
  voiceURI: string
  /** 语速 0.6 - 1.4 */
  rate: number
  /** 音量 0 - 1（部分浏览器引擎不支持） */
  volume: number
}

export const readingConfigAtom = atomForConfig<ReadingConfig>('readingConfig', {
  autoRead: true,
  followInput: true,
  voiceURI: '',
  rate: 0.95,
  volume: 1,
})

export const pronunciationIsOpenAtom = atom((get) => get(pronunciationConfigAtom).isOpen)

export const pronunciationIsTransReadAtom = atom((get) => get(pronunciationConfigAtom).isTransRead)

export const randomConfigAtom = atomForConfig('randomConfig', {
  isOpen: false,
})

export const isShowPrevAndNextWordAtom = atomWithStorage('isShowPrevAndNextWord', true)

export const isIgnoreCaseAtom = atomWithStorage('isIgnoreCase', true)

export const isShowAnswerOnHoverAtom = atomWithStorage('isShowAnswerOnHover', true)

export const isTextSelectableAtom = atomWithStorage('isTextSelectable', false)

export const reviewModeInfoAtom = reviewInfoAtom({
  isReviewMode: false,
  reviewRecord: undefined as ReviewRecord | undefined,
})
export const isReviewModeAtom = atom((get) => get(reviewModeInfoAtom).isReviewMode)

// Markdown 单元练习：只持久化词单标识，单元内容从 IndexedDB 读取
export const markdownPracticeAtom = atomWithStorage<MarkdownPracticeInfo | null>('markdownPracticeInfo', null)
export const isMarkdownPracticeAtom = atom(
  (get) => get(markdownPracticeAtom) !== null && !get(isReviewModeAtom) && get(currentChapterAtom) < 0,
)

export const phoneticConfigAtom = atomForConfig('phoneticConfig', {
  isOpen: true,
  type: 'us' as PhoneticType,
})

export const isOpenDarkModeAtom = atomWithStorage('isOpenDarkModeAtom', window.matchMedia('(prefers-color-scheme: dark)').matches)

export const isShowSkipAtom = atom(false)

// 单词列表弹窗是否打开：打开时屏蔽练习页的「按键开始」与全局快捷键
export const isWordListCenterOpenAtom = atom(false)

/** 长文本练习的目标错题本列表；null 表示未指定（Enter 只提示，不写库） */
export const mistakeBookTargetAtom = atomWithStorage<number | null>('mistakeBookTargetListId', null)

/** 单词列表弹窗打开时默认选中的 Tab：0 词库单词 / 1 生词本 / 2 我的词单 */
export const wordListCenterTabAtom = atom(0)

export const isInDevModeAtom = atom(false)

export const infoPanelStateAtom = atom<InfoPanelState>({
  donate: false,
  vsc: false,
  community: false,
  redBook: false,
})

export const wordDictationConfigAtom = atomForConfig('wordDictationConfig', {
  isOpen: false,
  type: 'hideAll' as WordDictationType,
  openBy: 'auto' as WordDictationOpenBy,
})

export const dismissStartCardDateAtom = atomWithStorage<Date | null>(DISMISS_START_CARD_DATE_KEY, null)

// Enhanced version promotion popup state
export const hasSeenEnhancedPromotionAtom = atomWithStorage('hasSeenEnhancedPromotion', false)

// for dev test
//   dismissStartCardDateAtom = atom<Date | null>(new Date())
