import type { Game, Question, Tier } from '../../src/utils/clueGuess/game'
import {
  TIERS,
  TIER_STEPS,
  changeTier,
  choose,
  countHints,
  eraseLetter,
  getLetters,
  getOptions,
  getView,
  isNearlyRight,
  startGame,
  submit,
  suggestTier,
  takeHint,
  toResult,
  typeLetter,
} from '../../src/utils/clueGuess/game'
import type { QuestionBank, Rounds } from '../../src/utils/clueGuess/rounds'
import {
  ROUND_LENGTH,
  findNewRounds,
  getDailyIndex,
  getDailyRound,
  getDay,
  getNextDayAt,
  getNextRound,
  isDone,
  parseRounds,
} from '../../src/utils/clueGuess/rounds'
import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

const bank: QuestionBank = JSON.parse(readFileSync('src/resources/clueGuess/questions.json', 'utf8'))

const contract: Question = {
  word: 'contract',
  clues: [
    ['_ a disease', '感染疾病'],
    ['a two-year _', '一份两年的合同'],
    ['sign a _', '签合同'],
  ],
  sentence: ['Read the _ first.', '先读合同。'],
  meaning: '合同',
  options: ['contest', 'campaign', 'witness'],
  also: { transmit: 1 },
}
const type = (game: Game, text: string) => Array.from(text).reduce(typeLetter, game)
const guess = (game: Game, text: string) => submit(type(game, text))
const start = (tier: Tier) => startGame(contract, tier)

