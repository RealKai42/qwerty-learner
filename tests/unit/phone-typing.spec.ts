import type { Press } from '@/pages/Typing/phone/Fingers'
import { Fingers } from '@/pages/Typing/phone/Fingers'
import type { TypeResult } from '@/pages/Typing/phone/WordTyping'
import { WordTyping, createRhythm } from '@/pages/Typing/phone/WordTyping'
import { createLayout, isNeighbour, keyAt, learnShift } from '@/pages/Typing/phone/keyboard'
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

test('the middle of a neighbour is a slip, and does not count', () => {
  const user = practise(['cancel'])
  user.tap('v')
  expect(user.word.at).toBe(0)
  expect(user.log[0].kind).toBe('slip')
  user.tap('c')
  expect(user.word.at).toBe(1)
  expect(user.wrongCount).toBe(0)
})

test('typing on after a slip fills in its letter', () => {
  for (const isShown of [true, false]) {
    const user = practise(['cancel', 'x'], isShown)
    user.tap('c')
    user.tap('s', -0.1)
    user.type('ncel')
    expect(user.index).toBe(1)
    expect(user.wrongCount).toBe(0)
  }
})

test('after a slip on the first of two equal letters, both ways to go on are right', () => {
  for (const rest of ['lo', 'llo']) {
    const user = practise(['pollo', 'x'])
    user.type('po')
    user.tap('k')
    user.type(rest)
    expect(user.index, rest).toBe(1)
    expect(user.wrongCount).toBe(0)
  }
})

test('typing on without looking after a mistake is one mistake', () => {
  for (const isShown of [true, false]) {
    const user = practise(['cancel'], isShown)
    user.type('cpncel')
    expect(user.wrongCount).toBe(1)
  }
})

test('a shown word stays where it is after a mistake', () => {
  const user = practise(['cancel'])
  user.type('cp')
  expect(user.word.at).toBe(1)
  expect(user.wrongCount).toBe(1)
  user.tap('a')
  expect(user.word.at).toBe(2)
})

test.describe('starting a shown word over after a mistake', () => {
  test('the first letter after a break is enough', () => {
    const user = practise(['analyse', 'x'])
    user.type('anay')
    user.wait(600)
    user.tap('a')
    expect(user.word.at).toBe(1)
    expect(user.log[user.log.length - 1].kind).toBe('back')
    user.type('nalyse')
    expect(user.index).toBe(1)
    expect(user.wrongCount).toBe(1)
  })

  test('a word whose next letter is also its first one', () => {
    for (const pause of [0, 600]) {
      const user = practise(['analyse', 'x'])
      user.type('anp')
      user.wait(pause)
      user.type('analyse')
      expect(user.index).toBe(1)
      expect(user.wrongCount).toBe(1)

      const other = practise(['analyse', 'x'])
      other.type('anp')
      other.wait(pause)
      other.type('alyse')
      expect(other.index).toBe(1)
      expect(other.wrongCount).toBe(1)
    }
  })

  test('the first letter by chance, and then the one that was due', () => {
    const user = practise(['analyse', 'x'])
    user.type('anay')
    user.wait(600)
    user.tap('a')
    user.type('lyse')
    expect(user.index).toBe(1)
    expect(user.wrongCount).toBe(1)
  })

  test('letters that were still on their way do not start the word over', () => {
    const user = practise(['banana', 'x'])
    // The `n` was missed, and the hand went on.
    user.type('bapbna')
    expect(user.word.at).toBeGreaterThanOrEqual(3)
  })

  test('every word of CET-4 can be finished from any mistake, in both ways', () => {
    const wrongKeys = (due: string) => LETTERS.filter((letter) => letter !== due && !isNeighbour(letter, due))
    const failed: string[] = []
    readWords('CET4_T.json').forEach((name, n) => {
      const letters = toLetters(name)
      if (letters.length < 2) return
      const place = n % letters.length
      const wrong = wrongKeys(letters[place])
      const key = wrong[(n * 7) % wrong.length]
      for (const pause of [0, 700]) {
        for (const rest of [letters, letters.slice(place)]) {
          const user = practise([name, 'x'])
          user.type(letters.slice(0, place) + key)
          user.wait(pause)
          user.type(rest)
          const [{ isDone, times }] = user.words
          const isInOrder = times.length === name.length && times.every((time, i) => i === 0 || time >= times[i - 1])
          if (!isDone || user.wrongCount !== 1 || !isInOrder) failed.push(`${name}, ${key} at ${place}, then ${rest} after ${pause}`)
        }
      }
    })
    expect(failed).toEqual([])
  })

  test('a real round on an iPhone, in which the user got stuck', () => {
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
    // The word was started over twice, the second time while it was right.
    expect(user.word.at).toBe(3)
    expect(user.wrongCount).toBe(1)
  })
})

test('from memory: the half that faces the right key is a slip, the other one a mistake', () => {
  const user = practise(['pollution'], false)
  user.type('poll')
  user.tap('y', 0.3, 0, 900)
  expect(user.wrongCount).toBe(0)
  user.tap('y', -0.2, 0, 900)
  expect(user.wrongCount).toBe(1)
})

test('from memory: a neighbour is pressed again, a second one starts over', () => {
  const user = practise(['pollution'], false)
  user.type('poll')
  user.tap('y', -0.2, 0, 900)
  expect(user.word.at).toBe(4)
  expect(user.wrongCount).toBe(1)
  user.tap('y', -0.2, 0, 900)
  expect(user.word.at).toBe(0)
  expect(user.wrongCount).toBe(1)
})

test('from memory: typing on does not hide a mistake', () => {
  const user = practise(['horizon'], false)
  user.type('horiz')
  user.tap('i', -0.2)
  user.tap('n')
  expect(user.word.at).toBe(5)
  expect(user.wrongCount).toBe(1)
})

test('from memory: after a neighbour and a break, typing on and starting over are both right', () => {
  const failed: string[] = []
  readWords('CET4_T.json').forEach((name) => {
    const letters = toLetters(name)
    if (letters.length < 2) return
    for (let place = 1; place < letters.length; place++) {
      for (const letter of LETTERS.filter((letter) => isNeighbour(letter, letters[place]))) {
        for (const isFacing of [true, false]) {
          for (const rest of [letters, letters.slice(place)]) {
            const word = new WordTyping(name, false)
            let now = 1000
            for (const typed of letters.slice(0, place)) word.type(typed, (now += 300))
            word.type(letter, (now += 300), { isFacing })
            now += 900
            for (const typed of rest) word.type(typed, (now += 300))
            const isRight = word.isDone && word.wrongCount === (isFacing ? 0 : 1) && !word.isPeeked
            if (!isRight) failed.push(`${name}, ${letter} at ${place}, then ${rest}, facing: ${isFacing}`)
          }
        }
      }
    }
  })
  expect(failed).toEqual([])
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

test('from memory: after a misspelling the word goes on from where the page shows it', () => {
  const user = practise(['government', 'x'], false)
  user.type('goverment', 240)
  expect(user.word.at).toBe(6)
  user.wait(900)
  user.type('ment')
  expect(user.index).toBe(1)
  expect(user.wrongCount).toBe(1)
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
  expect(user.log.map(({ kind }) => kind)).toEqual(['slip', 'carried'])
  expect(user.word.at).toBe(2)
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
