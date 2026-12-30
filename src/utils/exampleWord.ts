export type SentencePart = { text: string; isWord: boolean }

const isLetter = (character: string | undefined) => character !== undefined && /\p{L}/u.test(character)
const isWordChar = (character: string | undefined) => character !== undefined && /[\p{L}-]/u.test(character)

/**
 * A sentence in parts, to show its word or phrase apart.
 * - Single word of letters: matches whole words of the sentence.
 * - Multi-word string: matched at letter/hyphen boundaries so parts never match inside hyphenated compounds.
 * - Single word with apostrophe/period (such as o'clock or a.m.): matched at letter boundaries.
 * - Array of strings (for split/separable phrases, e.g. ["keep", "posted"]): matched sequentially left-to-right at letter/hyphen boundaries.
 * scripts/check-dicts.js finds the word or phrase the same way.
 */
export function splitAtWord(sentence: string, form: string | string[]): SentencePart[] {
  if (Array.isArray(form)) {
    const lower = sentence.toLowerCase()
    const parts: SentencePart[] = []
    let from = 0
    for (const rawPart of form) {
      const piece = rawPart.toLowerCase()
      if (!piece) return [{ text: sentence, isWord: false }]
      let at = lower.indexOf(piece, from)
      while (at >= 0) {
        const end = at + piece.length
        if (!isWordChar(lower[at - 1]) && !isWordChar(lower[end])) break
        at = lower.indexOf(piece, at + 1)
      }
      if (at < 0) return [{ text: sentence, isWord: false }]
      const end = at + piece.length
      if (at > from) parts.push({ text: sentence.slice(from, at), isWord: false })
      parts.push({ text: sentence.slice(at, end), isWord: true })
      from = end
    }
    if (from < sentence.length) parts.push({ text: sentence.slice(from), isWord: false })
    return parts
  }
  if (/^\p{L}+(?:-\p{L}+)*$/u.test(form)) {
    return sentence.split(/(\p{L}+(?:-\p{L}+)*)/u).map((text) => ({ text, isWord: text.toLowerCase() === form }))
  }
  const isBoundary = /\s/.test(form) ? isWordChar : isLetter
  const lower = sentence.toLowerCase()
  const parts: SentencePart[] = []
  let from = 0
  let at = form ? lower.indexOf(form) : -1
  while (at >= 0) {
    const end = at + form.length
    if (isBoundary(lower[at - 1]) || isBoundary(lower[end])) {
      at = lower.indexOf(form, at + 1)
      continue
    }
    parts.push({ text: sentence.slice(from, at), isWord: false }, { text: sentence.slice(at, end), isWord: true })
    from = end
    at = lower.indexOf(form, end)
  }
  parts.push({ text: sentence.slice(from), isWord: false })
  return parts
}

/** The articles that the dictionaries put before a noun. */
const ARTICLES: Record<string, RegExp> = {
  de: /^(?:der|die|das) /,
  fr: /^(?:(?:le|la|les) |l')/,
  es: /^(?:el|la|los|las) /,
  it: /^(?:(?:il|lo|la|i|gli|le) |l')/,
  pt: /^(?:o|a|os|as) /,
}

/** How a word is looked for in its sentence when the example has no `form`: a noun without its article, which changes. */
export const toForm = (word: string, lang?: string) => {
  const article = lang === undefined ? undefined : ARTICLES[lang]
  return (article ? word.replace(article, '') : word).toLowerCase()
}

/**
 * The words to type that have the word of a sentence in them, in lower case. They go from space to space, without the
 * punctuation around them, as in SentenceTyper. So brigand's is one for brigand, and 60-watt one for watt.
 */
export function findTypedWords(sentence: string, form: string | string[]): string[] {
  if (Array.isArray(form) || /\s/.test(form)) {
    const tokens = splitAtWord(sentence, form)
      .filter(({ isWord }) => isWord)
      .flatMap(({ text }) => text.split(/\s+/))
      .map((part) => part.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ''))
      .filter(Boolean)
    return Array.from(new Set(tokens))
  }
  const parts = sentence.split(/\s+/).filter((part) => splitAtWord(part, form).some(({ isWord }) => isWord))
  return Array.from(new Set(parts.map((part) => part.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ''))))
}
