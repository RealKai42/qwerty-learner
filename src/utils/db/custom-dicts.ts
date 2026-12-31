import { isCorrection } from './correction'
import { createId } from './createId'
import type { CustomDictBackup, CustomDictPreview, ICustomDict, ICustomWord } from './custom-dict-db'
import {
  CUSTOM_ID_PREFIX,
  changeCustomDicts,
  customDictDB,
  describeCustomDicts,
  mergeCustomDicts,
  notifyCustomDicts,
  toNameKey,
} from './custom-dict-db'
import { CHAPTER_LENGTH } from '@/constants'
import type { CustomDictEntry } from '@/resources/customDictionaryIndex'
import { CUSTOM_URL, INDEX_KEY, readIndex, register, toLookupUrl } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import { customDictsVersionAtom } from '@/store/customDictsAtom'
import type { Word } from '@/typings'
import { noteRemainingDicts } from '@/utils/backup-folder/removed'
import { resetSchedule } from '@/utils/review'
import { safeStorage } from '@/utils/safeStorage'
import { getDefaultStore } from 'jotai'
import { mutate } from 'swr'

export { getCustomDictsVersion, subscribeToCustomDicts, toNameKey } from './custom-dict-db'

const byPlace = (a: ICustomWord, b: ICustomWord) => a.chapter - b.chapter || a.order - b.order || (a.id < b.id ? -1 : 1)

const wordsOf = (dictId: string) => customDictDB.words.where('dict').equals(dictId)

async function toEntry(dict: ICustomDict): Promise<CustomDictEntry> {
  const chapterLengths: number[] = []
  const live = new Set<string>()
  const removed = new Set<string>()
  const renamed = new Map<string, string>()
  await wordsOf(dict.id).each((word) => {
    // A word that was corrected and then removed still tells what its records are about.
    word.oldNames?.forEach((oldName) => (!word.deleted || !renamed.has(oldName)) && renamed.set(oldName, word.name))
    if (word.deleted) {
      removed.add(word.name)
      return
    }
    live.add(word.name)
    while (chapterLengths.length <= word.chapter) chapterLengths.push(0)
    chapterLengths[word.chapter] += 1
  })
  // The records of a word that is there now are about that word, whatever another one was called before.
  live.forEach((name) => {
    removed.delete(name)
    renamed.delete(name)
  })
  const { id, name, description, language, languageCategory, chapterNames, deletedAt } = dict
  return {
    ...{ id, name, description, language, languageCategory, chapterNames, deletedAt, chapterLengths },
    ...(renamed.size > 0 ? { renamed: Object.fromEntries(renamed) } : {}),
    ...(removed.size > 0 ? { removed: Array.from(removed) } : {}),
  }
}

/** Written after a change that the copy for the pages does not show, such as one of a meaning, for the other tabs. */
const CHANGE_KEY = 'customDictsChange'
const tellOtherTabs = (dictId = '') => safeStorage.setItem(CHANGE_KEY, `${dictId} ${Date.now()}`)

/** The words that a page may already have loaded are read again. */
function refreshWords(dictId: string) {
  void mutate(CUSTOM_URL + dictId)
  void mutate(toLookupUrl(CUSTOM_URL + dictId))
}

function tellPages(changedIds: string[]) {
  register(idDictionaryMap, readIndex())
  changedIds.forEach(refreshWords)
  // The review goes by the words and their spellings.
  resetSchedule()
  getDefaultStore().set(customDictsVersionAtom, (version) => version + 1)
  notifyCustomDicts()
}

// Another tab has changed something.
window.addEventListener('storage', ({ key, newValue }) => {
  const [changedId] = key === CHANGE_KEY ? (newValue?.split(' ') ?? []) : []
  if (changedId) refreshWords(changedId)
  else if (key === INDEX_KEY || key === CHANGE_KEY || key === null) tellPages(readIndex().map(({ id }) => id))
})

/** The copy that the pages read, and the words that a page may already have loaded. */
function writeIndex(entries: CustomDictEntry[], changedIds: string[]) {
  safeStorage.setItem(INDEX_KEY, JSON.stringify(entries))
  tellPages(changedIds)
}

/** One tab at a time, or a tab that has read the database before a change could write its copy after it. */
async function oneAtATime(run: () => Promise<void>): Promise<void> {
  if (!navigator.locks) return run()
  // Firefox reports a failure inside the lock as one that nobody has caught, so it leaves the lock another way.
  let failure: { error: unknown } | undefined
  await navigator.locks.request('qwerty-custom-dict-index', () => run().catch((error) => void (failure = { error })))
  if (failure) throw failure.error
}

