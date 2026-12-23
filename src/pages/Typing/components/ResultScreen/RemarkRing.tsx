import styles from './index.module.css'

type RemarkRingProps = {
  value: string
  name: string
  /** From 0 to 100. Without it the ring is only a frame. */
  percentage?: number
}

export default function RemarkRing({ value, name, percentage = 0 }: RemarkRingProps) {
  return (
    <div className="relative flex aspect-square h-[min(6.75rem,calc((var(--panel-height)-1.5rem)/3))] shrink-0 flex-col-reverse items-center justify-center">
      <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 108 108" fill="none" strokeWidth="7" aria-hidden>
        <circle className="stroke-indigo-200 dark:stroke-gray-600" cx="54" cy="54" r="50" />
        {percentage > 0 && (
          <circle
            className={`stroke-indigo-500 dark:stroke-indigo-400 ${styles.ring}`}
            cx="54"
            cy="54"
            r="50"
            pathLength="100"
            strokeDasharray={`${Math.min(percentage, 100)} 100`}
          />
        )}
      </svg>
      <dt className="text-[13px] text-gray-500 dark:text-gray-400">{name}</dt>
      <dd className="text-xl font-medium tabular-nums text-gray-800 dark:text-gray-100">{value}</dd>
    </div>
  )
}
