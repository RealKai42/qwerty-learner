import type { IStudy, StudyWord, TextView } from '@/utils/db/study'

/* The way through an article whose words are learned before it is read. Every step gives a new state, which is saved. */

type Line = { id: number; text: string; code?: string }

/** More words than these in one go tire. The rest comes after them. */
export const MAX_AT_ONCE = 16

export const createStudy = (): IStudy => ({ step: 'new', starts: [], unit: 0, words: [], results: {} })

/** For a look at the words of an article that is read or typed already. */
export const beginChoice = (study = createStudy()): IStudy => (study.step === 'new' ? study : { ...study, step: 'new', before: study.step })
/** A look at the words alone changes nothing. */
export const leaveChoice = (study: IStudy): IStudy =>
  study.step === 'new' && study.before ? { ...study, step: study.before, before: undefined } : study

/** The sentences of each section, from the first to the one after the last. One whose sentences are gone is empty. */
export function getSections({ starts }: IStudy, lines: Line[]): [from: number, to: number][] {
  const places = new Map(lines.map(({ id }, index) => [id, index]))
  if (starts.length === 0) return [[0, lines.length]]
  const froms: number[] = [0]
  // An edited text can have its sentences in another order.
  starts.slice(1).forEach((start, index) => {
    const place = start === null ? lines.length : (places.get(start) ?? lines.length)
    froms.push(Math.max(froms[index], place))
  })
  return froms.map((from, index) => [from, froms[index + 1] ?? lines.length])
}

/** The first sentence of each section that has any. */
export const getStarts = (study: IStudy, lines: Line[]) => getSections(study, lines).flatMap(([from, to]) => (to > from ? from : []))

/** The section of the sentence `index`. */
export const getUnitAt = (study: IStudy, lines: Line[], index: number) =>
  Math.max(
    0,
    getSections(study, lines).findIndex(([from, to]) => index >= from && index < to),
  )

export function getSectionWords(study: IStudy, lines: Line[], unit = study.unit): StudyWord[] {
  const [from, to] = getSections(study, lines)[unit] ?? [0, 0]
  const ids = new Set(lines.slice(from, to).map(({ id }) => id))
  return study.words.filter(({ line }) => ids.has(line))
}

/** The number of the section of each word, which is also its chapter. */
export function getUnits(study: IStudy, lines: Line[]): Map<string, number> {
  const units = new Map<number, number>()
  getSections(study, lines).forEach(([from, to], unit) => lines.slice(from, to).forEach(({ id }) => units.set(id, unit)))
  return new Map(study.words.map(({ name, line }) => [name, units.get(line) ?? 0]))
}

/** "constructor" is a word, and every object has one. */
export const getResult = ({ results }: Pick<IStudy, 'results'>, name: string) =>
  Object.prototype.hasOwnProperty.call(results, name) ? results[name] : undefined

export const getUnlearned = ({ results, words }: IStudy, among = words) => among.filter(({ name }) => !getResult({ results }, name))

/** The words to practice now. */
export function getCurrentWords(study: IStudy, lines: Line[]): StudyWord[] {
  const { extra } = study
  if (extra) return study.words.filter(({ name }) => extra.includes(name))
  const words = getSectionWords(study, lines)
  const rest = getUnlearned(study, words)
  return rest.length > 0 ? rest : words
}

/** Without what belongs to the words or the reading of before. */
const clear = (study: IStudy): IStudy => ({
  ...study,
  play: undefined,
  extra: undefined,
  isPaused: undefined,
  seen: undefined,
})

/** The first step of a section, which has nothing to learn when all of its words are known. */
const enter = (study: IStudy, lines: Line[], canLearn = true): IStudy => ({
  ...study,
  step: canLearn && getUnlearned(study, getSectionWords(study, lines)).length > 0 ? 'words' : 'text',
})

type Start = Pick<IStudy, 'starts' | 'words' | 'dict'>

/** After the words are chosen. */
export const startLearning = (start: Start, lines: Line[], view?: TextView, index = 0): IStudy => {
  const study = { ...createStudy(), ...start, view }
  return enter({ ...study, unit: getUnitAt(study, lines, index) }, lines)
}

/** Without the words. Those that may be new are only marked, and the ones that are looked up can be learned. */
export const startText = (starts: IStudy['starts'], lines: Line[], marks: string[], view?: TextView, index = 0): IStudy => {
  const study: IStudy = { ...createStudy(), step: 'text', starts, view, marks, isWithoutWords: true }
  return { ...study, unit: getUnitAt(study, lines, index) }
}

/** The next section with something to read, or the end. */
export function goOn(study: IStudy, lines: Line[], { canLearn = true } = {}): IStudy {
  const sections = getSections(study, lines)
  const unit = sections.findIndex(([from, to], index) => index > study.unit && to > from)
  if (unit < 0) return { ...clear(study), step: 'end' }
  return enter({ ...clear(study), unit, isWithoutWords: study.isWithoutWords }, lines, canLearn)
}

