import { H, W, fmt, hash, p2, rng, svg, text } from './common.js'

// 方向三：陪练的猫。纪念图片是一枚邮票，面值是单词数，邮戳是捐赠日期。
const INK = '#26233B',
  PINK = '#FF9FA8',
  KEYC = '#FFFFFF'
/** 花色：b 身体，p 花纹，e 眼睛和嘴。 */
export const COATS = [
  { b: '#FFFFFF', p: '#F6A04D', e: INK }, // 三花
  { b: '#FFC27A', p: '#EE8A3C', e: INK }, // 橘猫
  { b: '#4A4763', p: '#FFFFFF', e: '#FFE08A', toe: '#A19DC4' }, // 奶牛猫
  { b: '#C9CFDD', p: '#8F98B2', e: INK }, // 灰猫
]
const st = `stroke="${INK}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"`
const eyes = (c) => ({
  open: (d = 0) =>
    `<g class="eyes" transform="translate(${d} 0)"><ellipse cx="-48" cy="0" rx="9" ry="12" fill="${c.e}"/><ellipse cx="48" cy="0" rx="9" ry="12" fill="${c.e}"/></g>`,
  happy: () => `<path d="M-64 6q16 -20 32 0M32 6q16 -20 32 0" fill="none" ${st} style="stroke:${c.e}"/>`,
  sleep: () => `<path d="M-64 -2q16 16 32 0M32 -2q16 16 32 0" fill="none" ${st} style="stroke:${c.e}"/>`,
})
/** 头，圆点在两眼之间。 */
export const head = (eye = 'open', c = COATS[0]) => `<g>
  <path d="M-128 -10 C-132 -60 -126 -112 -112 -146 C-88 -140 -66 -122 -52 -104 C-20 -114 20 -114 52 -104 C66 -122 88 -140 112 -146 C126 -112 132 -60 128 -10 C126 58 70 84 0 84 C-70 84 -126 58 -128 -10Z" fill="${
    c.b
  }" ${st}/>
  <path d="M52 -104C66 -122 88 -140 112 -146C126 -112 132 -60 128 -10C126 4 122 15 117 25C84 14 58 -20 40 -60C36 -76 40 -92 52 -104Z" fill="${
    c.p
  }" ${st}/>
  <path d="M-103 -118q14 8 26 22q-16 6 -28 18Z M103 -118q-14 8 -26 22q16 6 28 18Z" fill="${PINK}"/>
  ${eyes(c)[eye]()}
  <path d="M-8 18h16l-8 9Z" fill="${c.e}" stroke="${c.e}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M0 27q-3 16 -20 13M0 27q3 16 20 13" fill="none" stroke="${c.e}" stroke-width="7" stroke-linecap="round"/>
  <ellipse cx="-82" cy="30" rx="17" ry="10" fill="${PINK}" opacity=".75"/><ellipse cx="82" cy="30" rx="17" ry="10" fill="${PINK}" opacity=".75"/>
</g>`
const cap = (x, y, w, c = KEYC, ch = '') =>
  `<g transform="translate(${x} ${y})"><rect width="${w}" height="66" rx="14" fill="${c}" ${st}/><path d="M12 50h${
    w - 24
  }" stroke="${INK}" stroke-width="5" stroke-linecap="round" opacity=".25"/>${
    ch ? text(w / 2, 43, ch, { size: 34, font: 'gab', w: 700, fill: c === KEYC ? INK : '#fff', anchor: 'middle' }) : ''
  }</g>`
export const keyboard = (c = '#6468F0') =>
  `<g><rect x="-330" y="0" width="660" height="196" rx="34" fill="${c}" ${st}/>${[...'QWERTYU']
    .map((ch, i) => cap(-304 + i * 87.5, 22, 74, ch === 'Q' ? '#FFC94D' : KEYC, ch === 'Q' ? '' : ch))
    .join('')}${text(-267, 65, 'Q', { size: 34, font: 'gab', w: 700, fill: INK, anchor: 'middle' })}${cap(-304, 108, 74)}${cap(
    -216,
    108,
    432,
  )}${cap(230, 108, 74)}</g>`
