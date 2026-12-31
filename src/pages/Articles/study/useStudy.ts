import type { Article, Results } from '../article'
import { findUntyped, loadArticle, moveTo, placeAt, renameArticle, startOver, toResults, touch } from '../article'
import { finishRound, recordFinishedArticle } from '../rounds'
import { saveDictionary, useDictRows } from './dictionary'
import { subscribeToEdits } from './edits'
import { loadMeanings } from './loadWords'
import { resolve } from './resolve'
import {
  createStudy,
  finishWords,
  followDictionary,
  getCurrentWords,
  getSections,
  getUnits,
  goOn,
  goToUnit,
  learnAgain,
  learnLooked,
  leaveResult,
  readAgain,
} from './study'
import { useArticleWords, useMeanings, useWordIndex } from './useWords'
import type { FoundWord } from './words'
import { toFoundWord, toKey } from './words'
import { useLatestState } from '@/hooks/useLatestState'
import { getCorrectedName } from '@/resources/customDictionaryIndex'
import type { IArticleProgress, IArticleText } from '@/utils/db/articles'
import { readRound, readSavedProgress, saveProgress } from '@/utils/db/articles'
import { updateCustomDict } from '@/utils/db/custom-dicts'
import type { IStudy, StudyWord } from '@/utils/db/study'
import { useEffect, useMemo, useRef, useState } from 'react'

export type OwnArticle = Article & { text: IArticleText }
export type LoadedStudy = { article: OwnArticle; progress: IArticleProgress; results: Results }

/** What the user reads about a word. */
export type StudyWordInfo = { name: string; trans: string[]; usphone: string; ukphone: string }

