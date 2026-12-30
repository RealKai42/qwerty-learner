import type { Press } from '@/pages/Typing/phone/Fingers'
import { Fingers } from '@/pages/Typing/phone/Fingers'
import type { TypeResult } from '@/pages/Typing/phone/WordTyping'
import { WordTyping, createRhythm } from '@/pages/Typing/phone/WordTyping'
import { createLayout, isNeighbour, isWithin, keyAt, learnShift } from '@/pages/Typing/phone/keyLayout'
import { matchRomajiInput } from '@/utils/kana'
import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

const layout = createLayout(390, 54)
const { keys } = layout
const LETTERS = Object.keys(keys)

/** A user with one or more fingers, who gets the next word when one is done. */
function practise(names: string[], isShown = true, ownLayout = layout) {
  const rhythm = createRhythm()
  const words = names.map((name) => new WordTyping(name, isShown, rhythm))
  const log: (TypeResult & { letter?: string | null })[] = []
  const presses: Press[] = []
  let index = 0
  let now = 1000
  let id = 0
  const fingers = new Fingers({
    getWord: () => words[index],
    getLayout: () => ownLayout,
    onLetter: (press, time) => {
      const result = words[index].type(press.letter, time, press)
      presses.push(press)
      log.push(result)
      if ('isDone' in result && result.isDone && index < words.length - 1) index++
    },
    onKey: () => undefined,
  })
  const user = {
    words,
    log,
    presses,
    fingers,
    get word() {
      return words[index]
    },
    get index() {
      return index
    },
    get wrongCount() {
      return words.reduce((sum, word) => sum + word.wrongCount, 0)
    },
    wait: (time: number) => void (now += time),
    /** On a key, or beside its middle, in keys and rows. */
    tap(letter: string, dx = 0, dy = 0, gap = 270) {
      const key = ownLayout.keys[letter]
      id++
      fingers.down(id, key.x + dx * ownLayout.unit, key.y + dy * ownLayout.rowHeight, now)
      now += 60
      fingers.up(id, now)
      now += gap
    },
    type: (letters: string, gap?: number) => letters.split('').forEach((letter) => user.tap(letter, 0, 0, gap)),
  }
  return user
}

const toLetters = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[^a-zA-Z]/g, '')
    .toLowerCase()
const readWords = (file: string) => (JSON.parse(readFileSync(`public/dicts/${file}`, 'utf8')) as { name: string }[]).map(({ name }) => name)

test('every point has a key, except beside the last row', () => {
  for (let x = 0; x < 390; x += 3) for (let y = -10; y < 108; y += 5) expect(keyAt(layout, x, y)).toBeTruthy()
  expect(keyAt(layout, 375, 130)).toBeNull()
  expect(keyAt(layout, 10, 130)).toBeNull()
})

test('the keys fill a wide screen, and are never wider than real ones', () => {
  // A phone that is unfolded, held upright and on its side, and two tablets.
  for (const width of [669, 951, 1024, 1366]) {
    const { keys, unit } = createLayout(width, 60)
    expect(unit).toBeCloseTo(Math.min(100, (width - 6) / 10))
    expect(keys.q.x - unit / 2).toBeCloseTo(width - keys.p.x - unit / 2)
  }
  const wide = createLayout(1366, 60)
  expect(keyAt(wide, 60, 30)).toBeNull()
  expect(keyAt(wide, wide.keys.q.x, 30)).toBe('q')
})

test('a split keyboard has a half at each side, and nothing in the middle', () => {
  const width = 951
  const { keys, unit, ...rest } = createLayout(width, 57, { isSplit: true })
  const split = { keys, unit, ...rest }
  expect(keys.q.x - unit / 2).toBe(3)
  expect(keys.p.x + unit / 2).toBe(width - 3)
  for (const [left, right] of ['ty', 'gh', 'vb']) expect(keys[right].x - keys[left].x).toBeGreaterThan(unit * 4)
  for (const y of [28, 85, 142]) expect(keyAt(split, width / 2, y)).toBeNull()
  for (const { letter, x, y } of Object.values(keys)) expect(keyAt(split, x, y)).toBe(letter)
})

test('a finger may miss a large key by as much as a small one, not by more', () => {
  const reachOf = (width: number, rowHeight: number) => {
    const layout = createLayout(width, rowHeight)
    let x = layout.keys.g.x
    while (isWithin(layout, 'g', x, layout.keys.g.y, 'copy')) x++
    return x - layout.keys.g.x - layout.unit / 2
  }
  expect(reachOf(390, 54)).toBeGreaterThan(12)
  for (const width of [669, 951, 1366]) expect(reachOf(width, 65)).toBeLessThan(20)
})

