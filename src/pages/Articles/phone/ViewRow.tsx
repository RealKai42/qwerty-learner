import ViewSwitch from '../study/components/ViewSwitch'
import type { TextView } from '@/utils/db/study'

/** To read or to type, at the same place for both. */
export default function ViewRow({ value, onChange, hint }: { value: TextView; onChange: (view: TextView) => void; hint?: string }) {
  return (
    <div className="flex h-11 shrink-0 items-center justify-between gap-3 px-column low:h-10">
      <p className="line-clamp-2 min-w-0 text-[13px] leading-[1.35] text-balance text-muted-foreground">{hint}</p>
      <ViewSwitch value={value} onChange={onChange} />
    </div>
  )
}
