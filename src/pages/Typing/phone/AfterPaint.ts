import { flushSync } from 'react-dom'

/** Work that can wait until the letter that was typed is on the screen: sounds, records, and the rest of the page. */
export class AfterPaint {
  private tasks: (() => void)[] = []
  private frame = 0
  private readonly channel = new MessageChannel()

  constructor() {
    // A frame callback still runs before the frame is painted. A message that is sent there comes after it.
    // React would draw what comes of it in another task, and a page that closes before that would lose the place in the chapter.
    this.channel.port1.onmessage = () => flushSync(() => this.flush())
  }

  add(task: () => void) {
    this.tasks.push(task)
    if (this.frame) return
    this.frame = requestAnimationFrame(() => this.channel.port2.postMessage(null))
  }

  /** Does it now, in its order. */
  flush() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
    while (this.tasks.length > 0) this.tasks.shift()?.()
  }

  get isEmpty() {
    return this.tasks.length === 0
  }
}
