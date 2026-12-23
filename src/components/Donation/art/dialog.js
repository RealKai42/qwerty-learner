import { svg } from './common.js'
import { townScene, townSky } from './town.js'

/** 邀请里的插画。选 50 或 66 元时传 night，换成有灯塔的夜晚。 */
export const townArt = (d, night) =>
  svg(
    townSky(d, night, { w: 800, h: 1120, discX: 590, discY: 250, r: 104, stars: 40, clear: [0, 0] }) +
      townScene(d, night, { u: 84, ox: 250, oy: 330 }),
    { vb: '0 0 800 1120', extra: 'preserveAspectRatio="xMidYMid slice"' },
  )
/** 感谢页的背景，窗户逐扇亮起来。special 时有灯塔。 */
export const townNight = (d, special) =>
  svg(
    townSky(d, true, { w: 800, h: 548, discX: 372, discY: 92, r: 0, stars: 46, clear: [380, 240] }) +
      townScene(d, true, { u: 46, ox: 176, oy: 272, beacon: special }),
    { vb: '0 0 800 548' },
  )
