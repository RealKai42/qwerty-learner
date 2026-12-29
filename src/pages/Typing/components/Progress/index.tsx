import { CurrentWordContext } from '../../store'
import { useContext } from 'react'

export default function Progress({ className }: { className?: string }) {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { index, words } = useContext(CurrentWordContext)!
  const progress = Math.floor((index / words.length) * 100)

  return (
    <div data-below-word className={`h-1 w-1/3 max-w-lg overflow-hidden rounded-full bg-border transition-opacity ${className}`}>
      <div
        style={{ width: `${progress}%` }}
        className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
      ></div>
    </div>
  )
}