test.describe('the guessing', () => {
  test('each tier starts with its own clues, and never tells the word before its last step', () => {
    expect(getView(start('easy'))).toMatchObject({ clues: [contract.clues[2], contract.clues[1]], hasOptions: true, given: '' })
    expect(getView(start('easy')).hasTranslation).toBe(false)
    expect(getView(start('standard'))).toMatchObject({ hasTranslation: true, hasOptions: false, given: 'c' })
    expect(getView(start('hard'))).toMatchObject({ clues: [contract.clues[0]], hasTranslation: false, given: '' })
    for (const tier of TIERS) {
      let game = start(tier)
      for (let step = 1; step < TIER_STEPS[tier].length; step++) game = takeHint(game)
      expect(game.result).toBeUndefined()
      expect(getView(game).nextHint).toBeUndefined()
      expect(takeHint(game).result).toBe('missed')
    }
  })

  test('takes the word with and without the letters that are given', () => {
    for (const text of ['ontract', 'contract']) {
      const game = guess(start('standard'), text)
      expect(game.result).toBe('guessed')
      expect(toResult(game)).toEqual({ word: 'contract', isGuessed: true, hints: 0, tier: 'standard' })
    }
    const half = takeHint(takeHint(start('standard')))
    expect(getLetters(half)).toBe('cont')
    for (const text of ['ract', 'contract']) expect(guess(half, text).result).toBe('guessed')
  })

  test('erases what is typed, and never the letters that are given', () => {
    let game = type(start('standard'), 'on')
    expect(getLetters(game)).toBe('con')
    game = eraseLetter(eraseLetter(eraseLetter(game)))
    expect(getLetters(game)).toBe('c')
    game = eraseLetter(type(start('standard'), 'co'))
    expect(getLetters(game)).toBe('c')
    expect(getLetters(type(start('standard'), 'contractsss'))).toBe('contract')
  })

  test('a wrong word brings the next hint, and at the end the user can go on trying', () => {
    let game = guess(start('standard'), 'campaign')
    expect(game).toMatchObject({ step: 1, typed: '', tried: ['campaign'], feedback: { kind: 'wrong', hint: 'sentence' } })
    game = { ...start('hard'), step: TIER_STEPS.hard.length - 1 }
    game = guess(game, 'continue')
    expect(game.result).toBeUndefined()
    expect(game.feedback).toEqual({ kind: 'wrong', word: 'continue' })
  })

  test('a slip costs no hint, but the same one again does', () => {
    let game = guess(start('standard'), 'contratc')
    expect(game).toMatchObject({ step: 0, feedback: { kind: 'spelling', letters: 'contra__' } })
    game = guess(game, 'contratc')
    expect(game.step).toBe(1)
    expect(isNearlyRight('cantract', 'contract')).toBe(true)
    expect(isNearlyRight('tontracc', 'contract')).toBe(false)
    expect(isNearlyRight('contrac', 'contract')).toBe(false)
  })

  test('another word that fits is told so, as long as it does', () => {
    expect(guess(start('hard'), 'transmit').feedback).toMatchObject({ kind: 'alsoFits', hint: 'clue' })
    expect(guess(takeHint(start('hard')), 'transmit').feedback).toMatchObject({ kind: 'wrong' })
  })

  test('another spelling is right', () => {
    const fiber = { ...contract, word: 'fiber', alt: ['fibre'] }
    expect(guess(startGame(fiber, 'hard'), 'fibre').result).toBe('guessed')
  })

  test('another spelling can be longer or shorter, with and without the letters that are given', () => {
    const all = bank.questions.flatMap((question) => (question.alt ?? []).map((other) => ({ question, other })))
    expect(all.filter(({ question, other }) => question.word.length !== other.length).length).toBeGreaterThanOrEqual(10)
    for (const { question, other } of all) {
      for (const tier of ['standard', 'hard'] as const) {
        for (let game = startGame(question, tier); !game.result && !getView(game).hasOptions; game = takeHint(game)) {
          const { given } = getView(game)
          expect(guess(game, other).result, other).toBe('guessed')
          if (other.startsWith(given)) expect(guess(game, other.slice(given.length)).result, other).toBe('guessed')
        }
      }
    }
    const honor = { ...contract, word: 'honor', alt: ['honour'] }
    const unfinished = type(startGame(honor, 'hard'), 'honou')
    expect(getLetters(unfinished)).toBe('honou')
    expect(getLetters(typeLetter(unfinished, 'r'))).toBe('honor')
    expect(getLetters(typeLetter(unfinished, 's'))).toBe('honou')
    const enroll = startGame({ ...contract, word: 'enroll', alt: ['enrol'] }, 'hard')
    expect(submit(type(enroll, 'enro')).result).toBeUndefined()
    expect(guess(enroll, 'enroll').result).toBe('guessed')
  })

  test('the options: a wrong one is crossed out, and the third one ends the word', () => {
    let game = choose(start('easy'), 'contest')
    expect(game).toMatchObject({ step: 1, crossed: ['contest'] })
    expect(choose(game, 'contest')).toBe(game)
    expect(choose(game, 'contract').result).toBe('guessed')
    game = choose(choose(game, 'campaign'), 'witness')
    expect(game.result).toBe('missed')
    // Letters do nothing here.
    expect(type(start('easy'), 'abc').typed).toBe('')
  })

  test('another tier starts the word over, keeps the hints, and counts as the easiest one', () => {
    const game = changeTier(takeHint(takeHint(start('hard'))), 'easy')
    expect(countHints(game)).toBe(2)
    expect(toResult(choose(changeTier(changeTier(game, 'hard'), 'easy'), 'contract'))).toMatchObject({ tier: 'easy', hints: 2 })
    expect(changeTier(game, 'hard').easiestTier).toBe('easy')
  })

  test('before the first hint or guess, another tier is only a choice, and the word counts for the one that was chosen', () => {
    const chosen = changeTier(changeTier(start('standard'), 'easy'), 'hard')
    expect(toResult(chosen)).toMatchObject({ tier: 'hard', hints: 0 })

    // A slip costs no hint, but it is a guess.
    const slip = submit(Array.from('ontracy').reduce(typeLetter, start('standard')))
    expect([slip.feedback?.kind, countHints(slip)]).toEqual(['spelling', 0])
    expect(changeTier(slip, 'hard').easiestTier).toBe('standard')
    expect(changeTier(changeTier(changeTier(slip, 'hard'), 'standard'), 'hard').easiestTier).toBe('standard')

    const wrong = choose(start('easy'), contract.options[0])
    expect(changeTier(wrong, 'hard').easiestTier).toBe('easy')
    // Nothing was done on the easier tier after a hint on the harder one, but its help was there.
    expect(changeTier(changeTier(takeHint(start('hard')), 'easy'), 'hard').easiestTier).toBe('easy')
  })

  test('suggests another tier only when it was very easy or hard', () => {
    const round = (guessed: number, hints: number, tier: Tier) =>
      Array.from({ length: 5 }, (_, i) => ({ word: `${i}`, isGuessed: i < guessed, hints: i === 0 ? hints : 0, tier }))
    expect(suggestTier(round(5, 1, 'standard'))).toEqual({ tier: 'hard', isHarder: true })
    expect(suggestTier(round(5, 1, 'hard'))).toBeUndefined()
    expect(suggestTier(round(4, 0, 'standard'))).toBeUndefined()
    expect(suggestTier(round(2, 0, 'standard'))).toEqual({ tier: 'easy', isHarder: false })
    expect(suggestTier(round(0, 0, 'easy'))).toBeUndefined()
  })
})

