import atomForConfig from './atomForConfig'
import { reviewInfoAtom } from './reviewInfoAtom'
import { DISMISS_START_CARD_DATE_KEY, defaultFontSizeConfig } from '@/constants'
import type { TranslationSource } from '@/core/translation/lookup'
import { idDictionaryMap } from '@/resources/dictionary'
import { correctSoundResources, keySoundResources, wrongSoundResources } from '@/resources/soundResource'
import type {
  WordWithIndex,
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

/** 加练区间行为：与「错词加练」总开关独立。 */
export const retryPracticeSettingsAtom = atomForConfig('retryPracticeSettings', {
  /** 加练产生的副本再次出错时，不再追加新的加练副本。 */
  blockRetryFromRetry: false,
  /** 进入加练区间时自动退出默写模式。 */
  leaveDictationOnRetry: false,
})

/** 同一章节先抄写一遍，再默写一遍。 */
export const twoPassChapterAtom = atomWithStorage('twoPassChapter', false)

/** 阅读模式上次选择的 Markdown 列表；0 表示使用默认「阅读生词」 */
export const readingListIdAtom = atomWithStorage('readingListId', 0)

/** 当前正在进行的词单练习（完成时给列表 practiceCount +1） */
export const listPracticeAtom = atomWithStorage<{
  listId: number
  name?: string
  practiceCount: number
  countPractice?: boolean
  countMode?: 'typing' | 'dictation'
} | null>('listPracticeInfo', null)

/** 列表/章节练习的全局章节长度（默认 20） */
export const chapterLengthAtom = atomWithStorage('chapterLength', 20)

/** 全量重练：无视熟练度/周期，用于默写自测 */
export const ignoreProficiencyAtom = atomWithStorage('ignoreProficiency', false)

/** 自建列表记住的当前章（按 listId，不记页内条目） */
export const listPageMemoryAtom = atomWithStorage<Record<string, number>>('listPageMemory', {})

/** 当前自建列表的章节数，由 useStartWordListPractice 设置 */
export const listChapterCountAtom = atomWithStorage('listChapterCount', 0)

/** 开始页列表槽位：slotId -> listId */
export const startSlotsAtom = atomWithStorage<Record<string, number>>('startSlots', {})

/** 最近一次练习，供「继续上次」使用 */
export type LastPractice = { type: 'list' | 'md' | 'dict'; listId?: number; name: string }
export const lastPracticeAtom = atomWithStorage<LastPractice | null>('lastPractice', null)

/** 阅读模式 →「开始长文本练习」的待处理文章 */
export const pendingTextPracticeAtom = atom<{ title: string; text: string } | null>(null)

export type TypingMistakeItem = { word: string; recordId: number; index: number; time: number }
export type TypingVerifyState = { word: string; recordId: number; index: number; previousIndex: number }

/** typing 模式最近写过的错题记录（本次练习，最多 5 条） */
export const typingRecentMistakesAtom = atom<TypingMistakeItem[]>([])
/** typing 模式正在验证撤销的错题 */
export const typingVerifyAtom = atom<TypingVerifyState | null>(null)
/** typing 撤销结果提示 */
export const typingUndoNoticeAtom = atom('')

export type MdMistakeItem = {
  word: string
  listId: number
  /** 该 token 在本次练习队列里的 index（用于跳回验证） */
  index: number
  time: number
}

export type MdVerifyState = {
  word: string
  listId: number
  index: number
  /** 发起验证前的练习位置，验证结束后回到这里 */
  previousIndex: number
}

/** MD 练习错题写入的目标列表；0 表示默认「错题本」 */
export const mdMistakeTargetListAtom = atomWithStorage('mdMistakeTargetList', 0)
/** 本次 MD 练习最近捕获的错题（最多 5 条，不持久化） */
export const mdRecentMistakesAtom = atom<MdMistakeItem[]>([])
/** 正在验证删除的错题；非空表示验证中 */
export const mdVerifyAtom = atom<MdVerifyState | null>(null)
/** 验证结果提示（自动清除） */
export const mdMistakeNoticeAtom = atom('')

/** 每次从「最近错题」发起验证时自增，用于强制重置当前词的输入状态 */
export const mdVerifyNonceAtom = atom(0)

export type MdCorrectItem = {
  word: string
  /** 该词在本次练习队列里的 index */
  index: number
  /** MD 单元原文与目标词序号，用于生成「只加粗该词」的上下文 */
  unitSource: string
  boldIndex: number
  time: number
}

/** MD 最近正确（零错误完成）的词，最多 5 条 */
export const mdRecentCorrectAtom = atom<MdCorrectItem[]>([])

/** 正确词「加入」的目标列表；null 表示跟随错题本（list rm） */
export const mdCorrectTargetListAtom = atomWithStorage<number | null>('mdCorrectTargetList', null)

export type MdActiveWordState = {
  word: string
  displayWord: string
  letterStates: Array<'normal' | 'correct' | 'wrong'>
  randomLetterVisible: boolean[]
  wrongCount: number
}

/** MD 大词当前输入状态，供句子里的当前 token 做遮罩/逐字母揭示 */
export const mdActiveWordStateAtom = atom<MdActiveWordState | null>(null)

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

export const readingSelectionAutoReadAtom = atomWithStorage('readingSelectionAutoRead', true)
/** 阅读模式正文字号 */
export const readingFontSizeAtom = atomWithStorage('readingFontSize', 17)
/** 阅读模式翻译来源 */
export const readingTranslationSourceAtom = atomWithStorage<TranslationSource>('readingTranslationSource', 'local')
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
export const isMarkdownPracticeAtom = atom((get) => get(markdownPracticeAtom) !== null && !get(isReviewModeAtom))

/** MD 列表的章节（页）数，由 useWordList 根据 units 数量同步 */
export const markdownChapterCountAtom = atom(0)

/** MD 每个列表记住的当前章（页），不记页内词 */
export const mdPageMemoryAtom = atomWithStorage<Record<string, number>>('mdPageMemory', {})

/** 等整句读完再继续（MD）；本地持久化，默认开启 */
export type MdReadModeSetting = 'auto' | 'all' | 'first' | 'current'
/** 练习页朗读范围；auto 表示跟随 unit 的 @read */
export const mdReadModeAtom = atomWithStorage<MdReadModeSetting>('mdReadMode', 'auto')
/** 每单元最多抓取的加粗 token 数；0 表示全部 */
export const mdMaxTokensPerUnitAtom = atomWithStorage<number>('mdMaxTokensPerUnit', 0)
export const mdWaitSentenceAtom = atomWithStorage('mdWaitSentence', true)
/** 输入错误识别总开关 */
export const inputErrorDetectionAtom = atomWithStorage('inputErrorDetection', true)
/** 空格/标点等无风险规则独立开关 */
export const minorInputErrorDetectionAtom = atomWithStorage('minorInputErrorDetection', true)
/** 左右手转置识别；默认跟随输入错误总开关 */
export const leftRightTranspositionDetectionAtom = atomWithStorage('leftRightTranspositionDetection', true)
/** 结果页数字键选择带到下一章末尾的错词 */
export const nextChapterRetryWordsAtom = atom<WordWithIndex[]>([])

/** 句子预启动提前量（ms）；0 表示不提前；默认 300ms */
export const mdLeadMsAtom = atomWithStorage('mdLeadMs', 300)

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

export const dictationStatsSourceAtom = atomWithStorage<'dictation' | 'typing' | 'typing-rusty'>('dictationStatsSource', 'dictation')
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
