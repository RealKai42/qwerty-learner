type Bar = { name: string; value: number; text: string }

export default function Bars({ bars, max, color }: { bars: Bar[]; max: number; color: string }) {
  return (
    <ul className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
      {bars.map(({ name, value, text }) => (
        <li key={name} className="contents">
          <span className="min-w-[1.75rem] text-[15px] text-gray-900 dark:text-gray-100">{name}</span>
          <span className="h-2.5 rounded-r" style={{ width: `${(value / max) * 100}%`, background: color }} />
          <span className="text-right text-sm tabular-nums text-gray-500 dark:text-gray-400">{text}</span>
        </li>
      ))}
    </ul>
  )
}
