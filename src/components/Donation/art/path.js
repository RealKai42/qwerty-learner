import { H, W, fmt, hash, p2, svg, text } from './common.js'

// 方向二：单词的形状。把一个词的字母在 QWERTY 键盘上依次连起来，每个词都有自己的线条。
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'],
  OFF = [0, 0.27, 0.78]
const POS = {}
ROWS.forEach((r, y) => [...r].forEach((c, i) => (POS[c] = [i + OFF[y], y])))
export const PALETTES = [
  { bg: '#FFD23F', ink: '#1B1464', key: '#C99B0A', from: [43, 45, 232], mid: [150, 70, 235], to: [255, 84, 132] },
  { bg: '#FF7A59', ink: '#3A0D2E', key: '#BF4728', from: [255, 246, 220], mid: [255, 214, 92], to: [255, 176, 208] },
  { bg: '#BFE8D8', ink: '#0C3B38', key: '#6FAE99', from: [0, 122, 104], mid: [24, 160, 200], to: [92, 84, 236] },
  { bg: '#4B4DED', ink: '#FFFFFF', key: '#9A9CFF', from: [255, 220, 84], mid: [255, 160, 110], to: [255, 128, 190] },
  { bg: '#FFC1D8', ink: '#5A0F3C', key: '#D67FA2', from: [230, 36, 88], mid: [255, 112, 60], to: [255, 176, 32] },
]
const DARK = { bg: '#15132E', ink: '#FFFFFF', key: '#6B68A6', from: [255, 214, 84], mid: [255, 150, 110], to: [255, 104, 160] }