/** The next section that has words to learn, for someone who learns them. The typing stops before it. */
export function findNextToLearn(study: IStudy, lines: Line[]): number | undefined {
  if (study.isWithoutWords) return undefined
  const sections = getSections(study, lines)
  for (let unit = study.unit + 1; unit < sections.length; unit++) {
    const [from, to] = sections[unit]
    if (to > from && getUnlearned(study, getSectionWords(study, lines, unit)).length > 0) return from
  }
}

export const hasNext = (study: IStudy, lines: Line[]) =>
  getSections(study, lines).some(([from, to], unit) => unit > study.unit && to > from)

/** How many words the next section has to learn. */
export function countLearnable(study: IStudy, lines: Line[]): number {
  const next = goOn(study, lines)
  return next.step === 'words' ? getUnlearned(next, getSectionWords(next, lines)).length : 0
}

/** Another section, whose words are not asked for. */
export const goToUnit = (study: IStudy, unit: number): IStudy => ({ ...clear(study), unit, step: 'text' })

/** The words of this section that were looked up. After the end, those of all. */
export function getLooked(study: IStudy, lines: Line[]): StudyWord[] {
  const { looked = [] } = study
  if (study.step === 'end') return looked
  const [from, to] = getSections(study, lines)[study.unit] ?? [0, 0]
  const ids = new Set(lines.slice(from, to).map(({ id }) => id))
  return looked.filter(({ line }) => ids.has(line))
}

/** The words are done. When the user has left the rest of them out, there is no result to look at. `rest` was not even copied. */
export function finishWords(study: IStudy, lines: Line[], missed: string[], rest?: string[]): IStudy {
  const results = { ...study.results }
  getCurrentWords(study, lines).forEach(({ name }) => {
    if (!rest?.includes(name)) results[name] = missed.includes(name) ? 'missed' : 'ok'
  })
  const next = { ...study, results, play: undefined }
  return rest ? leaveResult(next, lines) : { ...next, step: 'result' }
}

/** Where the words lead: to their section, back to the place in the text, or on. */
export function leaveResult(study: IStudy, lines: Line[]): IStudy {
  if (study.isPaused) return { ...study, step: 'text', isPaused: undefined, extra: undefined, play: undefined }
  if (study.extra) return goOn(study, lines)
  return { ...study, step: 'text', play: undefined, seen: undefined }
}

/** In the order of the text. */
export const sortWords = (words: StudyWord[], lines: Line[]) => [...words].sort(byPlace(lines))

const byPlace = (lines: Line[]) => {
  const places = new Map(lines.map(({ id }, index) => [id, index]))
  return (a: StudyWord, b: StudyWord) => (places.get(a.line) ?? 0) - (places.get(b.line) ?? 0) || a.at - b.at
}

/** Practices the words that were looked up, and comes back to the text after them. The first ones are enough for one go. */
export function learnLooked(study: IStudy, lines: Line[]): IStudy {
  const looked = getLooked(study, lines)
  const known = new Set(study.words.map(({ name }) => name))
  const now = looked.slice(0, MAX_AT_ONCE).map(({ name }) => name)
  return {
    ...study,
    step: 'words',
    words: sortWords([...study.words, ...looked.filter(({ name }) => !known.has(name))], lines),
    extra: now,
    looked: study.looked?.filter(({ name }) => !now.includes(name)),
    // After the end, they lead back to it.
    isPaused: study.step === 'end' ? undefined : true,
    end: study.end && { ...study.end, isPracticed: true },
    play: undefined,
  }
}

/** From the end: the words that were left out, or all of them once more. */
export function learnAgain(study: IStudy, words: StudyWord[]): IStudy {
  const isRest = getUnlearned(study).length > 0
  return { ...study, step: 'words', play: undefined, extra: words.slice(0, isRest ? MAX_AT_ONCE : undefined).map(({ name }) => name) }
}

/** The text once more, but not its words. */
export const readAgain = (study: IStudy, view: TextView): IStudy => ({
  ...clear(study),
  unit: 0,
  step: 'text',
  view,
  looked: undefined,
  end: undefined,
})

/** The same words and sections from the start. */
export const restartStudy = (study: IStudy, lines: Line[]): IStudy =>
  study.step === 'new' || study.step === 'typing'
    ? study
    : enter({ ...clear(study), unit: 0, results: {}, looked: undefined, end: undefined }, lines, !study.isWithoutWords)

/** For an article that was only typed so far, or whose words were only looked at. `starts` are for a text without sections. */
export function toTextStudy(study: IStudy | undefined, lines: Line[], starts: number[], index: number): IStudy {
  const old = study ?? createStudy()
  const next: IStudy = {
    ...old,
    step: 'text',
    view: 'type',
    starts: old.starts.length > 0 ? old.starts : starts.map((start) => lines[start].id),
    choice: undefined,
    count: undefined,
  }
  return { ...next, unit: getUnitAt(next, lines, index) }
}

