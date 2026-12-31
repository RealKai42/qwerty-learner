import { articleConfigAtom } from './articleAtom'
import { autoReviewConfigAtom } from './autoReviewAtom'
import { keepChapterPlace, removeChapterPlace } from './chapterPlaces'
import type { SavedPlace } from './dictPlaceAtom'
import { allPlacesAtom, currentPlaceAtom, openChapterAtom } from './dictPlaceAtom'
import { storedMemorizeConfigAtom } from './memorizeAtom'
import { sentenceConfigAtom } from './sentenceAtom'
import { studyConfigAtom } from './studyAtom'
import type { InterfaceLanguage } from '@/i18n'
import i18n, { changeInterfaceLanguage } from '@/i18n'
import { isDeletedDict } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import {
  chapterProgressAtom,
  currentChapterAtom,
  currentDictIdAtom,
  dailyReviewConfigAtom,
  errorHandleConfigAtom,
  fontSizeConfigAtom,
  hasSeenReviewIntroAtom,
  hintSoundsConfigAtom,
  hotkeyConfigAtom,
  isIgnoreCaseAtom,
  isKunreiShikiEnabledAtom,
  isLetterCountShownAtom,
  isOpenDarkModeAtom,
  isShowAnswerOnHoverAtom,
  isShowExampleAtom,
  isShowFingersAtom,
  isShowPrevAndNextWordAtom,
  isTextSelectableAtom,
  isTransVisibleAtom,
  keySoundsConfigAtom,
  listeningChoiceAtom,
  loopWordConfigAtom,
  mistakesConfigAtom,
  phoneticConfigAtom,
  pronunciationConfigAtom,
  randomConfigAtom,
  reviewModeInfoAtom,
  wordCompletionPauseConfigAtom,
  wordDictationConfigAtom,
} from '@/store'
import type { ChapterProgress } from '@/typings'
import { safeStorage } from '@/utils/safeStorage'
import type { WritableAtom } from 'jotai'
import { atom } from 'jotai'
import { RESET } from 'jotai/utils'

type SettingAtom = WritableAtom<unknown, [unknown], void>

/** The settings that a backup holds, under the names that they have in localStorage. */
const SETTINGS = {
  loopWordConfig: loopWordConfigAtom,
  keySoundsConfig: keySoundsConfigAtom,
  hintSoundsConfig: hintSoundsConfigAtom,
  pronunciation: pronunciationConfigAtom,
  fontsize: fontSizeConfigAtom,
  randomConfig: randomConfigAtom,
  isShowPrevAndNextWord: isShowPrevAndNextWordAtom,
  isIgnoreCase: isIgnoreCaseAtom,
  isShowAnswerOnHover: isShowAnswerOnHoverAtom,
  errorHandleConfig: errorHandleConfigAtom,
  wordCompletionPauseConfig: wordCompletionPauseConfigAtom,
  hotkeyConfig: hotkeyConfigAtom,
  isTextSelectable: isTextSelectableAtom,
  isKunreiShikiEnabled: isKunreiShikiEnabledAtom,
  phoneticConfig: phoneticConfigAtom,
  isOpenDarkModeAtom,
  wordDictationConfig: wordDictationConfigAtom,
  isLetterCountShown: isLetterCountShownAtom,
  isListening: listeningChoiceAtom,
  dailyReviewConfig: dailyReviewConfigAtom,
  mistakesConfig: mistakesConfigAtom,
  hasSeenReviewIntro: hasSeenReviewIntroAtom,
  isTransVisible: isTransVisibleAtom,
  isShowExample: isShowExampleAtom,
  isShowFingers: isShowFingersAtom,
  sentenceConfig: sentenceConfigAtom,
  articleConfig: articleConfigAtom,
  memorizeConfig: storedMemorizeConfigAtom,
  studyConfig: studyConfigAtom,
  autoReview: autoReviewConfigAtom,
} as unknown as Record<string, SettingAtom>
const LANGUAGE_KEY = 'interfaceLanguage'

/** The places and settings in a backup. A backup from an older version has none of them. */
export type BackupState = {
  dictId?: string
  places: Record<string, SavedPlace>
  settings: Record<string, unknown>
}