const paw = (x, y, cls = '', c = COATS[0]) =>
  `<g class="${cls}"><path transform="translate(${x} ${y})" d="M-36 -40C-42 10 -36 34 0 34C36 34 42 10 36 -40" fill="${
    c.b
  }" ${st}/><path transform="translate(${x} ${y})" d="M-11 32v-14M11 32v-14" stroke="${
    c.toe ?? c.e
  }" stroke-width="7" stroke-linecap="round"/></g>`
const heart = (x, y, k, c = '#F2603C') =>
  `<path transform="translate(${x} ${y}) scale(${k})" d="M0 34C-60 -4 -44 -52 -14 -46Q-3 -44 0 -32Q3 -44 14 -46C44 -52 60 -4 0 34Z" fill="${c}" stroke="${INK}" stroke-width="${
    9 / k
  }" stroke-linejoin="round"/>`
export const poses = {
  type: (c = COATS[0]) =>
    `<path class="tail" d="M196 150C290 150 300 60 262 20C246 2 222 18 236 40C250 66 232 98 178 96" fill="${
      c.p
    }" ${st}/><path d="M-190 230C-200 90 -150 10 -110 -20H110C150 10 200 90 190 230Z" fill="${
      c.b
    }" ${st}/><path d="M108 60q50 40 82 120" fill="none"/><g transform="translate(0 -40)"><g class="nod">${head(
      'open',
      c,
    )}</g></g><g transform="translate(0 150)">${keyboard()}</g>${paw(-96, 158, 'pawL', c)}${paw(78, 158, 'pawR', c)}`,
  sleep: (c = COATS[0]) =>
    `<g transform="translate(0 150)">${keyboard(
      '#3FA796',
    )}</g><path d="M-250 170C-262 40 -140 -30 10 -30C170 -30 262 50 250 150C246 186 220 196 180 196H-190C-226 196 -248 194 -250 170Z" fill="${
      c.b
    }" ${st}/><path d="M60 -26C190 -14 258 60 250 150C200 140 120 80 60 -26Z" fill="${
      c.p
    }" ${st}/><g transform="translate(-118 92) rotate(-6) scale(.92)">${head(
      'sleep',
      c,
    )}</g><path d="M246 168C240 214 100 226 -20 206C-52 200 -46 164 -14 168C90 180 190 176 206 140" fill="${c.p}" ${st}/>${text(
      -20,
      -70,
      'z',
      { size: 70, font: 'gab', w: 700, fill: INK },
    )}${text(40, -122, 'z', { size: 52, font: 'gab', w: 700, fill: INK })}${text(86, -164, 'z', {
      size: 38,
      font: 'gab',
      w: 700,
      fill: INK,
    })}`,
  moon: (c = COATS[0]) =>
    `<g transform="translate(0 150)">${keyboard(
      '#F2785C',
    )}</g><path d="M118 150C230 170 268 110 240 70C226 50 200 64 210 86C220 112 170 120 120 100" fill="${
      c.p
    }" ${st}/><path d="M-160 178C-176 60 -128 -10 -96 -40C-108 -80 -110 -130 -98 -166C-76 -160 -56 -144 -44 -126Q0 -136 44 -126C56 -144 76 -160 98 -166C110 -130 108 -80 96 -40C128 -10 176 60 160 178C150 194 -150 194 -160 178Z" fill="${
      c.b
    }" ${st}/><path d="M44 -126C56 -144 76 -160 98 -166C110 -130 108 -80 96 -40C60 -40 30 -80 44 -126Z" fill="${
      c.p
    }" ${st}/><path d="M-157 110C-100 104 -80 60 -120 0C-150 40 -160 80 -157 110Z" fill="${c.p}" ${st}/>`,
  hug: (c = COATS[0]) =>
    `<path class="tail" d="M176 170C280 180 300 90 262 50C246 32 222 48 236 70C250 96 232 118 168 110" fill="${
      c.p
    }" ${st}/><path d="M-176 236C-200 90 -150 10 -110 -20H110C150 10 200 90 176 236C160 262 -160 262 -176 236Z" fill="${
      c.b
    }" ${st}/><g transform="translate(0 -40)">${head('happy', c)}</g>${heart(
      0,
      158,
      2.35,
    )}<path d="M-172 92C-140 92 -92 118 -76 150C-66 176 -100 190 -118 172C-140 150 -160 150 -180 158M172 92C140 92 92 118 76 150C66 176 100 190 118 172C140 150 160 150 180 158" fill="${
      c.b
    }" ${st}/>`,
}
const SCENES = {
  type: { bg: '#A9D8F5', f: '#F9E4B7' },
  sleep: { bg: '#FFD25E', f: '#F7A74A' },
  moon: { bg: '#2F2F7A', f: '#5457B8' },
  hug: { bg: '#FFB9C4', f: '#F48A9B' },
}
/** 邮票：白边、齿孔、画面、面值。画面大小 w×h。 */
export function stamp(pose, w, h, { scale = 1, label = '', sub = 'QWERTY LEARNER', dy = 0, hole = 15, back, m = 34, big = 68, coat } = {}) {
  const S = SCENES[pose],
    id = `c${pose}${w}`
  const nx = Math.round(w / (hole * 2.7)),
    ny = Math.round(h / (hole * 2.7))
  let holes = ''
  for (let i = 0; i <= nx; i++)
    holes += `<circle cx="${p2((i * w) / nx)}" cy="0" r="${hole}"/><circle cx="${p2((i * w) / nx)}" cy="${h}" r="${hole}"/>`
  for (let i = 1; i < ny; i++)
    holes += `<circle cx="0" cy="${p2((i * h) / ny)}" r="${hole}"/><circle cx="${w}" cy="${p2((i * h) / ny)}" r="${hole}"/>`
  const iw = w - 2 * m,
    ih = h - 2 * m
  let s = `<rect width="${w}" height="${h}" fill="#fff"/><g fill="${back}">${holes}</g><clipPath id="${id}"><rect x="${m}" y="${m}" width="${iw}" height="${ih}"/></clipPath><g clip-path="url(#${id})"><rect x="${m}" y="${m}" width="${iw}" height="${ih}" fill="${S.bg}"/>`
  if (pose === 'moon')
    s +=
      `<circle cx="${w * 0.5}" cy="${h * 0.42}" r="${iw * 0.3}" fill="#FFE9A8"/>` +
      [
        [0.13, 0.36],
        [0.9, 0.4],
        [0.12, 0.57],
        [0.88, 0.6],
        [0.5, 0.075],
      ]
        .map(([a, b]) => `<circle cx="${w * a}" cy="${h * b}" r="5" fill="#fff"/>`)
        .join('')
  if (pose === 'type') s += `<circle cx="${w * 0.5}" cy="${h * 0.5}" r="${iw * 0.4}" fill="#D5EEFC"/>`
  if (pose === 'sleep') s += `<circle cx="${w * 0.5}" cy="${h * 0.52}" r="${iw * 0.4}" fill="#FFE08F"/>`
  if (pose === 'hug') s += `<circle cx="${w * 0.5}" cy="${h * 0.5}" r="${iw * 0.4}" fill="#FFD3DA"/>`
  s += `<rect x="${m}" y="${h * 0.76}" width="${iw}" height="${h}" fill="${S.f}"/><g transform="translate(${w / 2} ${
    h * 0.5 + dy
  }) scale(${scale})">${poses[pose](coat)}</g></g>`
  const c = pose === 'moon' ? '#fff' : INK
  if (label) s += text(m + 28, m + 28 + big * 0.76, label, { size: big, font: 'gab', w: 700, fill: c })
  if (sub) s += text(w - m - 26, h - m - 24, sub, { size: 25, font: 'gab', w: 600, fill: c, anchor: 'end' })
  return s
}
export function postmark(x, y, date, { r = 118, rot = -14, c = '#4448BE' } = {}) {
  const [Y, M, D] = date.split('.')
  return `<g transform="translate(${x} ${y}) rotate(${rot})"><g class="mark" fill="none" stroke="${c}" stroke-width="7" opacity=".88"><circle r="${r}"/><circle r="${
    r * 0.66
  }" stroke-width="4"/><path d="M${r + 8} -48q24 -18 48 0t48 0 48 0 48 0M${r + 14} -12q24 -18 48 0t48 0 48 0 48 0M${
    r + 14
  } 24q24 -18 48 0t48 0 48 0 48 0M${r + 8} 60q24 -18 48 0t48 0 48 0 48 0" stroke-width="6"/><path id="arc" d="M${-r * 0.76} 0a${r * 0.76} ${
    r * 0.76
  } 0 0 1 ${r * 1.52} 0" stroke="none"/><path id="arc2" d="M${-r * 0.9} 0a${r * 0.9} ${r * 0.9} 0 0 0 ${
    r * 1.8
  } 0" stroke="none"/><g stroke="none" fill="${c}"><text font-family="Qgab" font-weight="700" font-size="${
    r * 0.2
  }" letter-spacing="1.5" text-anchor="middle"><textPath href="#arc" startOffset="50%">QWERTY LEARNER</textPath></text><text font-family="Qkai" font-size="${
    r * 0.2
  }" letter-spacing="8" text-anchor="middle"><textPath href="#arc2" startOffset="50%">感谢支持</textPath></text>${text(0, -r * 0.12, Y, {
    size: r * 0.3,
    font: 'gab',
    w: 700,
    fill: c,
    anchor: 'middle',
  })}${text(0, r * 0.26, `${M}.${D}`, { size: r * 0.38, font: 'gab', w: 700, fill: c, anchor: 'middle' })}</g></g></g>`
}
const POSES = ['type', 'sleep', 'moon', 'hug'],
  BACK = { type: '#FFD25E', sleep: '#BFE8D8', moon: '#F2785C', hug: '#C7CCFB' }
