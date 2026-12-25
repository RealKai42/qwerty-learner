/**
 * Small scenes on keycaps for the pages that have nothing to show yet, drawn like the keyboard town of the donation:
 * the same angle, the same colours by day and by night.
 */
const C = 0.866,
  S = 0.5
type Palette = Record<string, string>
type Point = [number, number, number]
export type EmptyArtKind = 'errors' | 'words' | 'known' | 'stats'

const DAY: Palette = {
  top: '#F7F6FF',
  left: '#B4B8EE',
  right: '#D3D6F8',
  letter: '#A2A6DD',
  base: '#8E93DB',
  baseL: '#6A6FC0',
  baseR: '#7C81CF',
  glow: '#FFC94D',
  q: '#6468F0',
  qL: '#4448BE',
  qR: '#5256D6',
  shadow: '#E4E6FA',
  trunk: '#7B5B57',
  wall: '#FFFFFF',
  wallL: '#D8DAF3',
  coral: '#F2785C',
  coralL: '#C9563F',
  coralR: '#DE6A50',
  green: '#3FA796',
  green2: '#5DBB8E',
  amber: '#F0A93B',
  amberL: '#C98524',
  amberR: '#DC982F',
  pole: '#565A96',
}
const NIGHT: Palette = {
  ...DAY,
  top: '#4A4EA3',
  left: '#2B2E72',
  right: '#383B8A',
  letter: '#7E83D6',
  base: '#34377F',
  baseL: '#23255E',
  baseR: '#2A2D6E',
  glow: '#FFD261',
  q: '#7B7FFF',
  qL: '#4F53C8',
  qR: '#6468E6',
  shadow: '#15162B',
  trunk: '#4C3A5E',
  wall: '#8286D8',
  wallL: '#575BAE',
  coral: '#E0705C',
  coralL: '#A84C40',
  coralR: '#C25D4E',
  green: '#2B7D86',
  green2: '#3C9488',
  amber: '#E0A040',
  amberL: '#A87428',
  amberR: '#C48A34',
  pole: '#B3B7EE',
}
/** The picture as the text of an SVG. Nothing in it comes from the user. */
export function drawEmptyArt(kind: EmptyArtKind, isDark: boolean): string {
  const P = isDark ? NIGHT : DAY
  const u = 40
  const ox = 160,
    oy = kind === 'stats' ? 84 : 70
  const pt = (x: number, y: number, z: number) => [+(ox + (x - y) * C * u).toFixed(1), +(oy + (x + y) * S * u - z * u).toFixed(1)]
  const poly = (pts: Point[], fill: string, extra = '') =>
    `<path d="M${pts.map((a) => pt(...a).join(' ')).join('L')}Z" fill="${fill}" ${extra}/>`
  const round = (pts: Point[], fill: string, r = u * 0.09) =>
    poly(pts, fill, `stroke="${fill}" stroke-width="${r}" stroke-linejoin="round"`)
  const box = (x: number, y: number, z: number, w: number, d: number, h: number, t: string, l: string, r: string) =>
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
  /** A keycap on the square (x, y), `h` high. */
  type Key = { h?: number; t?: string; l?: string; r?: string; ch?: string; mark?: 'cross' | 'check' }
  const key = (x: number, y: number, { h = 0.42, t = P.top, l = P.left, r = P.right, ch, mark }: Key = {}) => {
    const w = 1
    const g = 0.07,
      a = x + g,
      b = x + w - g,
      c = y + g,
      d = y + 1 - g,
      q = 0.09
    let s =
      round(
        [
          [a, d, 0],
          [b, d, 0],
          [b - q, d - q, h],
          [a + q, d - q, h],
        ],
        l,
      ) +
      round(
        [
          [b, c, 0],
          [b, d, 0],
          [b - q, d - q, h],
          [b - q, c + q, h],
        ],
        r,
      ) +
      round(
        [
          [a + q, c + q, h],
          [b - q, c + q, h],
          [b - q, d - q, h],
          [a + q, d - q, h],
        ],
        t,
      )
    if (ch) {
      const [X, Y] = pt(x + 0.26, y + 0.76, h)
      s += `<text transform="matrix(${C} ${S} ${-C} ${S} ${X} ${Y})" font-weight="700" font-size="${u * 0.52}" fill="${
        P.letter
      }">${ch}</text>`
    }
    if (mark) {
      // Drawn along the screen, not along the key, so that they read as a cross and a tick.
      const [X, Y] = pt(x + 0.5, y + 0.5, h)
      const d = mark === 'cross' ? 'M-6 -4.5L6 4.5M6 -4.5L-6 4.5' : 'M-8 0L-2.5 4.5L8 -4.5'
      s += `<path transform="translate(${X} ${Y})" d="${d}" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`
    }
    return s
  }
  const tree = (x: number, y: number, z: number, k = 1, c = P.green) => {
    const [X, Y] = pt(x, y, z)
    return `<rect x="${X - 1.5 * k}" y="${Y - 12 * k}" width="${3 * k}" height="${12 * k}" rx="1.5" fill="${P.trunk}"/><path d="M${X} ${
      Y - 40 * k
    }L${X + 10 * k} ${Y - 10 * k}Q${X} ${Y - 5 * k} ${X - 10 * k} ${
      Y - 10 * k
    }Z" fill="${c}" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>`
  }
  const house = (x: number, y: number, z: number) => {
    const w = 0.5,
      d = 0.46,
      h = 0.5
    const rh = 0.3
    return (
      box(x, y, z, w, d, h, P.wall, P.wallL, P.wall) +
      // window and door on the two fronts
      poly(
        [
          [x + 0.1, y + d, z + 0.14],
          [x + 0.26, y + d, z + 0.14],
          [x + 0.26, y + d, z + 0.36],
          [x + 0.1, y + d, z + 0.36],
        ],
        P.glow,
      ) +
      poly(
        [
          [x + w, y + 0.12, z + 0.14],
          [x + w, y + 0.3, z + 0.14],
          [x + w, y + 0.3, z + 0.36],
          [x + w, y + 0.12, z + 0.36],
        ],
        P.glow,
      ) +
      // gable roof, ridge along y
      poly(
        [
          [x - 0.04, y + d + 0.04, z + h],
          [x + w / 2, y + d + 0.04, z + h + rh],
          [x + w / 2, y - 0.04, z + h + rh],
          [x - 0.04, y - 0.04, z + h],
        ],
        P.qL,
      ) +
      poly(
        [
          [x + w + 0.04, y + d + 0.04, z + h],
          [x + w / 2, y + d + 0.04, z + h + rh],
          [x + w / 2, y - 0.04, z + h + rh],
          [x + w + 0.04, y - 0.04, z + h],
        ],
        P.q,
      ) +
      poly(
        [
          [x, y + d, z + h],
          [x + w, y + d, z + h],
          [x + w / 2, y + d, z + h + rh - 0.02],
        ],
        P.wallL,
      )
    )
  }
  const flag = (x: number, y: number, z: number, c: string, hgt: number) => {
    const [X, Y] = pt(x, y, z),
      top = Y - hgt * u
    return `<rect x="${X - 1.2}" y="${top}" width="2.4" height="${hgt * u}" rx="1.2" fill="${P.pole}"/><path d="M${X + 1.2} ${
      top + 1
    }h17q2 0 1 2l-4 5 4 5q1 2 -1 2h-17Z" fill="${c}"/>`
  }
  /** A ribbon like the bookmark of the word book, standing on a key. */
  const bookmark = (x: number, y: number, z: number, c: string) => {
    const [X, Y] = pt(x, y, z)
    return `<path d="M${X - 9} ${Y - 46}q0 -4 4 -4h10q4 0 4 4v40l-9 -8 -9 8Z" fill="${c}"/>`
  }
  const shadow = (cx: number, cy: number, rx: number, ry: number) =>
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${P.shadow}"/>`
  let s = ''
  if (kind === 'errors') {
    // Three keys in a row; the one in the middle is the wrong key, pressed half down, with the red cross.
    s += shadow(160, 152, 120, 30)
    s += key(-0.1, 1.1) + key(1, 1.1, { ch: 'E' })
    s += key(1, 0, { t: P.coral, l: P.coralL, r: P.coralR, mark: 'cross', h: 0.3 })
    s += key(2.1, 0, { ch: 'R' }) + key(2.1, 1.1)
    s += tree(0.4, 1.6, 0.42, 0.9)
  } else if (kind === 'words') {
    s += shadow(160, 152, 120, 30)
    s += key(-0.1, 1.1, { ch: 'N' }) + key(1, 0, {}) + key(1, 1.1, { t: P.q, l: P.qL, r: P.qR }) + key(2.1, 0, { ch: 'W' }) + key(2.1, 1.1)
    s += bookmark(1.5, 1.6, 0.42, P.amber)
    s += tree(2.6, 1.6, 0.42, 0.8, P.green2)
  } else if (kind === 'known') {
    s += shadow(160, 152, 120, 30)
    s +=
      key(-0.1, 1.1) +
      key(1, 0, { ch: 'O' }) +
      key(1, 1.1) +
      key(2.1, 0, { ch: 'K' }) +
      key(2.1, 1.1, { t: P.green2, l: P.green, r: P.green, mark: 'check' })
    s += house(1.22, 1.3, 0.42)
    s += tree(0.4, 1.6, 0.42, 0.9)
  } else {
    // Keys as the bars of a chart, each one taller than the last.
    s += shadow(160, 168, 124, 28)
    s += key(1.3, -0.6, { h: 1.2, t: P.q, l: P.qL, r: P.qR }) + flag(1.8, -0.1, 1.2, P.amber, 0.55)
    s += key(1.3, 0.5, { h: 0.94 }) + key(1.3, 1.6, { h: 0.62 }) + key(1.3, 2.7, { h: 0.3 })
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 212" width="240" height="159" font-weight="700">${s}</svg>`
}
