/** The rules of guessing a word from its phrases. Nothing in here needs a browser. */

/** A text with one gap, written as `_`, and its translation. */
export type Clue = readonly [en: string, zh: string]

export type Question = {
  word: string
  /** From the least known use of the word to the most typical one. */
  clues: readonly [Clue, Clue, Clue]
  sentence: Clue
  meaning: string
  note?: string
  /** The wrong words beside the right one. */
  options: readonly string[]
  /** Other words of this length that fit too, and up to which clue. */
  also?: Readonly<Record<string, number>>
  /** The same word in another spelling. */
  alt?: readonly string[]
}

export const TIERS = ['easy', 'standard', 'hard'] as const
export type Tier = (typeof TIERS)[number]

export type HintKind = 'clue' | 'translation' | 'sentence' | 'letters' | 'options' | 'translationAndLetter'

type Step = {
  /** What this step adds. The first one is there from the start. */
  hint?: HintKind
  /** How many of the clues of the tier are on show. */
  clues?: number
  hasTranslation?: boolean
  hasSentence?: boolean
  letters?: 'first' | 'half'
  hasOptions?: boolean
}

/** Which clues, as indexes, in the order in which they appear. */
const TIER_CLUES: Record<Tier, readonly number[]> = { easy: [2, 1], standard: [2, 1], hard: [0, 1, 2] }

export const TIER_STEPS: Record<Tier, readonly Step[]> = {
  easy: [
    { clues: 2, hasOptions: true },
    { hint: 'translation', hasTranslation: true },
    { hint: 'sentence', hasSentence: true },
  ],
  standard: [
    { clues: 2, hasTranslation: true, letters: 'first' },
    { hint: 'sentence', hasSentence: true },
    { hint: 'letters', letters: 'half' },
    { hint: 'options', hasOptions: true },
  ],
  hard: [
    { clues: 1 },
    { hint: 'clue', clues: 2 },
    { hint: 'clue', clues: 3 },
    { hint: 'sentence', hasSentence: true },
    { hint: 'translationAndLetter', hasTranslation: true, letters: 'first' },
    { hint: 'letters', letters: 'half' },
  ],
}

/** What the page says about the last guess. */
export type Feedback =
  | { kind: 'wrong'; word: string; hint?: HintKind }
  /** The word fits so far, but it is another one. */
  | { kind: 'alsoFits'; word: string; hint?: HintKind }
  /** Nearly spelled right. `letters` has the right ones, and `_` for the others. */
  | { kind: 'spelling'; letters: string }

export type Game = {
  question: Question
  tier: Tier
  /** The easiest tier that this word was on. */
  easiestTier: Tier
  /** Whether a hint or a guess was made on an earlier tier. */
  wasTried: boolean
  /** From 0, as an index of the steps of the tier. */
  step: number
  /** The hints from before the tier was changed. */
  earlierHints: number
  typed: string
  /** The words that were wrong. */
  tried: readonly string[]
  /** The options that were wrong. */
  crossed: readonly string[]
  feedback?: Feedback
  /** Counts the wrong guesses, so that the same one twice is seen as two. */
  wrongCount: number
  result?: 'guessed' | 'missed'
}

export const startGame = (question: Question, tier: Tier): Game => ({
  question,
  tier,
  easiestTier: tier,
  wasTried: false,
  step: 0,
  earlierHints: 0,
  typed: '',
  tried: [],
  crossed: [],
  wrongCount: 0,
})

/** What is on show. */
export function getView({ question, tier, step, result }: Game) {
  const shown: Step = Object.assign({}, ...TIER_STEPS[tier].slice(0, step + 1))
  const { word } = question
  const givenLength = shown.letters === 'half' ? Math.ceil(word.length / 2) : shown.letters === 'first' ? 1 : 0
  return {
    clues: TIER_CLUES[tier].slice(0, shown.clues).map((index) => question.clues[index]),
    // The use that was not a clue is something new at the end.
    otherUse: tier === 'hard' ? undefined : question.clues[0],
    hasTranslation: !!shown.hasTranslation || !!result,
    hasSentence: !!shown.hasSentence || !!result,
    hasOptions: !!shown.hasOptions,
    /** The first letters, which nobody has to type. */
    given: word.slice(0, givenLength),
    /** Missing at the last step. */
    nextHint: TIER_STEPS[tier][step + 1]?.hint,
  }
}

/** The letters in the gap. Typing the given ones again is fine, so `contract` after the given `c` is not `ccontract`. */
export function getLetters(game: Game): string {
  const { given } = getView(game)
  const { typed, question } = game
  if (given.startsWith(typed)) return given
  return (typed.startsWith(given) ? typed : given + typed).slice(0, question.word.length)
}

export const countHints = ({ earlierHints, step }: Game) => earlierHints + step

export function typeLetter(game: Game, letter: string): Game {
  if (game.result || getView(game).hasOptions) return game
  const { given } = getView(game)
  const typed = game.typed + letter
  // `honour` has no place in the gap of `honor`. With its last letter, it becomes the word that is asked for.
  const { word, alt } = game.question
  if (alt?.some((other) => other.length > word.length && other === getLetters(game) + letter))
    return { ...game, typed: word, feedback: undefined }
  if (getLetters(game).length >= game.question.word.length && !given.startsWith(typed)) return game
  return { ...game, typed, feedback: undefined }
}

