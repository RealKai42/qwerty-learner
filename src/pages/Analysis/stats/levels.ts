/** Where the levels begin. The charts of the page and the share pictures have the same ones. */

/**
 * By the letters, so that words, sentences and articles count alike. A chapter of 20 words has about 140, and the
 * strongest colour is for a day with five chapters.
 */
export const getDayLevel = (letters: number) => (letters === 0 ? 0 : letters < 140 ? 1 : letters < 350 ? 2 : letters < 700 ? 3 : 4)

/** By the share of the words that were right at once. */
export const getChapterLevel = (share: number) => (share < 0.65 ? 0 : share < 0.85 ? 1 : 2)

/** A pause is this many times longer than the usual time between two letters of the word. */
const PAUSE_FACTOR = 2

/** A shorter time is no pause, even in a quick word. In milliseconds. */
const MIN_PAUSE = 400

export const isPause = (time: number, usual: number) => time > MIN_PAUSE && time > usual * PAUSE_FACTOR
