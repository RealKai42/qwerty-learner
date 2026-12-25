/** How many letters are missing, too many, wrong or swapped with their neighbor. */
export function countTypos(a: string, b: string): number {
  const rows = [Array.from({ length: b.length + 1 }, (_, j) => j)]
  for (let i = 1; i <= a.length; i++) {
    rows.push([i])
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let best = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) best = Math.min(best, rows[i - 2][j - 2] + 1)
      rows[i].push(best)
    }
  }
  return rows[a.length][b.length]
}

/** Whether the new spelling corrects the old one, instead of being another word: one typo in every four letters at most. */
export function isCorrection(oldName: string, name: string): boolean {
  const [from, to] = [oldName, name].map((text) => text.trim().toLowerCase())
  return countTypos(from, to) <= Math.max(1, Math.floor(Math.max(from.length, to.length) / 4))
}