test('a touch below the keys is nothing, unless it reaches the key that is due', () => {
  const user = practise(['cancel'])
  user.tap('b', 0, 0.6)
  expect(user.wrongCount).toBe(0)
  expect(user.log.map(({ kind }) => kind)).toEqual(['none'])
  user.tap('c', 0, 0.6)
  expect(user.word.at).toBe(1)
})

test('neighbours', () => {
  for (const pair of ['io', 'aq', 'sz', 'se']) expect(isNeighbour(pair[0], pair[1]), pair).toBe(true)
  for (const pair of ['ea', 'gq', 'aa']) expect(isNeighbour(pair[0], pair[1]), pair).toBe(false)
})

test('a word with two equal letters', () => {
  const user = practise(['kettle', 'x'])
  user.type('kettle')
  expect(user.index).toBe(1)
  expect(user.wrongCount).toBe(0)
})

test('a point at the edge belongs to the key that is due', () => {
  const user = practise(['cancel'])
  user.tap('c', 0.8)
  expect(user.word.at).toBe(1)
  expect(user.presses[0].isRescued).toBe(true)
})

test('a wrong key is one mistake and starts the word over, also the one beside the right key', () => {
  for (const isShown of [true, false]) {
    for (const letter of 'pvb') {
      const user = practise(['cancel', 'x'], isShown)
      user.type('can')
      user.tap(letter)
      expect(user.word.at).toBe(0)
      expect(user.word.mistakes).toEqual({ 3: [letter] })
      user.type('cancel')
      expect(user.index, letter).toBe(1)
      expect(user.wrongCount, letter).toBe(1)
    }
  }
})

test('every new try can be another mistake', () => {
  const user = practise(['cancel'])
  for (const typed of ['cap', 'cas', 'q']) {
    user.type(typed)
    user.wait(900)
  }
  expect(user.word.mistakes).toEqual({ 2: ['p', 's'], 0: ['q'] })
  expect(user.word.at).toBe(0)
})

test('every word of CET-4, after any mistake, is typed again from its first letter', () => {
  const failed: string[] = []
  readWords('CET4_T.json').forEach((name, n) => {
    const letters = toLetters(name)
    if (letters.length < 2) return
    for (let place = 0; place < letters.length; place++) {
      const others = LETTERS.filter((letter) => letter !== letters[place])
      const key = others[(n * 7 + place) % others.length]
      for (const isShown of [true, false]) {
        // The hand types a few more letters until the eyes see the mistake. Or the user starts over at once.
        for (const typedOn of [0, 1, 2, 3]) {
          for (const pause of typedOn === 0 ? [0, 700] : [700]) {
            const user = practise([name, 'x'], isShown)
            user.type(letters.slice(0, place) + key + letters.slice(place + 1, place + 1 + typedOn))
            user.wait(pause)
            user.type(letters)
            const [{ isDone, times, isPeeked, mistakes }] = user.words
            const isInOrder = times.length === name.length && times.every((time, i) => i === 0 || time >= times[i - 1])
            const isOne = user.wrongCount === 1 && Object.values(mistakes).flat().length === 1
            if (!isDone || !isOne || !isInOrder || isPeeked)
              failed.push(`${name}, ${key} at ${place}, ${typedOn} more, ${pause}, ${isShown}`)
          }
        }
      }
    }
  })
  expect(failed).toEqual([])
})

test('a real round on an iPhone, in which the user started over twice', () => {
  // [time, letter that was due, place in keys and rows from the middle of its key]
  const touches: [number, string, number, number][] = [
    [116423, 'a', -0.07, 0.24],
    [116573, 'n', -0.27, -0.08],
    [116664, 'a', -0.18, 0.28],
    [116823, 'l', -3.85, -0.65],
    [117465, 'l', -8.21, 0.26],
    [117623, 'l', -2.61, 1.28],
    [118406, 'l', -8.29, 0.17],
    [118640, 'l', -2.05, 1.18],
    [118840, 'l', -8.31, 0.15],
  ]
  const own = createLayout(402, 54)
  const user = practise(['analyse', 'x'], true, own)
  touches.forEach(([time, due, dx, dy], id) => {
    const { x, y } = own.keys[due]
    user.fingers.down(id, x + dx * own.unit, y + dy * own.rowHeight, time)
    user.fingers.up(id, time + 60)
  })
  expect(user.word.at).toBe(3)
  expect(user.wrongCount).toBe(1)
})

