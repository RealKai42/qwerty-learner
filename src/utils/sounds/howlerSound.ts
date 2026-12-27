import { Howler } from 'howler'

/**
 * Howler opens an audio context even for the words, which play through an element and do not need it. All contexts of a page share
 * one output. While this one is open, an iPhone keeps the output it stopped for another app, and a new context for the keys gets
 * that one again.
 */

/** Howler only needs its context until the first touch has allowed sound. */
export function closeHowlerSound() {
  const { ctx, _audioUnlocked: isUnlocked } = Howler as typeof Howler & { _audioUnlocked?: boolean }
  if (isUnlocked && ctx && ctx.state !== 'closed') ctx.close().catch(() => undefined)
}

/** The page of a computer plays the keys with Howler, which opens a context when it has none. */
export function reopenHowlerSound() {
  if (Howler.ctx?.state === 'closed') Object.assign(Howler, { ctx: null })
}
