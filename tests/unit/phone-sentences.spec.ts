import type { LineDraft, LineResult, TyperLine } from '@/pages/Sentence/SentenceTyper'
import { PhoneTyper } from '@/pages/Sentence/phone/PhoneTyper'
import type { Press } from '@/pages/Typing/phone/Fingers'
import { isKeyLetter, toPlain } from '@/pages/Typing/phone/WordTyping'
import { withValidKeys } from '@/utils/db/word-keys'
import { expect, test } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'

/** Types on a phone at 217 milliseconds for each key, which a real trial had as its median. */
function practise(texts: string[], more: Partial<TyperLine> = {}) {
  const results: LineResult[] = []
  const drafts: LineDraft[] = []
  const log: string[] = []
  let now = 1000
  const typer = new PhoneTyper(
    texts.map((text) => ({ text, blanks: [], hides: 'nothing', ...more })),
    {
      onLineTyped: (line, result) => void results.push(result) || log.push(`typed ${line}`),
      onEnterLine: (line) => log.push(`enter ${line}`),
      onMistake: (_, draft) => drafts.push(draft),
      onFinish: () => log.push('finish'),
    },
    (task) => task(),
  )
  const press = (letter: string, gap = 217, options: Partial<Press> = {}) =>
    typer.type({ letter, isFacing: false, isHardware: false, ...options }, (now += gap))
  const type = (letters: string, gap?: number) => Array.from(letters).map((letter) => press(letter, gap))
  return { typer, results, drafts, log, press, type }
}

const lettersOf = (text: string) => text.split('').filter(isKeyLetter).map(toPlain).join('')

const examples = Object.values(JSON.parse(readFileSync('examples/en.json', 'utf-8')) as Record<string, { en: string }>).map(({ en }) => en)
const articles = readdirSync('public/article-texts').map((file) =>
  (JSON.parse(readFileSync(`public/article-texts/${file}`, 'utf-8')) as { en: string }[][]).flat().map(({ en }) => en),
)

test('every example and every article can be typed with nothing but the letters', () => {
  test.setTimeout(120_000)
  const groups = [...articles]
  for (let start = 0; start < examples.length; start += 10) groups.push(examples.slice(start, start + 10))
  const problems: string[] = []
  groups.forEach((texts) => {
    const { typer, results, press, type } = practise(texts)
    texts.forEach((text, line) => {
      const letters = lettersOf(text)
      const kinds = [press(letters[0], 500), ...type(letters.slice(1))]
      const result = results[line]
      const isGood =
        letters.length > 0 &&
        kinds.every((kind) => kind === 'right') &&
        typer.isLineTyped &&
        typer.line === line &&
        result.correctCount === letters.length &&
        result.wrongCount === 0 &&
        result.isPhone &&
        result.keys.map(({ word }) => word).join('') === letters &&
        result.keys.every(({ word, timing }) => timing.length === word.length - 1) &&
        withValidKeys({ keys: result.keys }).keys === result.keys
      if (!isGood) problems.push(text)
    })
    typer.goOn()
    if (!typer.isDone) problems.push(`Not finished: ${texts[0]}`)
  })
  expect(problems).toEqual([])
})

test('a wrong key starts only its own word over, and counts once', () => {
  const { typer, results, type, press } = practise(['She sells shells.'])
  type('shesel')
  expect(press('k')).toBe('wrong')
  expect(typer.word.text).toBe('sells')
  expect(typer.wrong).toMatchObject({ at: 3, letter: 'k' })
  expect(typer.words[0].typing.isDone).toBe(true)
  expect(typer.hasBegunWord).toBe(false)
  // From its first letter on, and not from the one that was wrong.
  expect(press('l', 1000)).toBe('wrong')
  type('sellsshells', 300)
  expect(results).toHaveLength(1)
  expect(results[0]).toMatchObject({ wrongCount: 2, mistakes: [{ word: 'sells', count: 2 }] })
  expect(results[0].keys[1]).toMatchObject({ word: 'sells', mistakes: { 0: ['l'], 3: ['k'] } })
})

test('a typed sentence waits for the first letter of the next one, which is typed with it', () => {
  const { typer, log, press, type } = practise(['Off we go.', 'And did it?'])
  type('offwego')
  expect(typer.isLineTyped).toBe(true)
  expect(typer.line).toBe(0)
  expect(typer.dueWord?.text).toBe('And')
  expect(press('a', 500)).toBe('right')
  expect(typer.line).toBe(1)
  type('nddidit')
  typer.goOn()
  expect(log).toEqual(['typed 0', 'enter 1', 'typed 1', 'finish'])
})

test('a finger that bounces on the last letter does not go on, and a fast typist does', () => {
  const bounce = practise(['Off we go.', 'Over it.'])
  bounce.type('offwego')
  expect(bounce.press('o', 120)).toBe('ignored')
  expect(bounce.press('k', 120)).toBe('ignored')
  expect(bounce.typer.line).toBe(0)
  // The same letter a while later is the next sentence.
  expect(bounce.press('o', 300)).toBe('right')
  expect(bounce.typer.line).toBe(1)

  const fast = practise(['Off we go.', 'And did it?'])
  fast.type('offwego')
  expect(fast.press('a', 120)).toBe('right')
  expect(fast.typer.line).toBe(1)
})

test('any key goes on after a sentence, and is no mistake in the next one', () => {
  const { typer, results, press, type } = practise(['Off we go.', 'And did it?'], { hides: 'all' })
  type('offwego')
  expect(press('z', 900)).toBe('none')
  expect(typer.line).toBe(1)
  type('anddidit')
  expect(results[1]).toMatchObject({ wrongCount: 0, mistakes: [] })
})

