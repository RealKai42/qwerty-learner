/** The spelling that is looked up. "The" and "the" are the same word, but "US" and "us" are not. */
const getSpelling = (word: string) => (word === 'I' || /[A-Z].*[A-Z]/.test(word) ? word : word.toLowerCase())

/** What to look up in Youdao for a word of a sentence. It has only some of the words with a hyphen, so those are read in parts. */
export function getSpokenWords(word: string): string[] {
  const core = word
    .replace(/[‘’]/g, "'")
    .replace(/^[^A-Za-z0-9$£€]+/, '')
    .replace(/[^A-Za-z0-9%]+$/, '')
  return core
    .split(/[-/—–]+/)
    .filter(Boolean)
    .map(getSpelling)
}
