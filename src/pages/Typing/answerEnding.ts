/** How long after an answer the rest of a longer spelling may begin, and its keys may come one after the other, in milliseconds. */
const ENDING_TIME = 700

/**
 * What can still be typed after a right answer: the `th` of "April 24th", or the "pounds" of "£45 pounds". It is no mistake in the next
 * one. A key that fits is held back until it is clear whose it is. It never stays away for long: without another key, it goes to the
 * word on show, if that begins with it.
 */
export class AnswerEnding<Key> {
  private texts: string[] = []
  private until = 0
  private held: { letter: string; key: Key }[] = []
  private timer?: ReturnType<typeof setTimeout>

  /** With `isLate`, the answer was finished by a break, and its writer may come back a little later. */
  begin(texts: string[], isLate = false) {
    this.clear()
    this.texts = texts.map((text) => text.toLowerCase())
    this.until = Date.now() + (isLate ? 2 * ENDING_TIME : ENDING_TIME)
  }

  clear() {
    clearTimeout(this.timer)
    this.texts = []
    this.held = []
  }

  get isOpen() {
    return this.texts.length > 0
  }

  /** Whether the letter can be a part of it. Without `onRelease`, no word waits for the letter, and it is not held back. */
  take(letter: string, key: Key, onRelease?: () => void): boolean {
    const rest = this.texts.filter((text) => text[0] === letter.toLowerCase()).map((text) => text.slice(1))
    if (rest.length === 0 || Date.now() > this.until) return false
    this.texts = rest
    this.until = Date.now() + ENDING_TIME
    if (!onRelease) return true
    this.held.push({ letter, key })
    clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      // All of it has come.
      if (this.texts.includes('')) this.clear()
      else onRelease()
    }, ENDING_TIME)
    return true
  }

  /** Ends it. The keys come back that are the beginning of the word on show, together with the letter that comes now. */
  release(isBeginning: (letters: string) => boolean, letter = ''): Key[] {
    const { held } = this
    this.clear()
    return held.length > 0 && isBeginning(held.map((item) => item.letter).join('') + letter) ? held.map(({ key }) => key) : []
  }
}