test('from memory: a finger that only missed the key does not give the answer away', () => {
  const user = practise(['pollution'], false)
  for (let i = 0; i < 3; i++) {
    user.type('poll')
    user.tap('y', 0.3, 0, 900)
  }
  expect(user.wrongCount).toBe(3)
  expect(user.word.isShown).toBe(false)
  for (let i = 0; i < 2; i++) {
    user.type('poll')
    user.tap('y', -0.2, 0, 900)
  }
  expect(user.wrongCount).toBe(5)
  expect(user.word.isShown).toBe(true)
})

test('from memory: a mistake in a letter that is on show does not give the hidden ones away', () => {
  // The vowels are hidden.
  const word = new WordTyping('salary', false, createRhythm(), [false, true, false, true, false, false])
  expect(word.reach).toBe('copy')
  for (let i = 0; i < 3; i++) word.type('p', 1000 * (i + 1))
  expect(word.wrongCount).toBe(3)
  expect(word.isShown).toBe(false)
  word.type('s', 5000)
  expect(word.reach).toBe('recall')
  word.type('p', 6000)
  word.type('s', 7000)
  word.type('p', 8000)
  expect(word.isShown).toBe(true)
  expect(word.isPeeked).toBe(true)
})

test('from memory: a far key starts the word over, and the letters on their way do not count', () => {
  const user = practise(['salary'], false)
  user.type('sawary')
  expect(user.word.at).toBe(0)
  expect(user.wrongCount).toBe(1)
  user.wait(900)
  user.type('sal')
  expect(user.word.at).toBe(3)
})

test('from memory: one misspelling without a break is one mistake, and does not give the answer away', () => {
  const pairs = [
    ['necessary', 'neccessary'],
    ['accommodate', 'acommodate'],
    ['beginning', 'begining'],
    ['environment', 'enviroment'],
    ['government', 'goverment'],
  ]
  for (const [word, typed] of pairs) {
    for (const gap of [190, 273, 345, 440]) {
      const user = practise([word, 'x'], false)
      user.type(typed, gap)
      expect(user.words[0].wrongCount, `${typed} ${gap}`).toBe(1)
      expect(user.words[0].isPeeked).toBe(false)
    }
  }
})

test('from memory: a misspelling with a neighbour in it can be started over', () => {
  for (const typed of ['absl', 'absloute']) {
    const user = practise(['absolute', 'x'], false)
    user.type(typed, 240)
    user.wait(1000)
    user.type('absolute')
    expect(user.index, typed).toBe(1)
    expect(user.words[0].wrongCount, typed).toBe(1)
    expect(user.words[0].isPeeked).toBe(false)
  }
})

test('from memory: a letter that was right by chance goes away again', () => {
  const user = practise(['expense', 'x'], false)
  user.type('expance', 240)
  expect(user.word.at).toBe(1)
  user.wait(900)
  user.type('expense')
  expect(user.index).toBe(1)
  expect(user.wrongCount).toBe(1)

  const other = practise(['government'], false)
  other.type('govagoq')
  expect(other.word.at).toBe(0)
  expect(other.log[other.log.length - 1].kind).toBe('back')
})

test('from memory: the second mistake shows the word', () => {
  const user = practise(['salary'], false)
  user.tap('p', 0, 0, 900)
  expect(user.word.isShown).toBe(false)
  user.tap('p', 0, 0, 900)
  expect(user.word.isShown).toBe(true)
  expect(user.word.isPeeked).toBe(true)
})

test('from memory: a finger that slides over the right key does not find it out', () => {
  const user = practise(['salary'], false)
  user.fingers.down(1, keys.p.x, keys.p.y, 1000)
  for (const letter of 'olkjhgfds') user.fingers.move(1, keys[letter].x, keys[letter].y)
  expect(user.word.at).toBe(0)
  user.fingers.cancel(1)
  expect(user.log).toHaveLength(0)
})

test('the last letter once more, right after the word, is not the first one of the next word', () => {
  for (const isShown of [true, false]) {
    const user = practise(['cancel', 'explosive'], isShown)
    user.type('cancell', 60)
    expect(user.wrongCount).toBe(0)
    expect(user.word.at).toBe(0)
    const other = practise(['cancel', 'level'], isShown)
    other.type('cancell', 60)
    expect(other.word.at).toBe(1)
  }
})

