import type { WordEntry, WordIndex } from './wordIndex'

/* Finds the word of the dictionaries that belongs to what is written in a text, and how difficult it is. */

const VOWEL = /[aeiouy]/
/** Words in -ly that do not mean the same as the word before it. */
const LONELY = new Set('hardly lately shortly barely nearly likely early scarcely badly highly'.split(' '))
const CONTRACTION = /(n't|^cannot|'(re|ll|ve|d|m))$/
/** As difficult as a word that nobody has heard of. */
const UNKNOWN_LEVEL = 9

/** These are words of their own more often than forms of "smell" and "ring". */
const NO_FORMS = new Set(['smelt', 'rung'])

const isVerb = (entry: WordEntry) => entry.isVerb
const isAdjective = (entry: WordEntry) => entry.isAdjective
const takesS = (entry: WordEntry) => entry.isVerb || entry.isNoun || entry.isPlural

/** The words that this can be a regular or irregular form of, the likely ones first. */
export function findLemmas(index: WordIndex, word: string): string[] {
  const found = NO_FORMS.has(word) ? [] : index.getIrregular(word).filter((key) => index.has(key))
  const add = (key: string, isRight: (entry: WordEntry) => boolean) => {
    const entry = key.length > 1 && key !== word && !found.includes(key) ? index.find(key) : undefined
    if (!entry) return
    // The meanings of a word do not always list its verb.
    const isMissingVerb = isRight === isVerb && key.length > 3 && entry.isTaught && !key.endsWith('s')
    // "currents" can only be from the noun "current", which has just its adjective.
    const isMissingNoun = isRight === takesS && entry.isTaught && entry.isAdjective && !entry.isParticle && !index.has(word)
    if (isRight(entry) || isMissingVerb || isMissingNoun) found.push(key)
  }
  if (/ies$/.test(word)) add(`${word.slice(0, -3)}y`, takesS)
  if (/(s|x|z|ch|sh|o)es$/.test(word)) add(word.slice(0, -2), takesS)
  if (/s$/.test(word) && !/(ss|us|is)$/.test(word)) add(word.slice(0, -1), takesS)

  const ending = /(ed|ing)$/.exec(word)?.[0]
  const stem = ending && word.slice(0, -ending.length)
  if (stem && VOWEL.test(stem)) {
    if (ending === 'ed' && stem.endsWith('i')) add(`${stem.slice(0, -1)}y`, isVerb)
    if (ending === 'ing' && stem.endsWith('y')) add(`${stem.slice(0, -1)}ie`, isVerb)
    const isShort = /[^aeiou][aeiou][bdgmnprt]$/.test(stem) && stem.length < 5
    // "slated" is only from "slate", because "slat" makes "slatted".
    const isOnlyLong = isShort && /^[^aeiou]*[aeiou][^aeiou]$/.test(stem) && index.has(`${stem}e`)
    // "stopped" is from "stop", "hoping" from "hope", and "filled" from "fill".
    const candidates = /([bdfgklmnprtvz])\1$/.test(stem)
      ? [stem, stem.slice(0, -1)]
      : isOnlyLong
        ? [`${stem}e`]
        : isShort
          ? [`${stem}e`, stem]
          : [stem, `${stem}e`]
    candidates.forEach((key) => add(key, isVerb))
  }

  const degree = /(er|est)$/.exec(word)?.[0]
  if (degree) {
    const stem = word.slice(0, -degree.length)
    add(stem, isAdjective)
    add(`${stem}e`, isAdjective)
    if (stem.endsWith('i')) add(`${stem.slice(0, -1)}y`, isAdjective)
    if (/(.)\1$/.test(stem)) add(stem.slice(0, -1), isAdjective)
  }
  return found
}

