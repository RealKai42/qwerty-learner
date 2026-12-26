export type SentencePart = { text: string; isWord: boolean }

const isLetter = (character: string | undefined) => character !== undefined && /[A-Za-z]/.test(character)

/**
 * A sentence in parts, to show its word apart. A word of letters is a whole word of the sentence. A word with an
 * apostrophe or a period, such as o'clock or a.m., is looked for as written, with no letter next to it.
 * scripts/check-dicts.js finds the word the same way.
 */
export function splitAtWord(sentence: string, form: string): SentencePart[] {
  if (/^[a-z]+(?:-[a-z]+)*$/.test(form)) {
    return sentence.split(/([A-Za-z]+(?:-[A-Za-z]+)*)/).map((text) => ({ text, isWord: text.toLowerCase() === form }))
  }
  const lower = sentence.toLowerCase()
  const parts: SentencePart[] = []
  let from = 0
  let at = form ? lower.indexOf(form) : -1
  while (at >= 0) {
    const end = at + form.length
    if (isLetter(lower[at - 1]) || isLetter(lower[end])) {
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

/**
 * The words to type that have the word of a sentence in them, in lower case. They go from space to space, without the
 * punctuation around them, as in SentenceTyper. So brigand's is one for brigand, and 60-watt one for watt.
 */
export function findTypedWords(sentence: string, form: string): string[] {
  const parts = sentence.split(/\s+/).filter((part) => splitAtWord(part, form).some(({ isWord }) => isWord))
  return Array.from(new Set(parts.map((part) => part.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ''))))
}