test('signs, spaces, capitals, digits and accents come by themselves', () => {
  const user = practise(['Mr. Smith', 'ice-cream', 'a 4 b', '(be) on', 'café', 'x'])
  for (const letters of ['mrsmith', 'icecream', 'ab', 'beon', 'cafe']) user.type(letters)
  expect(user.index).toBe(5)
  expect(user.wrongCount).toBe(0)
})

test('one tap goes on from a word that has no letter to type', () => {
  const user = practise(['=>', 'x'])
  user.tap('q')
  expect(user.index).toBe(1)
  expect(user.wrongCount).toBe(0)
})

test('with two thumbs that overlap, no key is lost or in the wrong order', () => {
  const user = practise([...Array.from({ length: 200 }, () => 'explo'), 'x'])
  let now = 1000
  for (let id = 0; id < 1000; id++) {
    const { x, y } = keys['explo'[id % 5]]
    user.fingers.down(id, x, y, now)
    if (id > 0) user.fingers.up(id - 1, now + 40)
    now += 80
  }
  expect(user.index).toBe(200)
  expect(user.log).toHaveLength(1000)
  expect(user.wrongCount).toBe(0)
})

test('a finger on a wrong key counts before the next finger', () => {
  const user = practise(['cancel'])
  user.fingers.down(1, keys.v.x, keys.v.y, 1000)
  user.fingers.down(2, keys.a.x, keys.a.y, 1100)
  user.fingers.up(2, 1160)
  expect(user.log.map(({ kind }) => kind)).toEqual(['wrong', 'ignored'])
  expect(user.word.at).toBe(0)
})

test('two thumbs that swap the order of two letters are right in a shown word only', () => {
  const typeTh = (isShown: boolean, gap: number) => {
    const user = practise(['think'], isShown)
    user.fingers.down(1, keys.h.x, keys.h.y, 1000)
    user.fingers.down(2, keys.t.x, keys.t.y, 1000 + gap)
    return user.word.at
  }
  expect(typeTh(true, 40)).toBe(2)
  expect(typeTh(true, 200)).toBe(1)
  expect(typeTh(false, 40)).toBeLessThan(2)
})

test('the usual place of the thumb is learned from enough touches', () => {
  const touches = Array.from({ length: 41 }, (_, i) => ({ dx: -0.17 + (i % 3) * 0.01, dy: 0.2 }))
  expect(learnShift(touches.slice(0, 20))).toBeUndefined()
  const [x, y] = learnShift(touches) ?? [0, 0]
  expect(x).toBeCloseTo(-0.16)
  expect(y).toBeCloseTo(0.2)
})

test('every word of CET-4 and of a textbook can be typed', () => {
  for (const isShown of [true, false]) {
    const names = [...readWords('CET4_T.json'), ...readWords('PEP2024ChuZhong7_1.json')].filter((name) => /[a-z]/i.test(name))
    const user = practise([...names, 'x'], isShown)
    names.forEach((name) => user.type(toLetters(name)))
    expect(user.index).toBe(names.length)
    expect(user.wrongCount).toBe(0)
  }
})

test('German letters without a key are typed with the plain ones', () => {
  for (const [name, ...ways] of [
    ['Straße', 'strasse'],
    ['grün', 'grun', 'gruen'],
    ['säen', 'saen', 'saeen'],
    ['Menü', 'menu', 'menue'],
  ]) {
    for (const way of ways) {
      const user = practise([name, 'Mann'], false)
      user.type(way)
      user.type('mann')
      expect([way, user.words.map(({ isDone, wrongCount }) => [isDone, wrongCount])]).toEqual([
        way,
        [
          [true, 0],
          [true, 0],
        ],
      ])
    }
  }
  const user = practise(['Straße', 'grün'], false)
  user.type('stras')
  expect(user.word.at).toBe(4)
  user.tap('e')
  expect(user.wrongCount).toBe(1)
  user.wait(1000)
  user.type('strasse')
  user.type('grueen')
  expect(user.wrongCount).toBe(2)
})

test('from memory, the accents that were left out are noted, without a mistake', () => {
  const words = ['été', 'grün', 'säen', 'Menü', 'Straße', 'où']
  const user = practise(words, false)
  user.type('ete')
  user.type('grun')
  user.type('saeen')
  user.type('menue')
  user.type('strasse')
  user.type('ou')
  expect(user.wrongCount).toBe(0)
  // Whoever writes the e as well knows the umlaut, and ß has keys of its own.
  expect(user.words.map(({ noted }) => noted)).toEqual([[0, 2], [2], [], [], [], [1]])
  const again = practise(['été'], false)
  again.type('etx')
  expect(again.word.noted).toEqual([])
  again.wait(1000)
  again.type('ete')
  expect(again.word.noted).toEqual([0, 2])
  const shown = practise(['été'])
  shown.type('ete')
  expect(shown.word.noted).toEqual([])
  const own = new WordTyping('été', false)
  own.type('e', 1000, { isAccented: true })
  own.type('t', 1200)
  own.type('e', 1400)
  expect(own.noted).toEqual([2])
})

