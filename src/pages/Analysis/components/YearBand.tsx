import { YEAR_2026 } from '../share/posters'
import type { Stats } from '../stats/collect'
import { getDayLevel } from '../stats/levels'
import { Link } from 'react-router-dom'

const COLORS = ['#b72a16', '#ff9166', '#ffbc8c', '#ffdcae', '#fff6e0']

export default function YearBand({ stats, today }: { stats: Stats; today: number }) {
  let day = Date.UTC(2026, 0, 1) / 86_400_000
  const cells = Array.from({ length: YEAR_2026[0].length }, (_, x) =>
    YEAR_2026.flatMap((row, y) => (row[x] === '#' ? [{ x, y, day: day++ }] : [])),
  ).flat()
  const getColor = (day: number) => COLORS[day > today ? 0 : getDayLevel(stats.days.get(day)?.letters ?? 0)]
  return (
    <div className="pb-7 pt-6">
      <Link to="/2026" className="flex items-center gap-7 rounded-xl bg-[#d9351e] py-5 pl-7 pr-6 text-[#fff6e6] hover:bg-[#cf301a]">
        <svg viewBox="0 0 38 15" className="h-[58px] shrink-0">
          {cells.map(({ x, y, day }) => (
            <rect key={day} x={x} y={y} width=".84" height=".84" rx=".2" fill={getColor(day)} />
          ))}
        </svg>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-semibold">你的 2026 年度回顾</span>
          <span className="mt-0.5 block text-sm text-[#ffd9c4]">按这个浏览器里的练习记录，1 月 15 日前都能看</span>
        </span>
        <span className="flex h-9 shrink-0 items-center rounded-md bg-[#fff6e6] px-4 text-sm font-medium text-[#8f1d0c]">看回顾</span>
      </Link>
    </div>
  )
}