const SBACK = ['#5B5FE0', '#1F6F6B', '#C2456B']
const shuffle = (list, rand) => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export function catCard(data, special) {
  const has = data.words > 0,
    seed = data.seed ?? 'cat',
    rand = rng('cat' + seed)
  const pose = data.pose ?? POSES[hash('pose' + seed) % 4],
    coat = COATS[data.coat ?? hash('coat' + seed) % 4]
  const back = special ? SBACK[hash('back' + seed) % 3] : BACK[pose],
    ink = special ? '#fff' : INK,
    x = special ? 94 : 134
  let s = `<rect width="${W}" height="${H}" fill="${back}"/>`
  const unit = (p) => (p === 'moon' ? '#fff' : INK)
  if (!special) {
    s += `<g transform="translate(130 96)">${stamp(pose, 820, 960, {
      scale: 1.06,
      label: has ? fmt(data.words) : '',
      back,
      dy: -6,
      big: 96,
      coat,
    })}</g>`
    if (has) s += text(130 + 64, 96 + 200, '词', { size: 40, font: 'kai', fill: unit(pose) })
    s += postmark(740, 236, data.date, pose === 'moon' ? { c: '#FFFFFF' } : {})
  } else {
    const ps = shuffle(POSES, rand),
      cs = shuffle(COATS, rand)
    ps.forEach((p, i) => {
      s += `<g transform="translate(${90 + (i % 2) * 450} ${84 + (i >> 1) * 510})">${stamp(p, 450, 510, {
        scale: 0.5,
        back,
        sub: '',
        m: 26,
        hole: 12,
        dy: 12,
        big: 50,
        label: has && i === 0 ? fmt(data.words) : '',
        coat: cs[i],
      })}</g>`
    })
    if (has) s += text(90 + 54, 84 + 148, '词', { size: 30, font: 'kai', fill: unit(ps[0]) })
    s += postmark(872, 1222, data.date, { r: 78, c: '#FFFFFF' })
  }
  s += text(x, special ? 1212 : 1178, has ? `练习 ${fmt(data.days)} 天，有猫陪着。` : '敲键盘的时候，有猫陪着。', {
    size: special && has && data.days > 999 ? 50 : 58,
    font: 'kai',
    fill: ink,
  })
  s += text(x, special ? 1272 : 1240, '谢谢你，也陪着 Qwerty 走了一段。', { size: 34, font: 'kai', fill: ink })
  s +=
    text(x, 1362, 'Qwerty Learner', { size: 26, font: 'gab', w: 600, fill: ink }) +
    text(special ? 986 : 946, 1362, 'qwerty.kaiyi.cool', { size: 26, font: 'gab', w: 500, fill: ink, anchor: 'end' })
  return svg(s)
}
