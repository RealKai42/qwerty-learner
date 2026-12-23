const STEP = 10

/** Counts times in steps of 10 ms. It gives a median without keeping every time. */
export class Histogram {
  private counts: Uint32Array
  total = 0

  constructor(max: number) {
    this.counts = new Uint32Array(max / STEP + 1)
  }

  /** A time above the maximum counts as the maximum. */
  add(time: number) {
    const index = Math.min(Math.max(Math.round(time / STEP), 0), this.counts.length - 1)
    this.counts[index] += 1
    this.total += 1
  }

  get median(): number {
    let left = this.total / 2
    for (let i = 0; i < this.counts.length; i++) {
      left -= this.counts[i]
      if (left <= 0) return i * STEP
    }
    return 0
  }
}