/** The user has changed the words in the middle, or the text: `before` has the sentences until then. */
export function changeWords(
  study: IStudy,
  lines: Line[],
  { words, starts }: Pick<IStudy, 'words' | 'starts'>,
  before: Line[] = lines,
): IStudy {
  const names = new Set(words.map(({ name }) => name))
  const isLeft = (name: string) => names.has(name)
  const next: IStudy = { ...study, words, starts, play: undefined, extra: study.extra?.filter(isLeft) }
  const current = getCurrentWords(next, lines).map(({ name }) => name)
  const isEmpty = current.length === 0
  if (next.step === 'result') return isEmpty ? leaveResult(next, lines) : next
  if (next.step !== 'words') return next
  // Nothing is left to learn here.
  const isDone = next.extra ? isEmpty : getUnlearned(next, getSectionWords(next, lines)).length === 0
  if (isDone) return leaveResult(next, lines)
  return study.play ? keepPlay(next, lines, study.play, current, new Set(getCurrentWords(study, before).map(({ name }) => name))) : next
}

/** The new words of an edited text. `isLearning`: the words of this section were being learned before the edit. */
export function addWords(study: IStudy, lines: Line[], words: StudyWord[], isLearning: boolean): IStudy {
  const names = new Set(study.words.map(({ name }) => name))
  const ids = new Set(lines.map(({ id }) => id))
  const added = words.filter(({ name, line }) => !names.has(name) && ids.has(line))
  if (added.length === 0) return study
  const next = changeWords(study, lines, { words: sortWords([...study.words, ...added], lines), starts: study.starts })
  // The edit can have taken all of them, which led to the text.
  return isLearning && next.step === 'text' && next.seen === undefined ? enter(next, lines) : next
}

/** The practice goes on where it was. New words come at the end, but they have to be copied first. */
function keepPlay(study: IStudy, lines: Line[], play: NonNullable<IStudy['play']>, current: string[], before: ReadonlySet<string>): IStudy {
  const isCurrent = (name: string) => current.includes(name)
  const added = current.filter((name) => !before.has(name))
  if (added.length > 0 && play.pass === 2) return study
  const missed = play.missed.filter(isCurrent)
  const queue = [...play.queue.filter(isCurrent), ...added]
  if (queue.length > 0) return { ...study, play: { pass: play.pass, queue, missed } }
  return play.pass === 1 ? { ...study, play: { pass: 2, queue: current, missed } } : finishWords(study, lines, missed)
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** After the text was edited. The words stay where they are, or go to another sentence that has them. */
export function moveToText(study: IStudy, before: Line[], after: Line[]): IStudy {
  const lineById = new Map(after.map((line) => [line.id, line]))
  const move = (word: StudyWord): StudyWord[] => {
    const same = lineById.get(word.line)
    if (same?.text.slice(word.at, word.at + word.form.length) === word.form) return [word]
    const pattern = new RegExp(`(^|[^A-Za-z])${escape(word.form)}(?![A-Za-z])`)
    for (const { id, text, code } of [...(same ? [same] : []), ...after]) {
      const match = code === undefined ? pattern.exec(text) : null
      if (match) return [{ ...word, line: id, at: match.index + match[1].length }]
    }
    return []
  }
  const placeBefore = new Map(before.map(({ id }, index) => [id, index]))
  // A section begins with the first of its sentences that is still there.
  const starts = study.starts.map((start) => {
    if (start === null || lineById.has(start)) return start
    return before.slice(placeBefore.get(start) ?? before.length).find(({ id }) => lineById.has(id))?.id ?? null
  })
  const words = study.words.flatMap(move)
  const seen = study.seen !== undefined && lineById.has(study.seen) ? study.seen : undefined
  return changeWords({ ...study, looked: study.looked?.flatMap(move), seen }, after, { words, starts }, before)
}

/** The user can correct or delete the words on the page of the dictionary too. */
export function followDictionary(
  study: IStudy,
  lines: Line[],
  names: ReadonlySet<string>,
  getNewName: (name: string) => string | undefined,
): IStudy {
  if (study.words.every(({ name }) => names.has(name))) return study
  const rename = (name: string) => (names.has(name) ? name : (getNewName(name) ?? name))
  const words = study.words.map((word) => ({ ...word, name: rename(word.name) }))
  const { play } = study
  const results = Object.fromEntries(Object.entries(study.results).map(([name, result]) => [rename(name), result]))
  const renamed: IStudy = {
    ...study,
    words,
    results,
    extra: study.extra?.map(rename),
    play: play && { ...play, queue: play.queue.map(rename), missed: play.missed.map(rename) },
  }
  return changeWords(renamed, lines, { words: words.filter(({ name }) => names.has(name)), starts: study.starts })
}