test.describe('the rounds', () => {
  test('the day changes at midnight in Beijing, wherever the user is', () => {
    expect(getDay(Date.parse('2026-12-31T15:59:59Z'))).toBe('2026-12-31')
    expect(getDay(Date.parse('2026-12-31T16:00:00Z'))).toBe('2027-01-01')
    expect(getNextDayAt(Date.parse('2026-12-31T15:59:59Z'))).toBe(Date.parse('2026-12-31T16:00:00Z'))
    expect(getNextDayAt(Date.parse('2026-12-31T16:00:00Z'))).toBe(Date.parse('2027-01-01T16:00:00Z'))
  })

  test('the days follow each other, start over at the end, and work before the start', () => {
    const days = { start: '2027-01-01', daily: [['a'], ['b'], ['c']] }
    const read = (day: string) => getDailyIndex(days, day)
    expect(['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04'].map(read)).toEqual([2, 0, 1, 2, 0])
    // With more words at the end, the days so far stay the same.
    expect(getDailyIndex({ ...days, daily: [...days.daily, ['d']] }, '2027-01-03')).toBe(2)
  })

  const results = (words: string[]) => words.map((word) => ({ word, isGuessed: true, hints: 0, tier: 'standard' as const }))

  test('more words: the round that was left, then new ones, then days that were missed, and never a day to come', () => {
    const today = '2027-01-03'
    let rounds: Rounds = {}
    const first = getNextRound(bank, today, rounds)
    expect(first?.words).toEqual(bank.extra[0])
    if (!first) return
    rounds = { [first.key]: results(first.words.slice(0, 2)) }
    expect(getNextRound(bank, today, rounds)).toEqual(first)

    rounds = {}
    // The first day was played, and the second one was not.
    const day = getDailyRound(bank, '2027-01-01')
    rounds[day.key] = results(day.words)
    const played: string[][] = []
    for (let next = getNextRound(bank, today, rounds); next; next = getNextRound(bank, today, rounds)) {
      played.push(next.words)
      rounds = { ...rounds, [next.key]: results(next.words) }
      expect(isDone(next, rounds)).toBe(true)
    }
    expect(played).toEqual([...bank.extra, bank.daily[1]])
  })

  test('reads only what is whole, and a merge takes only what goes further', () => {
    const good = results(['a', 'b'])
    expect(parseRounds(null)).toEqual({})
    expect(parseRounds([good])).toEqual({})
    expect(parseRounds({ x: good, y: [{ word: 'a' }], z: 'no', empty: [] })).toEqual({ x: good })
    const own = { same: good, further: good }
    expect(findNewRounds(own, { same: good, further: good.slice(0, 1), more: good })).toEqual({ more: good })
    expect(findNewRounds({ x: good.slice(0, 1) }, { x: good })).toEqual({ x: good })
  })
})

test.describe('the questions', () => {
  const words = bank.questions.map(({ word }) => word)

  test('every round has five words, and every word is in one round', () => {
    const rounds = [...bank.daily, ...bank.extra]
    expect(rounds.every((round) => round.length === ROUND_LENGTH)).toBe(true)
    expect([...rounds.flat()].sort()).toEqual([...words].sort())
    expect(new Set(words).size).toBe(words.length)
    expect(words.length).toBeGreaterThanOrEqual(1000)
  })

  test('every question can be played on every tier', () => {
    // One `expect` for each of the thousands of checks would take half a minute.
    const problems: string[] = []
    const check = (isRight: unknown, word: string, what: string) => !isRight && problems.push(`${word}: ${what}`)
    for (const question of bank.questions) {
      const { word, clues, sentence, options, also = {}, meaning, dict, trans } = question
      check(/^[a-z]{4,12}$/.test(word), word, 'the word')
      check(clues.length === 3, word, 'three clues')
      for (const [en, zh] of [...clues, sentence]) {
        check(en.split('_').length === 2, word, `one gap in ${en}`)
        check(
          !en
            .toLowerCase()
            .split(/[^a-z]+/)
            .includes(word),
          word,
          `the word is in ${en}`,
        )
        check(!zh.toLowerCase().includes(word), word, `the word is in ${zh}`)
      }
      check(new Set([word, ...options]).size === 4 && getOptions(question).length === 4, word, 'four options')
      // The number of letters in the gap must not tell which option it is.
      check(
        options.some((option) => option.length === word.length),
        word,
        'an option of the same length',
      )
      for (const other of Object.keys(also)) check(other.length === word.length, word, `the length of ${other}`)
      check(meaning && dict && trans.length > 0, word, 'the data for the word book')
      for (const tier of ['standard', 'hard'] as const) {
        check(guess(startGame(question, tier), word).result === 'guessed', word, `the word is right on ${tier}`)
      }
      // After the letters that are given, the rest is enough. It must not look like the word from the start.
      for (const step of [0, 2]) {
        const game = { ...startGame(question, 'standard'), step }
        check(guess(game, word.slice(getView(game).given.length)).result === 'guessed', word, `the rest is right at step ${step}`)
      }
    }
    expect(problems).toEqual([])
  })

  test('the right option is not always in the same place', () => {
    const places = bank.questions.map((question) => getOptions(question).indexOf(question.word))
    for (const place of [0, 1, 2, 3]) expect(places.filter((other) => other === place).length).toBeGreaterThan(words.length / 8)
  })
})
