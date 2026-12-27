import { H, W, fmt, hash, p2, rng, svg, text } from './common.js'

// 方向一：键盘小镇。练得越久，镇上的房子越多、越高，亮着的窗越多。
const C = 0.866,
  S = 0.5
const DAY = {
  sky: '#C7CCFB',
  ink: '#23255A',
  soft: '#565A96',
  disc: '#FFF3D9',
  top: '#F7F6FF',
  left: '#B4B8EE',
  right: '#D3D6F8',
  letter: '#A2A6DD',
  base: '#8E93DB',
  baseL: '#6A6FC0',
  baseR: '#7C81CF',
  glow: '#FFC94D',
  off: '#8F94CC',
  wall: ['#FFFFFF', '#FFE9DC', '#E8F1FF', '#FFF2C9'],
  wallL: ['#D8DAF3', '#E8C6BC', '#BFD0EE', '#E6D3A0'],
  roof: ['#5B5FE0', '#F2785C', '#3FA796', '#F0A93B'],
  tree: ['#3FA796', '#5DBB8E', '#2F8C86'],
  q: '#6468F0',
  qL: '#4448BE',
  qR: '#5256D6',
  shadow: '#A5AAE6',
  trunk: '#7B5B57',
}
const NIGHT = {
  ...DAY,
  sky: '#1B1D4F',
  ink: '#FFFFFF',
  soft: '#B3B7EE',
  disc: '#FFE9A8',
  top: '#4A4EA3',
  left: '#2B2E72',
  right: '#383B8A',
  letter: '#7E83D6',
  base: '#34377F',
  baseL: '#23255E',
  baseR: '#2A2D6E',
  glow: '#FFD261',
  off: '#474B94',
  wall: ['#8286D8', '#9C83C4', '#6E93CF', '#A394C6'],
  wallL: ['#575BAE', '#6F5B9C', '#4A6BA6', '#75689E'],
  roof: ['#3A3EB0', '#C2566A', '#2B7D86', '#C7823D'],
  tree: ['#2B7D86', '#3C9488', '#236A78'],
  q: '#7B7FFF',
  qL: '#4F53C8',
  qR: '#6468E6',
  shadow: '#13153D',
  trunk: '#4C3A5E',
}
/** 天色：每次随机一种。只换环境的颜色，房子的颜色不变。 */
const DAYS = [
  DAY,
  {
    ...DAY,
    sky: '#FFD9C7',
    ink: '#4A2033',
    soft: '#87525A',
    disc: '#FFF4DC',
    top: '#FFF9F4',
    left: '#EFC2B0',
    right: '#FBE0D3',
    letter: '#D69C86',
    base: '#E0937C',
    baseL: '#B96A57',
    baseR: '#CC7E69',
    shadow: '#F2BAA6',
  },
  {
    ...DAY,
    sky: '#CDEBDD',
    ink: '#12403A',
    soft: '#3C6E62',
    disc: '#FFF6D6',
    top: '#F8FFFB',
    left: '#B0D9C8',
    right: '#D5EFE4',
    letter: '#86BBA6',
    base: '#74B69D',
    baseL: '#4E8F79',
    baseR: '#62A38B',
    shadow: '#A6D4C1',
  },
  {
    ...DAY,
    snow: true,
    sky: '#CFE3F6',
    ink: '#1B3556',
    soft: '#4B6B91',
    disc: '#FFF9E6',
    top: '#FFFFFF',
    left: '#BAD3E9',
    right: '#DCEAF6',
    letter: '#96B5D3',
    base: '#86AED2',
    baseL: '#5D86AD',
    baseR: '#7199BF',
    shadow: '#ABC9E3',
  },
]
const NIGHTS = [
  NIGHT,
  {
    ...NIGHT,
    crescent: true,
    sky: '#0C3440',
    soft: '#9CCBD0',
    disc: '#FFF1C2',
    top: '#34727C',
    left: '#1A4A55',
    right: '#265D68',
    letter: '#6FB0B8',
    base: '#235A65',
    baseL: '#123C47',
    baseR: '#1A4A56',
    shadow: '#082730',
  },
  {
    ...NIGHT,
    crescent: true,
    sky: '#3A1B45',
    soft: '#D9B3DE',
    disc: '#FFE2B0',
    top: '#7B4A8A',
    left: '#4F2A5C',
    right: '#643A73',
    letter: '#B386C2',
    base: '#5B3269',
    baseL: '#3F2049',
    baseR: '#4D2959',
    shadow: '#2C1335',
  },
]
const seedOf = (d) => d.seed ?? `${d.days}-${d.words}`
const themeOf = (d, special) => {
  const list = special ? NIGHTS : DAYS
  return list[d.theme ?? hash('theme' + seedOf(d)) % list.length]
}
const ROWS = ['QWERTYUIOP', 'ASDFGHJKL;', 'ZXCVBNM,./']
const OFF = [0, 0.28, 0.72]