type Json = Record<string, unknown>
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)
const isIndex = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0
const isKnownDictionary = (id: unknown): id is string => typeof id === 'string' && Object.prototype.hasOwnProperty.call(idDictionaryMap, id)

/** The dictionary and the places as of now, without the time when the user practiced the current one last. */
export const getBackupPlacesAtom = atom((get) => ({ current: get(currentPlaceAtom), places: get(allPlacesAtom) }))

/** Only the settings that the user has changed. The others follow the defaults of the site. */
export function readSettings(): BackupState['settings'] {
  const settings: BackupState['settings'] = { [LANGUAGE_KEY]: i18n.language }
  Object.keys(SETTINGS).forEach((key) => {
    try {
      const raw = safeStorage.getItem(key)
      if (raw !== null) settings[key] = JSON.parse(raw)
    } catch {
      // A broken setting stays out of the backup.
    }
  })
  return settings
}

function toProgress(value: unknown, dictId: string): ChapterProgress | null {
  if (!isObject(value) || value.dictId !== dictId || !isIndex(value.chapter) || !isIndex(value.index)) return null
  if (!Array.isArray(value.order) || !value.order.every(isIndex)) return null
  const { stats, names, ...progress } = value
  const hasStats =
    isObject(stats) &&
    ['wordCount', 'correctCount', 'wrongCount', 'time'].every((name) => typeof stats[name] === 'number') &&
    Array.isArray(stats.userInputLogs) &&
    stats.userInputLogs.every((log) => isObject(log) && isIndex(log.index) && isObject(log.LetterMistakes))
  const hasNames = Array.isArray(names) && names.every((name) => typeof name === 'string')
  return { ...progress, ...(hasNames && { names }), ...(hasStats && { stats }) } as ChapterProgress
}

/** The places and settings of a backup file, without the parts that are broken or not known here. */
export function parseBackupState(content: Json, ownDictIds: ReadonlySet<string> = new Set()): BackupState | undefined {
  const isKnown = (id: unknown): id is string => isKnownDictionary(id) || ownDictIds.has(id as string)
  if (!isObject(content.places) && !isObject(content.settings)) return undefined

  const places: BackupState['places'] = {}
  Object.entries(isObject(content.places) ? content.places : {}).forEach(([dictId, place]) => {
    if (!isKnown(dictId) || !isObject(place) || !isIndex(place.chapter)) return
    const leftAt = typeof place.leftAt === 'number' ? place.leftAt : 0
    places[dictId] = { chapter: place.chapter, progress: toProgress(place.progress, dictId), leftAt }
  })
  const dictId = isKnown(content.currentDict) && places[content.currentDict] ? content.currentDict : undefined
  return { dictId, places, settings: isObject(content.settings) ? content.settings : {} }
}

/** The saved value in the shape of the current one, or `undefined` when it does not fit. */
function fitSetting(saved: unknown, current: unknown): unknown {
  // A list of words that the user has marked here or there.
  if (Array.isArray(current)) {
    if (!Array.isArray(saved) || !saved.every((item) => typeof item === 'string')) return undefined
    return Array.from(new Set([...current, ...saved]))
  }
  if (!isObject(current)) return typeof saved === typeof current && !Array.isArray(saved) ? saved : undefined
  if (!isObject(saved)) return undefined
  const fitted = Object.entries(saved).map(([key, value]) => [key, key in current ? fitSetting(value, current[key]) : value] as const)
  return fitted.some(([key, value]) => key in current && value === undefined) ? undefined : { ...current, ...Object.fromEntries(fitted) }
}

/** Increases when the place in the current chapter is replaced, so that the chapter is set up again. */
export const restoreCountAtom = atom(0)

/** Adds the places that are newer in the backup. Returns a function that takes them back. */
export const mergePlacesAtom = atom(null, (get, set, { places }: BackupState) => {
  const currentDictId = get(currentPlaceAtom)?.dictId
  const old = get(allPlacesAtom)
  // The current dictionary has its place elsewhere, and saves it when the user leaves.
  const newer = Object.entries(places).filter(([id, place]) => id !== currentDictId && place.leftAt > (old[id]?.leftAt ?? -1))
  if (newer.length === 0) return undefined

  set(allPlacesAtom, (stored) => ({ ...stored, ...Object.fromEntries(newer) }))
  // The place in the backup is at the start of this chapter.
  newer.forEach(([id, { chapter, progress }]) => !progress && removeChapterPlace({ dictId: id, chapter }, true))
  return () =>
    set(allPlacesAtom, (stored) => {
      const restored = { ...stored }
      newer.forEach(([id, place]) => {
        // The user has been there since.
        if (JSON.stringify(stored[id]) !== JSON.stringify(place)) return
        if (old[id]) restored[id] = old[id]
        else delete restored[id]
      })
      return restored
    })
})