/** The words that it is made of. Whoever knows "careful" can guess "carefully". */
function findBases(index: WordIndex, word: string): string[] {
  const found: string[] = []
  const add = (key: string) => {
    if (key.length > 2 && index.has(key) && !found.includes(key)) found.push(key)
  }
  if (/ily$/.test(word)) add(`${word.slice(0, -3)}y`)
  if (/bly$/.test(word)) add(`${word.slice(0, -1)}e`)
  if (/ly$/.test(word)) add(word.slice(0, -2))
  if (/ically$/.test(word)) add(word.slice(0, -4))
  if (/iness$/.test(word)) add(`${word.slice(0, -5)}y`)
  if (/ness$/.test(word)) add(word.slice(0, -4))
  if (/less$/.test(word)) add(word.slice(0, -4))
  if (/^un/.test(word)) add(word.slice(2))
  if (/^non-?/.test(word)) add(word.replace(/^non-?/, ''))
  if (/^re/.test(word) && word.length > 6) add(word.replace(/^re-?/, ''))
  const doer = /ers?$/.test(word) ? word.replace(/ers?$/, '') : ''
  if (doer) [doer, `${doer}e`, ...(/(.)\1$/.test(doer) ? [doer.slice(0, -1)] : [])].forEach((key) => index.find(key)?.isVerb && add(key))
  return found
}

export type Resolved = {
  /** The word of the dictionaries, in lower case. */
  key: string
  level: number
}

const getLevel = (index: WordIndex, key: string) => index.find(key)?.level ?? UNKNOWN_LEVEL
const byLevel = (index: WordIndex, keys: string[]) => [...keys].sort((a, b) => getLevel(index, a) - getLevel(index, b))

/** Nothing for what no dictionary has. */
export function resolve(index: WordIndex, written: string): Resolved | undefined {
  // The dictionaries have "naive" and "cliche" without their accents.
  const word = written
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/’/g, "'")
    .replace(/'s$/, '')
    .replace(/s'$/, 's')
  if (CONTRACTION.test(word) || word === "let's") return { key: word, level: 0 }
  const lemmas = findLemmas(index, word)
  const parts = word.split('-').filter(Boolean)
  const resolveParts = () => {
    const resolved = parts.map((part) => resolve(index, part))
    return resolved.every((part): part is Resolved => !!part) ? resolved : undefined
  }

  const own = index.find(word)
  if (own) {
    let { key, level } = own
    // "interested" is a word of its own, and also a form of "interest". It is as difficult as the easier one.
    const [lemma] = byLevel(index, lemmas)
    const isOwnWord = own.isTaught || own.isCommon
    if (lemma && (!isOwnWord || getLevel(index, lemma) <= level)) {
      level = Math.min(level, getLevel(index, lemma))
      if (!own.isTaught) key = lemma
    }
    const isPlainEnding = /ly$|ness$/.test(word) && !LONELY.has(word)
    if (!own.isTaught || isPlainEnding) findBases(index, word).forEach((base) => (level = Math.min(level, getLevel(index, base))))
    if (parts.length > 1 && !own.isTaught) {
      const resolved = resolveParts()
      if (resolved) level = Math.min(level, Math.max(...resolved.map((part) => part.level)))
    }
    return { key, level }
  }
  if (lemmas.length > 0) {
    const [key] = byLevel(index, lemmas)
    return { key, level: getLevel(index, key) }
  }
  // The meaning of "sought" does not explain "unsought", nor the one of "care" "careless".
  const isTurned = (base: string) => word.endsWith(base) && /^(un|non-?|re-?)$/.test(word.slice(0, -base.length))
  const [base] = /less$/.test(word)
    ? []
    : byLevel(
        index,
        findBases(index, word).filter((base) => !isTurned(base)),
      )
  if (base) return { key: base, level: getLevel(index, base) }
  if (parts.length > 1 && parts.every((part) => part.length > 2 && index.has(part))) {
    const hardest = resolveParts()?.sort((a, b) => b.level - a.level)[0]
    if (hardest && hardest.key.length > 3) return hardest
  }
  return undefined
}
