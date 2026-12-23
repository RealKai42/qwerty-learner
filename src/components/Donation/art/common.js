// 三套设计共用的小工具。每张图都是数据的纯函数，返回 1080×1440 的 SVG。
export const W = 1080
export const H = 1440
export const fmt = (n) => n.toLocaleString('en-US')
export const p2 = (n) => +n.toFixed(2)
export function hash(s) {
  let h = 2166136261
  for (const c of String(s)) {
    h ^= c.charCodeAt(0)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}
export function rng(seed) {
  let a = hash(seed)
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
let uid = 0
/** 同一页里会有好几张图，给每张图的 id 加上编号，互不影响。 */
const scoped = (s) => {
  const n = ++uid
  return s
    .replace(/ id="([^"]+)"/g, ` id="$1-${n}"`)
    .replace(/url\(#([^)]+)\)/g, `url(#$1-${n})`)
    .replace(/href="#([^"]+)"/g, `href="#$1-${n}"`)
}
export const svg = (body, { vb = `0 0 ${W} ${H}`, cls = '', extra = '' } = {}) =>
  scoped(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" class="${cls}" ${extra}>${body}</svg>`)
export const text = (x, y, s, { size = 32, font = 'sans', w = 400, fill = '#000', anchor = 'start', ls = 0, o = 1, extra = '' } = {}) =>
  `<text x="${x}" y="${y}" font-family="Q${font}" font-size="${size}" font-weight="${w}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${ls}" opacity="${o}" ${extra}>${s}</text>`