/** Opens the dictionary of the backup where the user left it. Returns a function that goes back. */
export const applyPlaceAtom = atom(null, (get, set, { dictId, places }: BackupState) => {
  // The user has deleted the dictionary here since the backup.
  if (dictId === undefined || isDeletedDict(dictId)) return undefined
  const readPlace = () => ({
    dictId: get(currentDictIdAtom),
    chapter: get(currentChapterAtom),
    progress: get(chapterProgressAtom),
  })
  const old = readPlace()
  const oldReview = get(reviewModeInfoAtom)
  const leftId = get(currentPlaceAtom)?.dictId
  const leftPlace = leftId === undefined ? undefined : get(allPlacesAtom)[leftId]
  const { chapter, progress } = places[dictId]
  const setUpAgain = (from: { dictId: string; chapter: number }) => {
    // Otherwise the words are other ones, and are set up anyway.
    if (from.dictId === get(currentDictIdAtom) && from.chapter === get(currentChapterAtom)) set(restoreCountAtom, (count) => count + 1)
  }

  set(openChapterAtom, { dictId, chapter, progress })
  if (!progress) {
    keepChapterPlace(null)
    removeChapterPlace({ dictId, chapter }, true)
    set(chapterProgressAtom, null)
  }
  setUpAgain(old)

  const applied = JSON.stringify(readPlace())
  return () => {
    // The user has gone on since.
    if (JSON.stringify(readPlace()) !== applied) return
    set(currentDictIdAtom, old.dictId)
    set(currentChapterAtom, old.chapter)
    set(chapterProgressAtom, old.progress)
    if (oldReview.isReviewMode) set(reviewModeInfoAtom, oldReview)
    // Opening the dictionary has saved the place in the one from before.
    set(allPlacesAtom, (stored) => {
      const restored = { ...stored }
      if (leftId !== undefined && leftPlace) restored[leftId] = leftPlace
      else if (leftId !== undefined) delete restored[leftId]
      return restored
    })
    setUpAgain({ dictId, chapter })
  }
})

/** Takes over the settings. Returns a function that takes them back. */
export const applySettingsAtom = atom(null, (get, set, { settings }: BackupState) => {
  const undos: (() => void)[] = []
  Object.entries(SETTINGS).forEach(([key, settingAtom]) => {
    if (!Object.prototype.hasOwnProperty.call(settings, key)) return
    const value = fitSetting(settings[key], get(settingAtom))
    if (value === undefined) return

    const old = safeStorage.getItem(key)
    const oldValue = get(settingAtom)
    set(settingAtom, value)
    const applied = safeStorage.getItem(key)
    undos.push(() => {
      if (safeStorage.getItem(key) === applied) set(settingAtom, old === null ? RESET : oldValue)
    })
  })

  const language = settings[LANGUAGE_KEY]
  const oldLanguage = i18n.language as InterfaceLanguage
  if ((language === 'zh' || language === 'en') && language !== oldLanguage) {
    changeInterfaceLanguage(language)
    undos.push(() => {
      if (i18n.language === language) changeInterfaceLanguage(oldLanguage)
    })
  }
  return () => undos.forEach((undo) => undo())
})

/**
 * The review that was open last still has its id here, also when its record is gone. The site saves it under that id
 * again, so it must not be the id of a review from the backup.
 */
export const detachReviewAtom = atom(null, (get, set, addedReviewIds: number[]) => {
  const info = get(reviewModeInfoAtom)
  const { reviewRecord } = info
  if (reviewRecord?.id === undefined || !addedReviewIds.includes(reviewRecord.id)) return
  set(reviewModeInfoAtom, { ...info, reviewRecord: { ...reviewRecord, id: undefined } })
})
