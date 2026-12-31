/** A word of a sentence. From `start` to `end` it is without the punctuation around it. */
type Part = { characters: string[]; start: number; end: number }

/** Finds which words of a sentence are targets, by their index. A target is a word or a phrase, in lower case. */
export function findTargets(words: Part[], targets: string[] = []): Set<number> {
  const found = new Set<number>()
  targets.forEach((target) => {
    const count = target.split(' ').length
    for (let first = 0; first + count <= words.length; first++) {
      // Punctuation inside of it is left, so that "look, at" is no "look at".
      const run = words.slice(first, first + count).map(({ characters, start, end }, index) => {
        return characters.slice(index === 0 ? start : 0, index === count - 1 ? end : undefined).join('')
      })
      if (run.join(' ').toLowerCase() === target) run.forEach((_, index) => found.add(first + index))
    }
  })
  return found
}