/**
 * Writes the copy that the pages read from what the database has: all of it when the site opens and after a merge,
 * or only the given dictionaries after a change to them.
 */
export const refreshIndex = (dictIds?: string[]): Promise<void> =>
  oneAtATime(async () => {
    const dicts = dictIds
      ? (await customDictDB.dicts.bulkGet(dictIds)).filter((dict): dict is ICustomDict => !!dict)
      : await customDictDB.dicts.toArray()
    const fresh = await Promise.all(dicts.map(toEntry))
    const old = readIndex()
    // Most users have none, and nothing needs to be written for them.
    if (fresh.length === 0 && old.length === 0) return
    const kept = dictIds ? old.filter((entry) => !dictIds.includes(entry.id)) : []
    writeIndex([...kept, ...fresh], dictIds ?? dicts.map((dict) => dict.id))
  })

/** After a change that is saved. It must not look like a failure, or the user would make the change again. */
async function showChange(dictIds?: string[]) {
  const before = safeStorage.getItem(INDEX_KEY)
  try {
    await refreshIndex(dictIds)
  } catch (error) {
    console.error('The dictionaries are saved, but the list could not be read:', error)
  }
  if (safeStorage.getItem(INDEX_KEY) === before) tellOtherTabs()
}

/** The words as a chapter shows them. */
export async function readCustomWords(dictId: string, isAll = false): Promise<Word[]> {
  const all = await wordsOf(dictId).toArray()
  const rows = all.filter((word) => !word.deleted).sort(byPlace)
  if (isAll) {
    // Each name once: a word that is there counts before a removed one, and the last removed one before those from earlier.
    const names = new Set(rows.map(({ name }) => name))
    const removed = all.filter((word) => word.deleted).sort((a, b) => b.updatedAt - a.updatedAt)
    removed.forEach((word) => {
      if (!names.has(word.name)) rows.push(word)
      names.add(word.name)
    })
  }
  return rows.map(({ name, trans, usphone, ukphone, notation, chapter }) => ({
    name,
    trans,
    usphone,
    ukphone,
    chapter,
    ...(notation ? { notation } : {}),
  }))
}

/** The rows of a dictionary in the order of its chapters, for the page where the user edits them. */
export async function readCustomRows(dictId: string): Promise<ICustomWord[]> {
  return (await wordsOf(dictId).toArray()).filter((word) => !word.deleted).sort(byPlace)
}

export type NewWord = Pick<Word, 'name' | 'trans' | 'usphone' | 'ukphone'> & { chapter?: number }
/**
 * The time of a change, always after the one before. The later change wins in a merge, and a clock that was set back
 * must not make a correction lose against the very words that it corrects.
 */
const timeAfter = (row: { updatedAt: number }, now: number) => Math.max(now, row.updatedAt + 1)

/** Changes the information of a dictionary. */
async function changeDict(id: string, change: (dict: ICustomDict, time: number) => ICustomDict, now: number) {
  await changeCustomDicts(async () => {
    const dict = await customDictDB.dicts.get(id)
    if (!dict) return
    const time = timeAfter(dict, now)
    await customDictDB.dicts.put({ ...change(dict, time), updatedAt: time })
  })
  await showChange([id])
}

/** Changes a word that is still there. Returns its dictionary. */
const changeWord = (id: string, change: Partial<ICustomWord>, now: number) =>
  changeCustomDicts(async () => {
    const word = await customDictDB.words.get(id)
    if (!word || word.deleted) return undefined
    await customDictDB.words.put({ ...word, ...change, updatedAt: timeAfter(word, now) })
    return word.dict
  })

export type NewDict = Pick<ICustomDict, 'name' | 'description' | 'language' | 'languageCategory' | 'chapterNames'>

export async function createCustomDict(info: NewDict, words: NewWord[], now = Date.now()): Promise<string> {
  // The random part of the id: two computers must never make the same one.
  const id = CUSTOM_ID_PREFIX + createId().split('-')[1].slice(0, 12)
  const rows: ICustomWord[] = words.map((word, index) => ({
    id: `${id}:${index.toString(36)}`,
    dict: id,
    name: word.name,
    trans: word.trans,
    usphone: word.usphone,
    ukphone: word.ukphone,
    chapter: word.chapter ?? Math.floor(index / CHAPTER_LENGTH),
    order: index,
    updatedAt: now,
  }))
  await changeCustomDicts(async () => {
    await customDictDB.dicts.add({ ...info, id, createdAt: now, updatedAt: now })
    await customDictDB.words.bulkAdd(rows)
  })
  await showChange([id])
  return id
}

export const updateCustomDict = (
  id: string,
  change: Partial<Pick<ICustomDict, 'name' | 'description' | 'chapterNames'>>,
  now = Date.now(),
) => changeDict(id, (dict) => ({ ...dict, ...change }), now)

