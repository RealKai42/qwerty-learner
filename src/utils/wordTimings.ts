import timings from '@/assets/wordTimings.json'

/** `lead` and `trail` are the silence before and after the word, in milliseconds. `gain` makes the words equally loud. */
export type WordTiming = { lead: number; trail: number; gain: number }

/**
 * Youdao's files come from different sources: with 20 to 1000 ms of silence, and some three times
 * as loud as others. These were measured for the 2000 most frequent words of the example sentences.
 *
 * Each word has one character, which stands for the kind of its file: the silence before the word,
 * the silence after it, and the loudness in hundredths. A word that Youdao does not have is "-".
 */
const KIND_CHARACTERS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
const places = new Map(timings.words.split(' ').map((word, index) => [word, index] as const))

/** Loud words come down to this. A page cannot make the others louder. */
const LOUDNESS = 0.2
const getGain = (loudness: number) => Math.min(1, LOUDNESS / loudness)

/** For the other words. How long a word takes depends on its letters, and the rest of its file is silence. */
function estimate(word: string, isBritish: boolean, duration: number): WordTiming {
  const silence = duration - (260 + 38 * word.length)
  const isLoud = isBritish || (silence > 650 && silence < 1050)
  const gain = getGain(isLoud ? 0.34 : 0.18)
  if (silence < 250) return { lead: 60, trail: 60, gain }
  if (silence < 450) return { lead: 40, trail: 290, gain }
  if (silence < 650) return { lead: 50, trail: 310, gain }
  if (silence < 1050) return { lead: 320, trail: 320, gain }
  if (silence < 1150) return { lead: 340, trail: 430, gain }
  if (silence < 1500) return { lead: 380, trail: 680, gain }
  return { lead: 400, trail: 550, gain }
}

export function getWordTiming(word: string, isBritish: boolean, duration: number): WordTiming {
  const place = places.get(word)
  const kinds = isBritish ? timings.uk : timings.us
  const kind = place === undefined ? undefined : timings.kinds[KIND_CHARACTERS.indexOf(kinds[place])]
  if (!kind) return estimate(word, isBritish, duration)
  const [lead, trail, loudness] = kind
  return { lead, trail, gain: getGain(loudness / 100) }
}
