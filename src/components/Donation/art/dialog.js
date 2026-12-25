import { svg } from './common.js'
import { townScene, townSky } from './town.js'

/**
 * 邀请里的插画。night 时是夜晚，beacon 时有灯塔。
 * drop 把小镇往下移，给上面的小票留出位置。spot 见 townScene，clear 是写字的地方，不放星星。
 * @param {any} d
 * @param {{ night?: boolean; beacon?: boolean; drop?: number; spot?: { label: string; rise?: number }; clear?: [number, number]; moon?: boolean }} options
 */
export const townArt = (d, { night = false, beacon = false, drop = 0, spot, clear = [0, 0], moon = true } = {}) =>
  svg(
    townSky(d, night, { w: 800, h: 1120, discX: 590, discY: 250 + drop, r: moon ? 104 : 0, stars: 40, clear }) +
      townScene(d, night, { u: 84, ox: 250, oy: 330 + drop, beacon, spot }),
    { vb: '0 0 800 1120', extra: 'preserveAspectRatio="xMidYMid slice"' },
  )
/** 介绍页里的插画，横竖都能裁。 */
export const townPage = (d, night) =>
  svg(
    townSky(d, night, { w: 470, h: 440, discX: 320, discY: 132, r: 40, stars: 40, clear: [0, 0] }) +
      townScene(d, night, { u: 46, ox: 110, oy: 190, beacon: false }),
    {
      vb: '0 0 470 440',
      extra: 'preserveAspectRatio="xMidYMid slice"',
    },
  )
/** 感谢页的背景，窗户逐扇亮起来。special 时有灯塔。 */
export const townNight = (d, special, spot) =>
  svg(
    townSky(d, true, { w: 800, h: 548, discX: 372, discY: 92, r: 0, stars: 46, clear: [380, 240] }) +
      townScene(d, true, { u: 46, ox: 176, oy: 272, beacon: special, spot }),
    { vb: '0 0 800 548' },
  )
