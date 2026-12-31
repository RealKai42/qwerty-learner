/** See scripts/studyWords.js, which writes it. */
export type IndexFile = { words: string; codes: string; forms: Record<string, string[]> }

const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

/** What is known of every English word without its meaning. */
export type WordEntry = {
  key: string
  /** From 0 for junior high school to 5 for the most difficult exams. The rarest words have 6. */
  level: number
  isVerb: boolean
  isNoun: boolean
  /** Or an adverb. */
  isAdjective: boolean
  isPlural: boolean
  /** An adverb, a conjunction or a preposition, which is never a name. */
  isParticle: boolean
  /** Only written with a capital letter, as "March". */
  isName: boolean
  /** Whether a dictionary of an exam has it. */
  isTaught: boolean
  /** Whether it is one of the common words. */
  isCommon: boolean
}

export class WordIndex {
  private readonly places = new Map<string, number>()
  private readonly codes: string
  private readonly forms: Record<string, string[]>

  constructor({ words, codes, forms }: IndexFile) {
    words.split(' ').forEach((word, index) => this.places.set(word, index))
    this.codes = codes
    this.forms = forms
  }

  has(key: string) {
    return this.places.has(key)
  }

  find(key: string): WordEntry | undefined {
    const place = this.places.get(key)
    if (place === undefined) return undefined
    const code = DIGITS.indexOf(this.codes[place * 2]) * 64 + DIGITS.indexOf(this.codes[place * 2 + 1])
    const has = (bit: number) => (code & (1 << (bit + 3))) !== 0
    return {
      key,
      level: code & 7,
      isVerb: has(0),
      isNoun: has(1),
      isAdjective: has(2),
      isPlural: has(3),
      isParticle: has(4),
      isName: has(5),
      isTaught: has(6),
      isCommon: has(7),
    }
  }

  /** The words that this is an irregular form of: "run" for "ran". */
  getIrregular(form: string): string[] {
    return Object.prototype.hasOwnProperty.call(this.forms, form) ? this.forms[form] : []
  }

  /** The file with the meaning of a word. */
  getPart(key: string): string | undefined {
    const level = this.find(key)?.level
    return level === undefined ? undefined : level < 5 ? `${level}` : `${level}${key[0]}`
  }
}
