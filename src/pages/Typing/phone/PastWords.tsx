import { TypingContext } from '../store'
import type { UserInputLog } from '../store/type'
import { TYPED, UNTYPED } from '@/components/phone/styles'
import type { WordWithIndex } from '@/typings'
import { memo, useContext } from 'react'

const MAX_WORDS = 14

/** The part of speech ahead of the meaning takes the room of the meaning here. */
const toShort = (trans: string[]) => (trans[0] ?? '').replace(/^[a-z]+\.\s*/, '')

/** The words that are done, in the empty room above. They say how far the user is, without a look at a number. */
export default function PastWords() {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { words, userInputLogs, index } = useContext(TypingContext)!.state.chapterData
  return <List words={words} logs={userInputLogs} index={index} />
}

const List = memo(({ words, logs, index }: { words: WordWithIndex[]; logs: UserInputLog[]; index: number }) => (
  <ol
    aria-hidden="true"
    data-testid="past-words"
    className="flex min-h-0 flex-1 basis-0 flex-col justify-end overflow-hidden px-6 [mask-image:linear-gradient(transparent,#000_90px)]"
  >
    {logs
      .slice(0, index)
      .filter(({ isFinished }) => isFinished)
      .slice(-MAX_WORDS)
      .map(({ index: place, wrongCount, isPeeked }) => (
        <li key={place} className="h-7 shrink-0 truncate text-sm leading-7 text-gray-500 dark:text-gray-400">
          <span className={`mr-2 font-mono text-[15px] ${wrongCount > 0 || isPeeked ? UNTYPED : TYPED}`}>{words[place]?.name}</span>
          {words[place] && toShort(words[place].trans)}
        </li>
      ))}
  </ol>
))
List.displayName = 'List'