/** The dictionary is not offered any more. Its words stay, so that the mistakes and statistics from it keep their meanings. */
export const deleteCustomDict = (id: string, now = Date.now()) => changeDict(id, (dict, time) => ({ ...dict, deletedAt: time }), now)

export const restoreCustomDict = (id: string, now = Date.now()) => changeDict(id, (dict) => ({ ...dict, deletedAt: undefined }), now)

/** The user corrects what a word means or how it is said. For its spelling, see `renameCustomWord`. */
export async function updateCustomWord(id: string, change: Partial<Pick<ICustomWord, 'trans' | 'usphone' | 'ukphone'>>, now = Date.now()) {
  const dictId = await changeWord(id, change, now)
  if (!dictId) return
  // The chapters keep their lengths, so the copy for the pages stays as it is.
  refreshWords(dictId)
  tellOtherTabs(dictId)
  notifyCustomDicts()
}

/** The word from before stays as a removed one, so that its records keep their meaning. */
const leaveBehind = (word: ICustomWord, name: string, now: number, more: Partial<ICustomWord> = {}) =>
  customDictDB.words.add({ ...word, ...more, id: createWordId(word.dict, now), name, deleted: true, updatedAt: now })

/**
 * Changes the spelling of a word, and returns whether that was possible: a dictionary has each word once. After a
 * corrected typo, the records of the old spelling belong to the new one. Another word takes the place of the old one,
 * whose mistakes must not become its own. `areBothWords` is for when that is known already, see `finishRename`.
 */
export async function renameCustomWord(id: string, name: string, now = Date.now(), areBothWords = false): Promise<boolean> {
  const dictId = await changeCustomDicts(async () => {
    const word = await customDictDB.words.get(id)
    if (!word || word.deleted) return undefined
    const others = await wordsOf(word.dict).toArray()
    if (others.some((other) => other.id !== id && !other.deleted && toNameKey(other.name) === toNameKey(name))) return undefined
    const time = timeAfter(word, now)
    const isTypo = !areBothWords && isCorrection(word.name, name)
    if (!isTypo) await leaveBehind(word, word.name, now)
    const oldNames = isTypo ? Array.from(new Set([...(word.oldNames ?? []), word.name])).filter((oldName) => oldName !== name) : undefined
    // The phonetics of the old word are wrong now. See `finishRename`.
    const phonetics = toNameKey(word.name) === toNameKey(name) ? {} : { usphone: '', ukphone: '' }
    await customDictDB.words.put({
      ...word,
      ...phonetics,
      name,
      oldNames,
      nameAt: time,
      ...(isTypo ? {} : { replacedAt: time }),
      updatedAt: time,
    })
    return word.dict
  })
  if (dictId) await showChange([dictId])
  return !!dictId
}

/**
 * What the site knows about the two spellings. It comes after the new one is saved, because the network can take any
 * time. Two words that both exist, such as "affect" and "effect", are no typo, however alike they are.
 */
export async function finishRename(
  id: string,
  { oldName, name, areBothWords, ...phonetics }: { oldName: string; name: string; areBothWords: boolean; usphone: string; ukphone: string },
  now = Date.now(),
) {
  const dictId = await changeCustomDicts(async () => {
    const word = await customDictDB.words.get(id)
    // The user may have changed it again.
    if (!word || word.deleted || word.name !== name) return undefined
    const time = timeAfter(word, now)
    const isOther = areBothWords && toNameKey(oldName) !== toNameKey(name) && !!word.oldNames?.includes(oldName)
    if (isOther) {
      await leaveBehind(word, oldName, now, { oldNames: word.oldNames?.filter((other) => other !== oldName), usphone: '', ukphone: '' })
    }
    const hasPhonetics = !word.usphone && !word.ukphone && !!(phonetics.usphone || phonetics.ukphone)
    if (!isOther && !hasPhonetics) return undefined
    await customDictDB.words.put({
      ...word,
      ...(isOther ? { oldNames: undefined, replacedAt: time } : {}),
      ...(hasPhonetics ? phonetics : {}),
      nameAt: time,
      updatedAt: time,
    })
    return word.dict
  })
  if (dictId) await showChange([dictId])
}

/** The row stays with a mark, so that a backup from before does not bring the word back. */
export async function deleteCustomWord(id: string, now = Date.now()) {
  const dictId = await changeWord(id, { deleted: true }, now)
  if (dictId) await showChange([dictId])
}

