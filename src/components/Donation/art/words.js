import { rng } from './common.js'
import { shapeScore } from './path.js'

/** 从敲过的词里挑出线条清楚的。practiced 只传内置词典的词。 */
export function pickWords(practiced, seed, avoid = []) {
  const good = [...new Set(practiced)]
    .slice(0, 400)
    .filter((w) => /^[a-z]{5,10}$/.test(w))
    .map((w) => [w, shapeScore(w)])
    .filter(([, s]) => s > 8)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 200)
    .map(([w]) => w)
  const rand = rng('words' + seed),
    fresh = good.filter((w) => !avoid.includes(w)),
    list = fresh.length ? fresh : good
  return list
    .map((w) => [rand(), w])
    .sort((a, b) => a[0] - b[0])
    .slice(0, 20)
    .map(([, w]) => w)
}
