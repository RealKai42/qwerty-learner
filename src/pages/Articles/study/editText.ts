import type { Article } from '../article'
import { loadArticle, saveEditedArticle, touch } from '../article'
import type { CleanLine } from '../cleanText'
import { analyse, isTechText } from './analyse'
import { moveDictionary } from './dictionary'
import { loadMeanings, loadWordIndex } from './loadWords'
import { changeWords, sortWords } from './study'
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

/** Changes the text of an article of the user. What was learned stays, and new sentences bring their new words. */
export async function saveOwnText(before: Article, name: string, texts: CleanLine[]) {
  const oldStudy = (await readProgress(before.id))?.study
  await saveEditedArticle(before, name, texts)
  const [article, progress] = await Promise.all([loadArticle(before.id), readProgress(before.id)])
  const study = progress?.study
  if (!oldStudy || !study || !article?.text || study.step === 'new' || study.step === 'typing') return
  const { lines, text } = article
  // Without a connection, the new sentences have no marks.
  const added = await findNewWords(before, article, study).catch((error) => {
    console.error('查找新句子里的生词时出错：', error)
    return []
  })
  let next = study
  if (study.marks) next = { ...study, marks: [...study.marks, ...added.map(({ key }) => key)] }
  else if (added.length > 0) {
    const words = added.map(({ name, line, at, form }) => ({ name, line, at, form }))
    next = changeWords(study, lines, { words: sortWords([...study.words, ...words], lines), starts: study.starts })
  }
  try {
    const dict = await moveDictionary(next, text.name, lines, oldStudy.words, study.marks ? [] : added)
    saveProgress(touch({ ...progress, study: { ...next, dict } }))
    if (added.length > 0) showNotice(i18n.t(study.marks ? 'study.edited.marked' : 'study.edited.added', { count: added.length }))
  } catch (error) {
    console.error('更新文章的词典时出错：', error)
    showNotice(i18n.t('ownDict.saveFailed'))
  }
}