/**
 * spot 是留给捐赠者的那扇窗：{ label, rise } 让它黑着，上方写上 label，rise 把字再抬高几个键；{ on: true } 让它最后一个亮起来。
 */
export function townScene(data, special, { u = 86, ox = 0, oy = 0, lit = 1, beacon = special, spot } = {}) {
  const P = themeOf(data, special)
  const pt = (x, y, z) => [p2(ox + (x - y) * C * u), p2(oy + (x + y) * S * u - z * u)]
  const poly = (pts, fill, extra = '') =>
    `<path d="M${pts.map((a) => pt(...a).join(' ')).join('L')}Z" ${fill && `fill="${fill}"`} ${extra}/>`
  const round = (pts, fill, r) => poly(pts, fill, `stroke="${fill}" stroke-width="${r}" stroke-linejoin="round"`)
  const box = (x, y, z, w, d, h, t, l, r) =>
    poly(
      [
        [x, y + d, z],
        [x + w, y + d, z],
        [x + w, y + d, z + h],
        [x, y + d, z + h],
      ],
      l,
    ) +
    poly(
      [
        [x + w, y, z],
        [x + w, y + d, z],
        [x + w, y + d, z + h],
        [x + w, y, z + h],
      ],
      r,
    ) +
    poly(
      [
        [x, y, z + h],
        [x + w, y, z + h],
        [x + w, y + d, z + h],
        [x, y + d, z + h],
      ],
      t,
    )
  let k = 0
  const win = (pts, on) => poly(pts, on ? P.glow : P.off, on ? `class="lamp" style="--i:${k++}"` : '')
  const winL = (x, y, z, w, h, on) =>
    win(
      [
        [x, y, z],
        [x + w, y, z],
        [x + w, y, z + h],
        [x, y, z + h],
      ],
      on,
    )
  const winR = (x, y, z, w, h, on) =>
    win(
      [
        [x, y, z],
        [x, y + w, z],
        [x, y + w, z + h],
        [x, y, z + h],
      ],
      on,
    )

  const rand = rng('town' + seedOf(data))
  const days = Math.max(data.days || 1, 1)
  const KH = 0.42
  const key = (x, y, w, t, l, r, ch, chFill) => {
    const g = 0.07,
      a = x + g,
      b = x + w - g,
      c = y + g,
      d = y + 1 - g,
      q = 0.09,
      rr = u * 0.09
    let s =
      round(
        [
          [a, d, 0],
          [b, d, 0],
          [b - q, d - q, KH],
          [a + q, d - q, KH],
        ],
        l,
        rr,
      ) +
      round(
        [
          [b, c, 0],
          [b, d, 0],
          [b - q, d - q, KH],
          [b - q, c + q, KH],
        ],
        r,
        rr,
      ) +
      round(
        [
          [a + q, c + q, KH],
          [b - q, c + q, KH],
          [b - q, d - q, KH],
          [a + q, d - q, KH],
        ],
        t,
        rr,
      )
    if (ch) {
      const [X, Y] = pt(x + 0.24, y + 0.74, KH)
      s += `<text transform="matrix(${C} ${S} ${-C} ${S} ${X} ${Y})" font-family="Qgab" font-weight="600" font-size="${
        u * 0.52
      }" fill="${chFill}">${ch}</text>`
    }
    return s
  }
  let spotAt
  const house = (x, y, floors, ci, flip, hasSpot) => {
    const w = 0.66,
      d = 0.62,
      X = x + 0.17,
      Y = y + 0.19,
      z = KH,
      h = 0.34 + floors * 0.3
    let s = box(X, Y, z, w, d, h, P.wall[ci], P.wallL[ci], P.wall[ci])
    for (let f = 0; f < floors; f++)
      for (let i = 0; i < 2; i++) {
        const isLit = rand() < lit * 0.86
        const isSpot = hasSpot && f === Math.min(floors, 2) - 1 && i === 0
        const at = [X + 0.1 + i * 0.28, Y + d, z + 0.24 + f * 0.3, 0.17, 0.18]
        s += winL(...at, isLit && !isSpot)
        if (isSpot) spotAt = { center: pt(X + 0.185, Y + d, z + 0.33 + f * 0.3), at }
        s += winR(X + w, Y + 0.09 + i * 0.27, z + 0.24 + f * 0.3, 0.16, 0.18, rand() < lit * 0.62)
      }
    const e = 0.07,
      zt = z + h,
      ry = 0.36,
      m = Y + d / 2,
      n = X + w / 2,
      R = P.roof[ci],
      dark = `fill="${P.ink === '#FFFFFF' ? '#000' : '#23255A'}" fill-opacity=".22"`
    if (floors >= 3 && flip) {
      // 平顶楼：女儿墙和小阁楼
      s +=
        box(X - 0.04, Y - 0.04, zt, w + 0.08, d + 0.08, 0.1, R, R, R) +
        poly(
          [
            [X - 0.04, Y + d + 0.04, zt],
            [X + w + 0.04, Y + d + 0.04, zt],
            [X + w + 0.04, Y + d + 0.04, zt + 0.1],
            [X - 0.04, Y + d + 0.04, zt + 0.1],
          ],
          '',
          dark,
        )
      s += box(X + 0.16, Y + 0.14, zt + 0.1, 0.28, 0.26, 0.2, P.wall[ci], P.wallL[ci], P.wall[ci])
    } else if (flip) {
      // 屋脊沿 x
      s += poly(
        [
          [X + w, Y, zt],
          [X + w, Y + d, zt],
          [X + w, m, zt + ry],
        ],
        P.wall[ci],
      )
      s += poly(
        [
          [X - e, Y + d + e, zt - 0.05],
          [X + w + e, Y + d + e, zt - 0.05],
          [X + w + e, m, zt + ry],
          [X - e, m, zt + ry],
        ],
        R,
      )
    } else {
      // 屋脊沿 y
      s += poly(
        [
          [X, Y + d, zt],
          [X + w, Y + d, zt],
          [n, Y + d, zt + ry],
        ],
        P.wallL[ci],
      )
      s += poly(
        [
          [X + w + e, Y - e, zt - 0.05],
          [X + w + e, Y + d + e, zt - 0.05],
          [n, Y + d + e, zt + ry],
          [n, Y - e, zt + ry],
        ],
        R,
      )
    }
    return s
  }
  const tree = (x, y, sc, ci, cone) => {
    const [X, Y] = pt(x, y, KH),
      r = u * 0.27 * sc,
      col = P.tree[ci]
    let s = `<ellipse cx="${X}" cy="${Y}" rx="${r * 0.8}" ry="${r * 0.42}" fill="${P.left}" opacity=".7"/><path d="M${X} ${Y}v${
      -r * 1.4
    }" stroke="${P.trunk}" stroke-width="${r * 0.24}" stroke-linecap="round"/>`
    s += cone
      ? `<path d="M${X} ${Y - r * 3.5}L${X + r * 0.95} ${Y - r * 0.75}Q${X} ${Y - r * 0.3} ${X - r * 0.95} ${
          Y - r * 0.75
        }Z" fill="${col}" stroke="${col}" stroke-width="${r * 0.2}" stroke-linejoin="round"/>`
      : `<circle cx="${X}" cy="${Y - r * 1.9}" r="${r}" fill="${col}"/><path d="M${X + r * 0.35} ${Y - r * 2.45}a${r * 0.65} ${
          r * 0.65
        } 0 0 1 ${r * 0.25} ${r * 0.6}" stroke="#fff" stroke-opacity=".45" stroke-width="${r * 0.14}" fill="none" stroke-linecap="round"/>`
    return s
  }
  const lamp = (x, y) => {
    const [X, Y] = pt(x, y, KH)
    const h = u * 0.62
    return `<circle cx="${X}" cy="${Y - h}" r="${u * 0.3}" fill="${
      P.glow
    }" opacity=".22" class="lamp" style="--i:${k}"/><path d="M${X} ${Y}v${-h}" stroke="${
      P.ink === '#FFFFFF' ? '#B3B7EE' : P.ink
    }" stroke-width="${u * 0.05}" stroke-linecap="round"/><circle cx="${X}" cy="${Y - h}" r="${u * 0.12}" fill="${
      P.glow
    }" class="lamp" style="--i:${k++}"/>`
  }
  const lighthouse = (x, y) => {
    const [X, Y] = pt(x, y, KH),
      a = u * 0.36,
      b = u * 0.23,
      h = u * 2.35,
      t = Y - h
    const band = (f, g, c) => {
      const wa = a + (b - a) * f,
        wb = a + (b - a) * g,
        ya = Y - h * f,
        yb = Y - h * g
      return `<path d="M${X - wa} ${ya}Q${X} ${ya + wa * 0.6} ${X + wa} ${ya}L${X + wb} ${yb}Q${X} ${yb + wb * 0.6} ${
        X - wb
      } ${yb}Z" fill="${c}"/>`
    }
    const gr = (id, x2) =>
      `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${X}" y1="0" x2="${x2}" y2="0"><stop stop-color="${P.glow}" stop-opacity=".5"/><stop offset="1" stop-color="${P.glow}" stop-opacity="0"/></linearGradient>`
    let s = `<defs>${gr('bl', X - u * 7)}${gr('br', X + u * 7)}</defs><g class="beam"><path d="M${X} ${t - u * 0.26}L${X - u * 9} ${
      t - u * 2.1
    }V${t + u * 0.5}Z" fill="url(#bl)"/><path d="M${X} ${t - u * 0.26}L${X + u * 9} ${t - u * 1.7}V${t + u * 0.7}Z" fill="url(#br)"/></g>`
    for (let i = 0; i < 5; i++) s += band(i / 5, (i + 1) / 5, i % 2 ? '#F0705F' : '#FFFFFF')
    s += `<path d="M${X} ${Y + a * 0.3}Q${X + a * 0.7} ${Y + a * 0.3} ${X + a} ${Y}L${X + b} ${t}Q${X + b * 0.5} ${t + b * 0.3} ${X} ${
      t + b * 0.3
    }Z" fill="#23255A" opacity=".14"/>`
    s += `<ellipse cx="${X}" cy="${t}" rx="${b * 1.4}" ry="${b * 0.5}" fill="${P.ink === '#FFFFFF' ? '#DADCFF' : P.ink}"/><rect x="${
      X - b * 0.75
    }" y="${t - u * 0.42}" width="${b * 1.5}" height="${u * 0.42}" rx="4" fill="${P.glow}" class="lamp" style="--i:0"/><path d="M${
      X - b * 0.25
    } ${t - u * 0.42}v${u * 0.4}M${X + b * 0.25} ${t - u * 0.42}v${u * 0.4}" stroke="#C2566A" stroke-width="3"/><path d="M${X - b * 1.05} ${
      t - u * 0.4
    }Q${X} ${t - u * 0.92} ${X + b * 1.05} ${t - u * 0.4}Z" fill="#F0705F"/><path d="M${X} ${t - u * 0.64}v${
      -u * 0.16
    }" stroke="#F0705F" stroke-width="6" stroke-linecap="round"/><circle cx="${X}" cy="${t - u * 0.22}" r="${u * 0.8}" fill="${
      P.glow
    }" opacity=".18"/>`
    return s
  }

  // 键位：房子、树、路灯按随机顺序逐个长出来，Q 键永远留给标志，正前方的 A、S 也空着，不挡住它。
  const plots = []
  ROWS.forEach((row, r) => [...row].forEach((ch, i) => plots.push({ ch, x: i + OFF[r], y: r })))
  const order = plots
    .filter((q) => !'QAS'.includes(q.ch))
    .map((q) => ({ q, r: rand() + Math.abs(q.x - 5) * 0.045 }))
    .sort((a, b) => a.r - b.r)
    .map((o) => o.q)
  const count = Math.min(Math.round(3 + 3.5 * Math.log(days)), 26)
  const tall = Math.min(1 + Math.log10(days) * 1.15, 4.4)
  order.slice(0, count).forEach((q, i) => {
    q.kind = ['house', 'tree', 'house', 'lamp', 'house', 'tree', 'house'][i % 7]
    q.f = Math.max(1, Math.round(1 + rand() * (tall - 1)))
    if (q.ch === 'X') q.f = Math.min(q.f, 2)
    q.c = Math.floor(rand() * 4)
    q.flip = rand() < 0.5
    q.t = rand()
  })
  // 留给捐赠者的窗在最靠后的房子上，前面没有东西挡住。
  const spotHouse =
    spot &&
    order
      .slice(0, count)
      .filter((q) => q.kind === 'house')
      .sort((a, b) => a.x + a.y - b.x - b.y)[0]
  let s = ''
  const bw = 10.95
  s +=
    `<g transform="translate(0 ${u * 1.05})" opacity="${special ? 0.75 : 0.8}">` +
    round(
      [
        [-0.15, -0.15, 0],
        [bw, -0.15, 0],
        [bw, 4.2, 0],
        [-0.15, 4.2, 0],
      ],
      P.shadow,
      u * 0.5,
    ) +
    '</g>'
  s +=
    round(
      [
        [-0.12, 4.15, -0.5],
        [bw, 4.15, -0.5],
        [bw, 4.15, -0.06],
        [-0.12, 4.15, -0.06],
      ],
      P.baseL,
      u * 0.22,
    ) +
    round(
      [
        [bw, -0.12, -0.5],
        [bw, 4.15, -0.5],
        [bw, 4.15, -0.06],
        [bw, -0.12, -0.06],
      ],
      P.baseR,
      u * 0.22,
    ) +
    round(
      [
        [-0.12, -0.12, -0.04],
        [bw, -0.12, -0.04],
        [bw, 4.15, -0.04],
        [-0.12, 4.15, -0.04],
      ],
      P.base,
      u * 0.22,
    )
  const items = plots.map((q) => ({ d: q.x + q.y * 1.001, q }))
  items.sort((a, b) => a.d - b.d)
  // 后排先画：同一排从左到右，排与排之间从后到前
  for (let r = 0; r < 3; r++)
    for (const { q } of items.filter((i) => i.q.y === r)) {
      const isQ = q.ch === 'Q'
      s += isQ ? key(q.x, q.y, 1, P.q, P.qL, P.qR, 'Q', '#fff') : key(q.x, q.y, 1, P.top, P.left, P.right, q.kind ? '' : q.ch, P.letter)
      if (q.kind === 'house')
        s += `<g class="grow" style="--g:${order.indexOf(q)}">${house(q.x, q.y, q.f, q.c, q.flip, q === spotHouse)}</g>`
      if (q.kind === 'tree')
        s += `<g class="grow" style="--g:${order.indexOf(q)}">${
          tree(q.x + 0.34, q.y + 0.4, 0.8 + q.t * 0.3, q.c % 3, q.flip) +
          (days > 7 ? tree(q.x + 0.68, q.y + 0.66, 0.62, (q.c + 1) % 3, !q.flip) : '')
        }</g>`
      if (q.kind === 'lamp') s += lamp(q.x + 0.5, q.y + 0.5)
    }
  s += key(0.1, 3, 1.55, P.top, P.left, P.right) + key(1.8, 3, 1.4, P.top, P.left, P.right)
  s += key(3.35, 3, 4.6, P.top, P.left, P.right)
  s += key(8.1, 3, 1.3, P.top, P.left, P.right) + key(9.55, 3, 1.17, P.top, P.left, P.right)
  if (beacon) s += lighthouse(8.75, 3.5)
  if (days >= 14) s += tree(1.0, 3.5, 0.8, 1, false)
  if (days >= 30) s += tree(4.0, 3.45, 0.7, 0, true) + tree(4.5, 3.6, 0.55, 2, false)
  if (days >= 60) s += lamp(6.9, 3.5)
  if (spotAt) {
    const [X, Y] = spotAt.center
    if (spot.on) {
      k = 70
      s +=
        `<circle cx="${X}" cy="${Y}" r="${u * 0.42}" fill="${P.glow}" opacity=".32" class="lamp" style="--i:${k}"/>` +
        winL(...spotAt.at, true)
    } else {
      const size = 30
      // 汉字占一个字宽，字母约占半个。
      const w = [...spot.label].reduce((sum, c) => sum + (c > '⺀' ? 1 : 0.53), 0) * size + 48
      const top = Y - u * (1.95 + (spot.rise ?? 0))
      // 月亮在右边，所以标签靠左，但仍盖住指向窗户的线。
      const right = Math.max(X + 24, Math.min(X + 80, ox + 190))
      s += `<g fill="none" stroke="#fff" stroke-width="4"><path d="M${X} ${Y - 18}V${
        top + 30
      }"/><circle cx="${X}" cy="${Y}" r="18"/><circle class="ring" cx="${X}" cy="${Y}" r="18"/></g><rect class="label" x="${
        right - w
      }" y="${top - 30}" width="${w}" height="66" rx="22" fill="#fff"/><text x="${right - w / 2}" y="${
        top + 14
      }" font-size="${size}" font-weight="500" text-anchor="middle" fill="#23255A">${spot.label}</text>`
    }
  }
  return s
}
export function townSky(data, special, { w = W, h = H, discX = 806, discY = 588, r = 136, stars = 46, clear = [700, 390] } = {}) {
  const P = themeOf(data, special),
    rand = rng('sky' + seedOf(data))
  let s = `<rect width="${w}" height="${h}" fill="${P.sky}"/>`
  if (special)
    for (let i = 0; i < stars; i++) {
      const x = rand() * w,
        y = rand() * h * 0.62,
        q = 1.5 + rand() * 3
      if (x < clear[0] && y < clear[1]) continue // 文字后面不放星星
      s += `<circle class="star" cx="${p2(x)}" cy="${p2(y)}" r="${p2(q)}" fill="#fff" opacity="${p2(0.25 + rand() * 0.6)}"/>`
    }
  s += `<circle cx="${discX}" cy="${discY}" r="${r}" fill="${P.disc}"/>`
  if (P.crescent) s += `<circle cx="${discX - r * 0.42}" cy="${discY - r * 0.24}" r="${r * 0.86}" fill="${P.sky}"/>`
  if (P.snow)
    for (let i = 0; i < 60; i++) {
      const x = rand() * w,
        y = rand() * h * 0.86,
        q = 2.5 + rand() * 4.5
      if (x < clear[0] && y < clear[1]) continue
      s += `<circle cx="${p2(x)}" cy="${p2(y)}" r="${p2(q)}" fill="#fff"/>`
    }
  if (!special) {
    const cl = (x, y, k) =>
      `<path transform="translate(${x} ${y}) scale(${k})" d="M0 0h150a26 26 0 0 0-6-51 44 44 0 0 0-83-14A34 34 0 0 0 9-42 21 21 0 0 0 0 0Z" fill="#fff" opacity=".85"/>`
    s += cl(discX - r * 1.55, discY + r * 0.55, r / 170) + cl(discX + r * 0.35, discY - r * 0.2, r / 260)
  }
  return s
}
export function townCard(data, special) {
  const P = themeOf(data, special)
  let s = townSky(data, special)
  s += townScene(data, special, { u: 75, ox: 330, oy: 590 })
  const has = data.words > 0
  s += text(84, 172, has ? `${fmt(data.days)} 天，` : '一下一下，', { size: 84, font: 'serif', w: 600, fill: P.ink })
  s += text(84, 288, '敲亮一座小镇', { size: 84, font: 'serif', w: 600, fill: P.ink })
  if (has) s += text(86, 362, `${fmt(data.words)} 个词，都是一个字母一个字母敲出来的。`, { size: 32, font: 'serif', w: 500, fill: P.soft })
  s += text(84, 1312, '谢谢你，让这里的灯一直亮着。', { size: 32, font: 'serif', w: 600, fill: P.ink })
  s += text(84, 1362, `Qwerty Learner\u3000${data.date}`, { size: 26, font: 'serif', w: 500, fill: P.soft })
  s += text(W - 84, 1362, 'qwerty.kaiyi.cool', { size: 26, font: 'serif', w: 500, fill: P.soft, anchor: 'end' })
  return svg(s)
}
