const LEAF = 'M0 0C3.5-5.5 11-5.5 15.5 0C11 4 4 3.5 0 0Z'
const PAIRS_OF_LEAVES = 7
const RADIUS = 40
const CENTER = { x: 46, y: 42 }

/** Pairs of leaves on the left side of a circle, smaller towards the top. */
const leaves = Array.from({ length: PAIRS_OF_LEAVES }, (_, index) => {
  const degrees = 116 + index * 17.5
  const angle = (degrees * Math.PI) / 180
  const x = (CENTER.x + RADIUS * Math.cos(angle)).toFixed(1)
  const y = (CENTER.y + RADIUS * Math.sin(angle)).toFixed(1)
  const size = 1 - index * 0.055
  return [
    { turn: -32, scale: size },
    { turn: 30, scale: size * 0.86 },
  ].map(({ turn, scale }) => `translate(${x} ${y}) rotate(${(degrees + 90 + turn).toFixed(1)}) scale(${scale.toFixed(2)})`)
}).flat()

function Laurel({ isMirrored = false }: { isMirrored?: boolean }) {
  return (
    <svg
      className={`h-[74px] w-8 shrink-0 fill-indigo-500 dark:fill-indigo-400 lg:h-[84px] lg:w-9 ${isMirrored ? '-scale-x-100' : ''}`}
      viewBox="-6 -8 42 98"
      aria-hidden
    >
      {leaves.map((transform) => (
        <path key={transform} transform={transform} d={LEAF} />
      ))}
    </svg>
  )
}

const AWARDS = [
  { title: 'Star 数第一', source: 'GitHub 打字练习项目' },
  { title: '全球趋势榜第一', source: 'GitHub' },
  { title: '最有价值开源项目', source: 'Gitee' },
]

export default function Awards() {
  return (
    <ul className="mx-auto grid max-w-[960px] gap-6 pt-14 md:grid-cols-3 md:gap-2 md:pt-[76px] lg:gap-5">
      {AWARDS.map(({ title, source }) => (
        <li key={title} className="flex items-center justify-center gap-3 whitespace-nowrap text-center md:gap-1 lg:gap-3">
          <Laurel />
          <p className="min-w-[170px] md:min-w-0">
            <b className="block text-[19px] font-bold leading-snug text-gray-900 dark:text-gray-100 md:text-[17px] lg:text-[19px]">
              {title}
            </b>
            <span className="text-[15px] text-gray-500 dark:text-gray-400">{source}</span>
          </p>
          <Laurel isMirrored />
        </li>
      ))}
    </ul>
  )
}