/** 线条贴着自己平行走的程度，越小越清楚。 */
function tangle(word) {
  const s = sample(
    word,
    (x) => x * 94,
    (y) => y * 235,
    { n: 8, loop: 50 },
  ).filter((_, i) => i % 3 === 0)
  let n = 0
  for (let i = 1; i < s.length; i++)
    for (let j = i + 6; j < s.length; j++) {
      if (Math.hypot(s[i][0] - s[j][0], s[i][1] - s[j][1]) > 62) continue
      const a = Math.atan2(s[i][1] - s[i - 1][1], s[i][0] - s[i - 1][0]),
        b = Math.atan2(s[j][1] - s[j - 1][1], s[j][0] - s[j - 1][0])
      if (Math.abs(Math.sin(a - b)) < 0.42) n++
    }
  return n
}
/** 形状好不好看：转折多、铺得开的词优先。 */
export function shapeScore(word) {
  const p = [...word.toLowerCase()].map((c) => POS[c]).filter(Boolean)
  if (p.length < 4) return 0
  let turn = 0
  for (let i = 1; i < p.length - 1; i++) {
    const a = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]),
      b = Math.atan2(p[i + 1][1] - p[i][1], p[i + 1][0] - p[i][0])
    turn += Math.min(Math.abs(Math.sin((b - a) / 2)), 0.9)
  }
  const w = word.toLowerCase(),
    edges = new Set()
  let again = 0
  for (let i = 1; i < w.length; i++) {
    const e = [w[i - 1], w[i]].sort().join('')
    if (edges.has(e) || w[i] === w[i - 1]) again++
    edges.add(e)
  }
  const xs = p.map((q) => q[0]),
    ys = p.map((q) => q[1])
  return (
    (Math.max(...xs) - Math.min(...xs)) * new Set(ys).size + turn * 2 - Math.max(0, p.length - 10) * 4 - again * 6 - tangle(word) * 0.35
  )
}
function sample(word, X, Y, { n = 26, loop = 30 } = {}) {
  const L = [...word.toLowerCase()].filter((c) => POS[c])
  const pts = [],
    visits = {}
  L.forEach((c, i) => {
    const x = X(POS[c][0]),
      y = Y(POS[c][1])
    if (L[i - 1] === c)
      for (let k = 1; k < 8; k++) {
        const a = (k * Math.PI) / 4
        pts.push([x + Math.sin(a) * loop * 1.2, y - (1 - Math.cos(a)) * loop * 1.2])
      } // 双写的字母绕一个小圈
    const v = (visits[c] = (visits[c] || 0) + 1) - 1 // 再次经过同一个键时让开一点，不和自己重叠
    pts.push(L[i - 1] === c || !v ? [x, y] : [x + loop * 0.35 * (v % 2 ? 1 : -1), y + loop * 0.62 * (y > Y(1) ? -1 : 1)])
  })
  const P = [pts[0], ...pts, pts.at(-1)],
    out = []
  for (let i = 0; i < P.length - 3; i++) {
    // 向心 Catmull–Rom，不会甩出尖角
    const [a, b, c, d] = P.slice(i, i + 4),
      dist = (p, q) => Math.max(Math.hypot(p[0] - q[0], p[1] - q[1]) ** 0.34, 1e-3)
    const t1 = dist(a, b),
      t2 = t1 + dist(b, c),
      t3 = t2 + dist(c, d),
      m = Math.max(n, Math.round(Math.hypot(b[0] - c[0], b[1] - c[1]) / 9))
    for (let j = 0; j < m; j++) {
      const t = t1 + ((t2 - t1) * j) / m,
        mix = (p, q, u, v) => [0, 1].map((k) => ((v - t) * p[k] + (t - u) * q[k]) / (v - u))
      const A1 = mix(a, b, 0, t1),
        A2 = mix(b, c, t1, t2),
        A3 = mix(c, d, t2, t3),
        B1 = mix(A1, A2, 0, t2),
        B2 = mix(A2, A3, t1, t3)
      out.push(mix(B1, B2, t1, t2))
    }
  }
  out.push(pts.at(-1))
  return out
}
const STEP = 0.16
/** 按相等的间隔重新取点。 */
function even(pts, gap) {
  const out = [pts[0]]
  let left = gap
  for (let i = 1; i < pts.length; i++) {
    let [x, y] = pts[i - 1]
    const [X, Y] = pts[i]
    let d = Math.hypot(X - x, Y - y)
    while (d >= left) {
      x += ((X - x) * left) / d
      y += ((Y - y) * left) / d
      d -= left
      left = gap
      out.push([x, y])
    }
    left -= d
  }
  out.push(pts.at(-1))
  return out
}
const col = (P, f) => {
  const a = f < 0.5 ? P.from : P.mid,
    b = f < 0.5 ? P.mid : P.to,
    g = f < 0.5 ? f * 2 : f * 2 - 1
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * g)).join(' ')})`
}
export function ribbon(word, P, { x0 = 118, dx = 94, y0 = 560, dy = 235, width = 52, keys = true, keySize = 34, letters = true } = {}) {
  const X = (x) => x0 + x * dx,
    Y = (y) => y0 + y * dy
  let s = ''
  const used = new Set(word.toLowerCase())
  const s1 = even(sample(word, X, Y, { loop: width * (keys ? 0.95 : 0.8) }), width * STEP),
    N = s1.length - 1
  if (keys)
    for (const c in POS)
      if (!used.has(c) && !s1.some((q) => Math.hypot(q[0] - X(POS[c][0]), q[1] - Y(POS[c][1])) < width * 0.5 + keySize * 0.42))
        s += text(X(POS[c][0]), Y(POS[c][1]) + keySize * 0.3, c, { size: keySize, font: 'gab', w: 500, fill: P.key, anchor: 'middle' })
  const seg = (a, b) =>
    'M' +
    s1
      .slice(a, b + 1)
      .map((q) => `${p2(q[0])} ${p2(q[1])}`)
      .join('L')
  // 只在线条从自己上面跨过去的地方留一道细缝，两头慢慢收窄，边缘才光滑。
  const far = Math.ceil(2.6 / STEP),
    back = Math.ceil(1.1 / STEP),
    ease = Math.ceil(1.1 / STEP),
    near = new Int32Array(N + 1).fill(-1)
  for (let i = far; i <= N; i++)
    for (let j = i - far; j >= 0; j--)
      if (Math.hypot(s1[i][0] - s1[j][0], s1[i][1] - s1[j][1]) < width * 1.15) {
        near[i] = j
        break
      }
  const colour = (i) =>
    `<path d="${seg(Math.max(0, i - back), i + 1)}" stroke="${col(
      P,
      i / N,
    )}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" fill="none" class="rb" style="--f:${p2(i / N)}"/>`
  for (let i = 0; i < N; ) {
    if (near[i] < 0) {
      s += colour(i++)
      continue
    }
    let e = i
    while (e < N && near[e] >= 0 && near[e] < i) e++ // 这一段下面压着的都是更早画的线
    e = Math.max(e, i + 1)
    const open = i === 0 || near[i - 1] < 0,
      shut = e >= N || near[e] < 0
    for (let k = i; k < e; k++) {
      const g = Math.min(1, open ? (k - i + 1) / ease : 1, shut ? (e - k) / ease : 1)
      s += `<path d="${seg(k, k + 1)}" stroke="${P.bg}" stroke-width="${p2(
        width * (1 + 0.24 * g),
      )}" stroke-linecap="round" fill="none" class="rb" style="--f:${p2(k / N)}"/>`
    }
    for (let k = i; k < e; k++) s += colour(k)
    i = e
  }
  // 路过的字母印在线上
  const seen = new Set()
  if (letters)
    for (const c of word.toLowerCase())
      if (POS[c] && !seen.has(c)) {
        seen.add(c)
        s +=
          `<circle cx="${X(POS[c][0])}" cy="${Y(POS[c][1])}" r="${width * 0.4}" fill="${P.bg}"/>` +
          text(X(POS[c][0]), Y(POS[c][1]) + keySize * 0.3, c, { size: keySize, font: 'gab', w: 700, fill: P.ink, anchor: 'middle' })
      }
  return s
}
const DARKS = [DARK, { ...DARK, bg: '#0B3A3A', key: '#5E9C97' }, { ...DARK, bg: '#3D1238', key: '#A56A9C' }]
export const paletteOf = (word, special, seed) => {
  const list = special ? DARKS : PALETTES
  return list[hash('ink' + (seed ?? word)) % list.length]
}
export function pathCard(data, special, words = []) {
  if (special && words.length >= 8) return atlasCard(data, words)
  const P = paletteOf(data.word, special, data.seed)
  let s = `<rect width="${W}" height="${H}" fill="${P.bg}"/>`
  const size = Math.min(168, 1750 / data.word.length)
  s += text(80, 84 + size * 0.86, data.word, { size, font: 'gab', w: 800, fill: P.ink, ls: -size * 0.02 })
  s += text(86, 84 + size * 0.86 + 84, '在键盘上，是这个形状。', { size: 40, w: 700, fill: P.ink })
  s += ribbon(data.word, P)
  const has = data.words > 0
  s += text(84, 1246, has ? `练习 ${fmt(data.days)} 天，敲过 ${fmt(data.words)} 个词` : '每个词，都有自己的形状', {
    size: 40,
    w: 700,
    fill: P.ink,
  })
  s += text(84, 1304, '谢谢你支持 Qwerty Learner', { size: 28, w: 500, fill: P.ink })
  s +=
    text(84, 1362, data.date, { size: 26, font: 'gab', w: 500, fill: P.ink }) +
    text(W - 84, 1362, 'qwerty.kaiyi.cool', { size: 26, font: 'gab', w: 500, fill: P.ink, anchor: 'end' })
  return svg(s)
}

