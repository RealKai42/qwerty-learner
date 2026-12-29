import { CurrentWordContext } from '../../store'
import { chapterReviewAtom } from '@/store'
import { useAtomValue } from 'jotai'
import { useContext } from 'react'

export default function Progress({ className }: { className?: string }) {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { index, words } = useContext(CurrentWordContext)!
  const chapterLength = useAtomValue(chapterReviewAtom)?.chapterWords.length
  const progress = Math.floor((index / words.length) * 100)

  return (
    <div data-below-word className={`flex h-1 w-1/3 max-w-lg gap-1 transition-opacity ${className}`}>
      {/* The words from earlier are a part of their own after the chapter, which is done. */}
      {chapterLength !== undefined && <div className="rounded-full bg-primary" style={{ flexGrow: chapterLength }} />}
      <div className="overflow-hidden rounded-full bg-border" style={{ flexGrow: words.length }}>
        <div
          style={{ width: `${progress}%` }}
          className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
        ></div>
      </div>
    </div>
  )
}