/** The way through one article. Every step is saved at once, so that the user can close the page at any time. */
export function useStudy(loaded: LoadedStudy) {
  const [name, setName] = useState(loaded.article.text.name)
  const article = useMemo(() => ({ ...loaded.article, text: { ...loaded.article.text, name } }), [loaded.article, name])
  const { lines } = article
  const [state = loaded, setState, stateRef] = useLatestState<Pick<LoadedStudy, 'progress' | 'results'>>()
  const getState = () => stateRef.current ?? loaded
  const { progress, results } = state
  const { study = createStudy() } = progress

  const save = (study: IStudy, change: Partial<IArticleProgress> = {}) => {
    const { progress, results } = getState()
    const next = touch({ ...progress, ...change, study })
    saveProgress(next)
    setState({ progress: next, results: next.round === progress.round ? results : new Map() })
  }
  /** The typing begins with the first sentence of the section that is left. */
  const saveSection = (study: IStudy) => {
    const { results } = getState()
    const [from, to] = getSections(study, lines)[study.unit] ?? [0, lines.length]
    const untyped = findUntyped(article, results).find((index) => index >= from && index < to)
    save(study, placeAt(article, results, untyped ?? from))
  }
  const getStudy = () => getState().progress.study ?? study
  const update = (change: (study: IStudy) => IStudy) => {
    const old = getStudy()
    const next = change(old)
    if (next !== old) save(next)
  }

  // The new words of an edited text can come when the user has gone on already.
  useEffect(
    () => subscribeToEdits(article.id, (progress) => setState({ progress, results: getState().results })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [article.id],
  )

  const { index, hasFailed, retry } = useWordIndex()
  const words = useArticleWords(index, lines)
  const rows = useDictRows(study.dict)

  // The user can correct and delete the words on the page of the dictionary.
  const updateRef = useRef(update)
  updateRef.current = update
  const { dict } = study
  const [followed, setFollowed] = useState<string>()
  useEffect(() => {
    if (!rows || !dict) return
    setFollowed(dict)
    updateRef.current((study) =>
      study.dict === dict ? followDictionary(study, lines, new Set(rows.keys()), (name) => getCorrectedName(dict, name)) : study,
    )
  }, [rows, dict, lines])

  // For the words that the dictionary does not have, because it could not be saved.
  const without = rows === undefined ? [] : study.words.filter(({ name }) => !rows?.has(name))
  useMeanings(index, index ? without.map(({ form }) => toKey(index, form)) : [])
  const find = (word: StudyWord): FoundWord | undefined => {
    const line = lines.findIndex(({ id }) => id === word.line)
    if (!words || line < 0) return undefined
    return toFoundWord(words.index, lines, words.isTech, toKey(words.index, word.form), { line, at: word.at, text: word.form })
  }
  /** What the word list knows a typed word by. Names are no words to learn. */
  const findKey = (text: string): string | undefined => {
    const key = words && resolve(words.index, text)?.key
    return key !== undefined && words?.index.has(key) ? key : undefined
  }
  /** A word that was hard to type, where it is in the text. Its meaning has to be there already. */
  const findTyped = (text: string): StudyWord | undefined => {
    const key = findKey(text)
    if (!words || key === undefined) return undefined
    const own = study.words.find((word) => toKey(words.index, word.form) === key)
    if (own) return own
    const token = words.analysis.tokens.flat().find((token) => token.text.toLowerCase() === text.toLowerCase())
    if (!token || token.kind === 'name') return undefined
    const { name, line, at, form, trans } = toFoundWord(words.index, lines, words.isTech, key, token)
    return trans.length > 0 ? { name, line, at, form } : undefined
  }
  const getInfo = (name: string): StudyWordInfo => {
    const row = rows?.get(name)
    if (row) return row
    const word = study.words.find((word) => word.name === name)
    return { name, trans: [], usphone: '', ukphone: '', ...(word && find(word)), ...(word && { name }) }
  }

  return {
    article,
    study,
    progress,
    results,
    words,
    rows,
    isIndexMissing: hasFailed,
    /** Until the dictionary is read, the words have no meanings, and the user can have deleted some of them. */
    isWaiting: rows === undefined || (!!rows && !!dict && followed === undefined),
    retry,
    save,
    /** Takes what another tab has saved. Returns whether the page can go on: not with another text or with other words. */
    catchUp: async (): Promise<boolean> => {
      const saved = await readSavedProgress(article.id)
      const { progress } = getState()
      if (!saved || saved.usedAt <= progress.usedAt) return true
      const latest = await loadArticle(article.id)
      const toText = (study: IStudy) => JSON.stringify([study.words, study.starts])
      const isSameText = latest?.lines.length === lines.length && lines.every(({ id }, at) => latest.lines[at].id === id)
      if (!isSameText || !saved.study || ['new', 'typing'].includes(saved.study.step)) return false
      if (toText(saved.study) !== toText(getStudy())) return false
      setState({ progress: saved, results: toResults(article, await readRound(article.id, saved.round)) })
      return true
    },
    index,
    getUsedAt: () => getState().progress.usedAt,
    getInfo,
    findKey,
    findTyped,
    currentWords: getCurrentWords(study, lines),
    unitOf: getUnits(study, lines),
    sections: getSections(study, lines),

    rename: async (name: string) => {
      setName(name)
      await renameArticle(article.id, name)
      if (dict && rows) await updateCustomDict(dict, { name }).catch((error) => console.error('保存词典的名字时出错：', error))
    },
    setPlay: (play: IStudy['play']) => update((study) => ({ ...study, play })),
    finishWords: (missed: string[], rest?: string[]) => update((study) => finishWords(study, lines, missed, rest)),
    repeatWords: () => update((study) => ({ ...study, step: 'words', play: undefined })),
    leaveResult: () => update((study) => leaveResult(study, lines)),
    addLooked: (word: StudyWord) =>
      update((study) => {
        const { looked = [] } = study
        return looked.some(({ name }) => name === word.name) ? study : { ...study, looked: [...looked, word] }
      }),
    removeLooked: (name: string) => update((study) => ({ ...study, looked: study.looked?.filter((word) => word.name !== name) })),
    setSeen: (seen: number) => {
      if (getStudy().seen !== seen) update((study) => ({ ...study, seen }))
    },
    goOn: (canLearn: boolean) => {
      const next = goOn({ ...getStudy(), isWithoutWords: !canLearn }, lines, { canLearn })
      if (next.step !== 'end') return saveSection(next)
      const { progress, results } = getState()
      const last = Array.from(results.values()).pop()
      const { progress: end } = finishRound(article, { ...progress, study: next }, results, last?.mode ?? 'copy', true)
      if (findUntyped(article, results).length === 0) recordFinishedArticle(article)
      save(end.study ?? next, end)
    },
    /** `added`: other words that belong to them. */
    learnLooked: async (added: StudyWord[] = []) => {
      if (!index) return
      const old = getStudy()
      const names = new Set(old.looked?.map(({ name }) => name))
      const study = { ...old, looked: [...(old.looked ?? []), ...added.filter(({ name }) => !names.has(name))] }
      await loadMeanings(
        index,
        (study.looked ?? []).map(({ form }) => toKey(index, form)),
      )
      const looked = (study.looked ?? []).flatMap((word) => {
        const found = find(word)
        return found ? { ...found, name: word.name } : []
      })
      const next = learnLooked(study, lines)
      const known = next.words.filter(({ name }) => !looked.some((word) => word.name === name))
      const dict = await saveDictionary(
        next,
        article.text.name,
        lines,
        [...known.map(({ name }) => getInfo(name)), ...looked].sort(byOrder(next)),
        study.words,
      )
      save({ ...next, dict })
    },
    learnAgain: (words: StudyWord[]) => update((study) => learnAgain(study, words)),
    readAgain: () => {
      const { progress } = getState()
      save(readAgain(getStudy(), 'read'), startOver(article, progress))
    },
    /** Another section to read. */
    goTo: (unit: number) => saveSection(goToUnit(getStudy(), unit)),
    /** The sentences are typed from this one on. One that is typed already leads to the next one that is not. */
    startTyping: (index: number) => {
      const { progress, results } = getState()
      const study: IStudy = { ...getStudy(), view: 'type' }
      const place = moveTo(article, { ...progress, study }, results, index)
      save(place.study ?? study, place)
    },
  }
}

const byOrder = ({ words }: IStudy) => {
  const places = new Map(words.map(({ name }, index) => [name, index]))
  return (a: { name: string }, b: { name: string }) => (places.get(a.name) ?? 0) - (places.get(b.name) ?? 0)
}

export type Study = ReturnType<typeof useStudy>