/** 大额版：用户敲过的词各画一个形状，拼成一张图鉴。 */
export function atlasCard(data, words) {
  const P = paletteOf('', true, data.seed ?? 'atlas'),
    n = words.length >= 20 ? 20 : words.length >= 12 ? 12 : 8,
    cols = n === 8 ? 2 : n === 12 ? 3 : 4,
    rows = n / cols
  let s = `<rect width="${W}" height="${H}" fill="${P.bg}"/>`
  s += text(84, 176, '敲过的词，', { size: 84, w: 800, fill: P.ink }) + text(84, 286, '都有自己的形状', { size: 84, w: 800, fill: P.ink })
  const cw = (W - 168) / cols,
    top = 350,
    rh = (1150 - top) / rows
  const inks = [
    [
      [255, 214, 84],
      [255, 160, 96],
      [255, 104, 130],
    ],
    [
      [120, 235, 200],
      [70, 190, 235],
      [120, 130, 255],
    ],
    [
      [255, 150, 200],
      [200, 120, 255],
      [110, 120, 255],
    ],
    [
      [255, 240, 200],
      [255, 170, 150],
      [255, 96, 96],
    ],
  ]
  words.slice(0, n).forEach((w, i) => {
    const c = i % cols,
      r = Math.floor(i / cols),
      g = inks[(c + r * 3 + (r >> 1)) % 4],
      ww = cw - 52
    const dx = ww / 9.4,
      x0 = 84 + c * cw + 10,
      dy = Math.min((rh - 78) / 2, dx * 2.3),
      y0 = top + r * rh + 24
    s += ribbon(w, { ...P, from: g[0], mid: g[1], to: g[2] }, { x0, dx, y0, dy, width: cols === 4 ? 14 : 20, keys: false, letters: false })
    s += text(x0 - 7, y0 + dy * 2 + 40, w, { size: 23, font: 'gab', w: 500, fill: P.ink, o: 0.72 })
  })
  s += text(84, 1246, `练习 ${fmt(data.days)} 天，敲过 ${fmt(data.words)} 个词`, { size: 40, w: 700, fill: P.ink })
  s += text(84, 1304, '谢谢你支持 Qwerty Learner', { size: 28, w: 500, fill: P.ink })
  s +=
    text(84, 1362, data.date, { size: 26, font: 'gab', w: 500, fill: P.ink }) +
    text(W - 84, 1362, 'qwerty.kaiyi.cool', { size: 26, font: 'gab', w: 500, fill: P.ink, anchor: 'end' })
  return svg(s)
}