test('Korean words are typed with the Latin keys of their letters, and a double letter with its key twice', () => {
  const user = practise(['학교', '꽃', 'KTX 역', '과'], false)
  user.type('gkr')
  expect([user.word.at, user.word.isHalf]).toEqual([1, false])
  user.type('r')
  expect([user.word.at, user.word.isHalf, user.word.drawn]).toEqual([1, true, 'ㄱ'])
  user.type('y')
  user.type('r')
  // Half of the ㄲ is seen as a ㄱ.
  expect(user.word.drawn).toBe('ㄱ')
  user.type('rh')
  expect(user.word.drawn).toBe('꼬')
  user.type('c')
  user.type('dur')
  user.type('rhk')
  expect(user.words.map(({ isDone, wrongCount }) => [isDone, wrongCount])).toEqual(Array.from({ length: 4 }, () => [true, 0]))
})

/** The romaji of these words, typed one after another. Returns the mistakes. */
function practiseRomaji(words: { name: string; notation: string }[], keys: string[], gap = 200) {
  const rhythm = createRhythm()
  let now = 1000
  let index = 0
  const typings = words.map(
    ({ name, notation }) =>
      new WordTyping(name, true, rhythm, undefined, undefined, (input) => matchRomajiInput(name, input, true, notation)),
  )
  for (const key of keys.join('')) {
    now += gap
    const result = typings[index].type(key, now)
    if ('isDone' in result && result.isDone && index < words.length - 1) index++
  }
  return { typings, index }
}

test('Japanese words take every spelling that a computer takes', () => {
  const words = [
    { name: 'tsuki', notation: '月(つき)' },
    { name: "kin'youbi", notation: '金曜日(きんようび)' },
    { name: 'shinbun', notation: '新聞(しんぶん)' },
    { name: 'ko-hi-', notation: 'コーヒー' },
    { name: 'hanaji', notation: '鼻血(はなぢ)' },
    { name: 'yama', notation: '山(やま)' },
  ]
  for (const keys of [
    ['tsuki', 'kinyoubi', 'shinbun', 'kohi', 'hanaji', 'yama'],
    ['tuki', 'kinnyoubi', 'sinbunn', 'koohii', 'hanadi', 'yama'],
  ]) {
    const { typings } = practiseRomaji(words, keys)
    expect(typings.map(({ wrongCount }) => wrongCount)).toEqual(words.map(() => 0))
    expect(typings.every(({ isDone }) => isDone)).toBe(true)
    for (const { times, text } of typings) expect(times).toHaveLength(text.length)
  }
})

test('after a mistake, a Japanese word goes back to its own spelling', () => {
  const { typings } = practiseRomaji([{ name: 'tsukue', notation: '机(つくえ)' }], ['tukx'])
  expect(typings[0].text).toBe('tsukue')
  // The k was the third letter of its own spelling, and the wrong one came after it.
  expect(typings[0].mistakes).toEqual({ 4: ['x'] })
  expect(typings[0].at).toBe(0)
})

test('the second press of a double Korean letter is told apart from the first', () => {
  const typing = new WordTyping('꽃', true)
  expect(typing.dueHangul).toEqual({ letter: 'ㄲ', isTwice: true, isAgain: false })
  typing.type('r', 1000)
  expect(typing.dueHangul).toEqual({ letter: 'ㄲ', isTwice: true, isAgain: true })
  typing.type('r', 1200)
  expect(typing.dueHangul).toEqual({ letter: 'ㅗ', isTwice: false, isAgain: false })
})

test('the first letter of any spelling can begin a word, and other letters cannot', () => {
  const chika = new WordTyping('chika', false, undefined, undefined, undefined, (input) => matchRomajiInput('chika', input))
  expect(['c', 't', 'k'].map((letter) => chika.canTake(letter))).toEqual([true, true, false])
  const kkot = new WordTyping('꽃', false)
  expect(['r', 'R', 'g'].map((letter) => kkot.canTake(letter))).toEqual([true, true, false])
})