export function eraseLetter(game: Game): Game {
  if (game.result || !game.typed) return game
  // What stands in the gap loses a letter with each press, also when the given letters were typed again.
  const typed = game.typed.slice(0, -1)
  const { given } = getView(game)
  return { ...game, typed: given.startsWith(typed) ? '' : typed }
}

/** One letter is another one, or two letters beside each other have changed places. */
export function isNearlyRight(guess: string, word: string): boolean {
  if (guess.length !== word.length) return false
  const wrong = Array.from(word, (_, index) => index).filter((index) => guess[index] !== word[index])
  if (wrong.length === 1) return true
  const [a, b] = wrong
  return wrong.length === 2 && b === a + 1 && guess[a] === word[b] && guess[b] === word[a]
}

/** The next step, or the answer after the last one. */
export function takeHint(game: Game): Game {
  if (game.result) return game
  const isLast = game.step >= TIER_STEPS[game.tier].length - 1
  if (isLast) return { ...game, typed: '', feedback: undefined, result: 'missed' }
  return { ...game, step: game.step + 1, typed: '', feedback: undefined }
}

const isAnswer = ({ word, alt }: Question, guess: string) => guess === word || !!alt?.includes(guess)

/** Whether there is a word to submit. Another spelling can be shorter, like `enrol`. */
export const canSubmit = (game: Game) => getLetters(game).length >= game.question.word.length || isAnswer(game.question, getLetters(game))

/** The word that is in the gap now. */
export function submit(game: Game): Game {
  const guess = getLetters(game)
  const { question, tier, step } = game
  if (game.result || getView(game).hasOptions || !canSubmit(game)) return game
  if (isAnswer(question, guess)) return { ...game, typed: '', feedback: undefined, result: 'guessed' }

  const { nextHint } = getView(game)
  const tried = game.tried.includes(guess) ? game.tried : [...game.tried, guess]
  if (tier === 'hard' && (question.also?.[guess] ?? 0) > step) {
    return { ...takeHint(game), tried, feedback: { kind: 'alsoFits', word: guess, hint: nextHint } }
  }
  const wrong = { ...game, tried, typed: '', wrongCount: game.wrongCount + 1 }
  // A slip costs no hint, but only once: the letters on show would tell the word one by one.
  if (isNearlyRight(guess, question.word) && !game.tried.includes(guess)) {
    const letters = Array.from(guess, (letter, index) => (letter === question.word[index] ? letter : '_')).join('')
    return { ...wrong, feedback: { kind: 'spelling', letters } }
  }
  // The user can go on trying at the last step.
  if (!nextHint) return { ...wrong, feedback: { kind: 'wrong', word: guess } }
  return { ...takeHint(wrong), feedback: { kind: 'wrong', word: guess, hint: nextHint } }
}

/** The options in an order that does not tell the answer, and stays the same for the word. */
export function getOptions({ word, options }: Question): string[] {
  const toNumber = (text: string) => Array.from(text).reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7)
  return [word, ...options].sort((a, b) => toNumber(a + word) - toNumber(b + word))
}

export function choose(game: Game, option: string): Game {
  const { question, crossed } = game
  if (game.result || !getView(game).hasOptions || crossed.includes(option)) return game
  if (option === question.word) return { ...game, feedback: undefined, result: 'guessed' }
  const wrong = { ...game, crossed: [...crossed, option], wrongCount: game.wrongCount + 1 }
  // Only the answer is left.
  if (wrong.crossed.length >= question.options.length) return { ...wrong, feedback: undefined, result: 'missed' }
  const { nextHint } = getView(game)
  return { ...(nextHint ? takeHint(wrong) : wrong), feedback: { kind: 'wrong', word: option, hint: nextHint } }
}

/**
 * Starts the word over on another tier. The hints so far still count, and so does the easiest tier. Before the first hint
 * or guess, the user is only choosing: the tier that is there when the page opens must not stand in the results.
 */
export function changeTier(game: Game, tier: Tier): Game {
  if (game.result || tier === game.tier) return game
  const wasTried = game.wasTried || countHints(game) > 0 || game.tried.length > 0 || game.crossed.length > 0
  const easiestTier = wasTried ? TIERS[Math.min(TIERS.indexOf(tier), TIERS.indexOf(game.easiestTier))] : tier
  return { ...startGame(game.question, tier), easiestTier, wasTried, earlierHints: countHints(game) }
}

/** What is kept of a word, and saved. */
export type WordResult = {
  word: string
  isGuessed: boolean
  hints: number
  tier: Tier
}

export const toResult = (game: Game): WordResult => ({
  word: game.question.word,
  isGuessed: game.result === 'guessed',
  hints: countHints(game),
  tier: game.easiestTier,
})

/** A round counts as the easiest tier in it. */
export const getRoundTier = (results: readonly WordResult[]): Tier =>
  TIERS[Math.min(...results.map(({ tier }) => TIERS.indexOf(tier)))] ?? 'standard'

/** Another tier to try next time: a harder one after an easy round, and an easier one after a hard round. */
export function suggestTier(results: readonly WordResult[]): { tier: Tier; isHarder: boolean } | undefined {
  const guessed = results.filter(({ isGuessed }) => isGuessed)
  const hints = guessed.reduce((sum, result) => sum + result.hints, 0)
  const index = TIERS.indexOf(getRoundTier(results))
  if (guessed.length === results.length && hints <= 2 && TIERS[index + 1]) return { tier: TIERS[index + 1], isHarder: true }
  if (guessed.length <= results.length / 2 && TIERS[index - 1]) return { tier: TIERS[index - 1], isHarder: false }
}