test('numbers and signs come by themselves', () => {
  const { typer, results, press, type } = practise(['3 of 10 — it’s 24/7.', '1999 was fine 5.'])
  expect(typer.word.text).toBe('of')
  type('of')
  expect(typer.word.text).toBe('it’s')
  type('its')
  expect(typer.isLineTyped).toBe(true)
  expect(results[0].correctCount).toBe(5)
  expect(press('w', 500)).toBe('right')
  type('asfine')
  expect(typer.isLineTyped).toBe(true)
})

test('a hidden word shows its first letter after two mistakes, and all of it after three', () => {
  const { typer, results, drafts, press, type } = practise(['We had fun.'], { hides: 'blanks', blanks: ['had'] })
  const had = typer.words[1]
  type('we')
  expect(typer.getShownLength(had)).toBe(0)
  press('k', 1000)
  expect(typer.getShownLength(had)).toBe(0)
  press('k', 1000)
  expect(typer.getShownLength(had)).toBe(1)
  press('k', 1000)
  expect(typer.getShownLength(had)).toBe(Infinity)
  expect(drafts[drafts.length - 1]).toEqual({
    wrongCount: 3,
    words: [{ index: 1, mistakeCount: 3, isPeeked: true, wrongKeys: { 0: ['k', 'k', 'k'] } }],
  })
  type('hadfun', 1000)
  // The answer was in view, as if the user had looked.
  expect(results[0].mistakes).toEqual([{ word: 'had', count: 3, isPeeked: true }])
  expect(results[0].keys.map(({ isHidden }) => !!isHidden)).toEqual([false, true, false])
})

test('a look at a hidden word is kept with the sentence', () => {
  const { typer, results, type } = practise(['We had fun.'], { hides: 'all' })
  typer.setPeeking(true)
  expect(typer.getShownLength(typer.words[0])).toBe(Infinity)
  expect(typer.getShownLength(typer.words[1])).toBe(0)
  typer.setPeeking(false)
  expect(typer.getShownLength(typer.words[0])).toBe(0)
  type('wehadfun')
  expect(results[0].mistakes).toEqual([{ word: 'We', count: 0, isPeeked: true }])
})

test('a finger that stays down looks at one word only', () => {
  const { typer, results, type } = practise(['We had fun.'], { hides: 'all' })
  typer.setPeeking(true)
  type('we')
  expect(typer.getShownLength(typer.words[1])).toBe(0)
  typer.setPeeking(false)
  type('had')
  typer.setPeeking(true)
  expect(typer.getShownLength(typer.words[2])).toBe(Infinity)
  type('fun')
  expect(results[0].mistakes).toEqual(['We', 'fun'].map((word) => ({ word, count: 0, isPeeked: true })))
})

test('the mistakes of a sentence are there again after a refresh', () => {
  const before = practise(['We had fun.'])
  before.type('wehk')
  const after = practise(['We had fun.'])
  after.typer.restoreDraft(0, JSON.parse(JSON.stringify(before.drafts[0])))
  after.type('wehadfun')
  expect(after.results[0]).toMatchObject({ wrongCount: 1, mistakes: [{ word: 'had', count: 1 }] })
  expect(after.results[0].keys[1].mistakes).toEqual({ 1: ['k'] })
  // Whatever is in the storage, the sentence can be typed.
  const broken = practise(['We had fun.'])
  broken.typer.restoreDraft(0, { wrongCount: 1, words: [{ index: 9, mistakeCount: 1, isPeeked: false }] })
  broken.type('wehadfun')
  expect(broken.results).toHaveLength(1)
})

test('back to a typed sentence, it counts anew, and one that was left does not', () => {
  const { typer, results, press, type } = practise(['Off we go.', 'And did it?'])
  type('offwk')
  type('wego', 500)
  type('an', 500)
  typer.goToLine(0)
  expect(typer.word.text).toBe('Off')
  expect(typer.isTyped(0)).toBe(false)
  type('offwego')
  expect(results[1]).toMatchObject({ wrongCount: 0, correctCount: 7 })
  expect(press('a', 500)).toBe('right')
  expect(typer.word.typing.at).toBe(1)
})

test('the time of a word that was left begins anew', () => {
  const { typer, results, type } = practise(['We go.', 'And did it?'])
  type('wegoand', 400)
  type('did', 2000)
  typer.goToLine(1)
  type('anddidit', 200)
  expect(results[1].words.slice(1).map(({ time }) => time)).toEqual([600, 400])
})

test('a pause does not count as time, and a keyboard is not a phone', () => {
  const { results, press, type } = practise(['We go.'])
  type('we')
  press('g', 60_000)
  press('o')
  expect(results[0].time).toBe(217 + 2000 + 217)

  const hardware = practise(['We go.'])
  Array.from('wego').forEach((letter) => hardware.press(letter, 200, { isHardware: true }))
  expect(hardware.results[0].isPhone).toBeUndefined()
})

test('a word that was missed is hidden further on', () => {
  const { typer, type } = practise(['We had fun.', 'He had it.'], { hides: 'blanks', blanks: ['fun'] })
  type('wehadfun')
  typer.addBlanks(1, ['had'])
  expect(typer.wordsByLine[1].map(({ isCovered }) => isCovered)).toEqual([false, true, false])
  expect(typer.getShownLength(typer.wordsByLine[1][1])).toBe(0)
})