/** Puts a removed word back, unless the dictionary has it again. */
export async function restoreCustomWord(id: string, now = Date.now()) {
  const dictId = await changeCustomDicts(async () => {
    const word = await customDictDB.words.get(id)
    if (!word?.deleted) return undefined
    const rows = await wordsOf(word.dict).toArray()
    if (rows.some((row) => !row.deleted && toNameKey(row.name) === toNameKey(word.name))) return undefined
    await customDictDB.words.put({ ...word, deleted: undefined, updatedAt: timeAfter(word, now) })
    return word.dict
  })
  if (dictId) await showChange([dictId])
}

/** The time and a random part: two computers that both add a word must not give it the same id. */
const createWordId = (dictId: string, now: number) => `${dictId}:${now.toString(36)}${createId().split('-')[1].slice(0, 6)}`

/** At the end of the last chapter, or in a new one when that is full. */
export async function addCustomWord(dictId: string, word: NewWord, now = Date.now()): Promise<string> {
  const id = createWordId(dictId, now)
  // The place is looked up in the same transaction: another tab may be adding a word as well.
  await changeCustomDicts(async () => {
    const rows = await wordsOf(dictId).toArray()
    const lastChapter = rows.reduce((max, row) => Math.max(max, row.chapter), 0)
    const inLast = rows.filter((row) => row.chapter === lastChapter && !row.deleted).length
    const chapter = word.chapter ?? (inLast >= CHAPTER_LENGTH ? lastChapter + 1 : lastChapter)
    const order = rows.reduce((max, row) => Math.max(max, row.order), -1) + 1
    const { name, trans, usphone, ukphone } = word
    await customDictDB.words.add({ id, dict: dictId, name, trans, usphone, ukphone, chapter, order, updatedAt: now })
  })
  await showChange([dictId])
  return id
}

/**
 * Gives the dictionary these words in this order, and takes out the `removed` ones. Other words are from the user and stay.
 * A word that stays keeps its row, so that its records and its former spellings stay with it, and one that comes back gets
 * its old row.
 */
export async function setCustomWords(
  dictId: string,
  words: (NewWord & { chapter: number })[],
  removed: ReadonlySet<string>,
  now = Date.now(),
) {
  await changeCustomDicts(async () => {
    const rows = await wordsOf(dictId).toArray()
    const rowByKey = new Map<string, ICustomWord>()
    rows.forEach((row) => {
      const key = toNameKey(row.name)
      const other = rowByKey.get(key)
      if (!other || (other.deleted && (!row.deleted || row.updatedAt > other.updatedAt))) rowByKey.set(key, row)
    })
    const kept = new Set<string>()
    const changed: ICustomWord[] = []
    words.forEach(({ name, trans, usphone, ukphone, chapter }, order) => {
      const old = rowByKey.get(toNameKey(name))
      const next = { name: old?.name ?? name, trans, usphone, ukphone, chapter, order }
      if (!old) return changed.push({ ...next, id: createWordId(dictId, now), dict: dictId, updatedAt: now })
      kept.add(old.id)
      const isSame =
        !old.deleted &&
        old.trans.join('\n') === trans.join('\n') &&
        old.usphone === usphone &&
        old.ukphone === ukphone &&
        old.chapter === chapter &&
        old.order === order
      if (!isSame) changed.push({ ...old, ...next, deleted: undefined, updatedAt: timeAfter(old, now) })
    })
    const lastChapter = Math.max(0, ...words.map(({ chapter }) => chapter))
    let order = words.length
    rows
      .sort((a, b) => a.order - b.order)
      .forEach((row) => {
        if (row.deleted || kept.has(row.id)) return
        if (removed.has(row.name)) return changed.push({ ...row, deleted: true, updatedAt: timeAfter(row, now) })
        // The user has added it. It comes after the others, as before.
        const next = { ...row, chapter: Math.min(row.chapter, lastChapter), order: order++ }
        if (next.chapter !== row.chapter || next.order !== row.order) changed.push({ ...next, updatedAt: timeAfter(row, now) })
      })
    await customDictDB.words.bulkPut(changed)
  })
  await showChange([dictId])
}

/** Merges the dictionaries of a backup, and lets the pages know them. */
export async function mergeCustomDictBackup(backup: CustomDictBackup): Promise<{ preview: CustomDictPreview; undo?: () => Promise<void> }> {
  const { preview, undo } = await mergeCustomDicts(backup)
  if (!undo) return { preview }
  await showChange()
  return {
    preview,
    undo: async () => {
      await undo()
      // The only place where rows go away. The file in the folder may have more now.
      const { rows } = await describeCustomDicts()
      noteRemainingDicts(Object.fromEntries(backup.dicts.map(({ id }) => [id, rows[id] ?? 0])))
      await showChange()
    },
  }
}
