import { Howler } from 'howler'

/**
 * Howler opens an audio context even for the words, which play through an element and do not need it. All contexts of a page share
 * one output. While this one is open, an iPhone keeps the output it stopped for another app, and a new context for the keys gets
 * that one again.
 */

/** Howler asks its context to run at each of the first touches. All answers have come by then, in milliseconds. */
const ANSWER_TIME = 1000

let closeTimer = 0

/** Howler only needs its context until the first touch has allowed sound. `isUrgent`: the keys have no sound because of it. */
export function closeHowlerSound(isUrgent: boolean) {
  const { ctx, _audioUnlocked: isUnlocked } = Howler as typeof Howler & { _audioUnlocked?: boolean }
  if (!isUnlocked || !ctx || ctx.state === 'closed') return
  const close = () => {
    window.clearTimeout(closeTimer)
    closeTimer = 0
    if (ctx.state !== 'closed') ctx.close().catch(() => undefined)
  }
  if (isUrgent || ctx.state !== 'running') close()
  else if (!closeTimer) closeTimer = window.setTimeout(close, ANSWER_TIME)
}

/** The page of a computer plays the keys with Howler, which opens a context when it has none. */
export function reopenHowlerSound() {
  window.clearTimeout(closeTimer)
  closeTimer = 0
  if (Howler.ctx?.state === 'closed') Object.assign(Howler, { ctx: null })
}
