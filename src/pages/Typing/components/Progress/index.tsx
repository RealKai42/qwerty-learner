import { TypingContext } from '../../store'
import { useContext } from 'react'

export default function Progress({ className }: { className?: string }) {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state } = useContext(TypingContext)!
  const progress = Math.floor((state.chapterData.index / state.chapterData.words.length) * 100)

  return (
    <div className={`h-1 w-1/3 max-w-lg overflow-hidden rounded-full bg-gray-200 transition-opacity dark:bg-gray-700 ${className}`}>
      <div
        style={{ width: `${progress}%` }}
        className="h-full rounded-full bg-indigo-600 transition-all duration-300 dark:bg-indigo-400"
      ></div>
    </div>
  )
}
