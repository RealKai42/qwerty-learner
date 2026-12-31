import type { Article } from '../article'
import { loadArticle, saveEditedArticle, touch } from '../article'
import type { CleanLine } from '../cleanText'
import { analyse, isTechText } from './analyse'
import { moveDictionary } from './dictionary'
import { showEdit } from './edits'
import { loadMeanings, loadWordIndex } from './loadWords'
import { addWords, leaveChoice } from './study'
import type { FoundWord } from './words'
import { pickWords, toFoundWord, toKey } from './words'
import i18n from '@/i18n'
import { showNotice } from '@/store/noticeAtom'
import { studyConfigAtom } from '@/store/studyAtom'
import { readProgress, saveProgress } from '@/utils/db/articles'
import { isKnownWord } from '@/utils/db/known-words'
import type { IStudy } from '@/utils/db/study'
import { getDefaultStore } from 'jotai'

/** The words above the level of the user that the text did not have before. */
async function findNewWords(before: Article, { lines }: Article, study: IStudy): Promise<FoundWord[]> {
  const oldIds = new Set(before.lines.map(({ id }) => id))
  if (lines.every(({ id }) => oldIds.has(id))) return []
  const index = await loadWordIndex()
  const { level, known } = getDefaultStore().get(studyConfigAtom)
  const had = new Set([
    ...Array.from(analyse(index, before.lines).items.keys()),
    ...study.words.map(({ form }) => toKey(index, form)),
    ...known,
  ])
  const isKnown = (key: string) => had.has(key) || isKnownWord({ name: key, trans: [], usphone: '', ukphone: '' }, 'en')
  const items = pickWords(analyse(index, lines), { level, isKnown, added: new Set(), removed: new Set() })
  await loadMeanings(
    index,
    items.map(({ key }) => key),
  )
  const isTech = isTechText(lines)
  return items.map(({ key, places }) => toFoundWord(index, lines, isTech, key, places[0]))
}

/** The article as it is now, when its words are being learned. */
async function readLatest(id: string) {
  const [article, progress] = await Promise.all([loadArticle(id), readProgress(id)])
  const study = progress?.study && leaveChoice(progress.study)
  if (!article?.text || !study || study.step === 'new' || study.step === 'typing') return undefined
  return { article, name: article.text.name, progress, study }
}

/** Changes the text of an article of the user. What was learned stays, and new sentences bring their new words. */
export async function saveOwnText(before: Article, name: string, texts: CleanLine[]) {
  const old = await readLatest(before.id)
  await saveEditedArticle(before, name, texts)
  const edited = old && (await readLatest(before.id))
  if (!edited) return
  // Without a connection, the new sentences have no marks.
  const added = await findNewWords(before, edited.article, edited.study).catch((error) => {
    console.error('查找新句子里的生词时出错：', error)
    return []
  })
  const words = added.map(({ name, line, at, form }) => ({ name, line, at, form }))
  const { step, extra, unit, words: oldWords } = old.study
  const addTo = ({ study, article: { lines } }: typeof edited) => {
    if (study.marks) return { ...study, marks: Array.from(new Set([...study.marks, ...added.map(({ key }) => key)])) }
    return addWords(study, lines, words, step === 'words' && !extra && study.unit === unit)
  }
  try {
    // All of this takes time, and the user can have gone on with the words.
    const now = await readLatest(before.id)
    if (!now) return
    const dict = await moveDictionary(addTo(now), now.name, now.article.lines, oldWords, now.study.marks ? [] : added)
    const latest = await readLatest(before.id)
    if (!latest) return
    const progress = touch({ ...latest.progress, study: { ...addTo(latest), dict } })
    saveProgress(progress)
    showEdit(progress)
    if (added.length > 0) showNotice(i18n.t(latest.study.marks ? 'study.edited.marked' : 'study.edited.added', { count: added.length }))
  } catch (error) {
    console.error('更新文章的词典时出错：', error)
    showNotice(i18n.t('ownDict.saveFailed'))
  }
}
