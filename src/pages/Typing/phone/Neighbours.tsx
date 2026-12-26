import { CurrentWordContext } from '../store'
import { FOCUS_RING } from '@/components/ui/styles'
import { activeDictationConfigAtom, isShowPrevAndNextWordAtom } from '@/store'
import { useAtomValue } from 'jotai'
import { memo, useContext } from 'react'
import { useTranslation } from 'react-i18next'
import IconPrev from '~icons/tabler/arrow-narrow-left'
import IconNext from '~icons/tabler/arrow-narrow-right'

type NeighboursProps = {
  onStep: (direction: 'prev' | 'next') => void
}

/** The word before and the one after, in the corners as on a computer. Without their names, the arrows stay. */
function Neighbours({ onStep }: NeighboursProps) {
  return (
    <div className="flex h-11 shrink-0 justify-between px-[calc(var(--gutter)-11px)]">
      <Neighbour direction="prev" onStep={onStep} />
      <Neighbour direction="next" onStep={onStep} />
    </div>
  )
}

export default memo(Neighbours)

function Neighbour({ direction, onStep }: NeighboursProps & { direction: 'prev' | 'next' }) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { words, index, isTransVisible } = useContext(CurrentWordContext)!
  const isNamed = useAtomValue(isShowPrevAndNextWordAtom)
  const { isOpen: isDictation } = useAtomValue(activeDictationConfigAtom)
  const isNext = direction === 'next'
  const word = words[index + (isNext ? 1 : -1)]
  if (!word) return <span />

  const Icon = isNext ? IconNext : IconPrev
  return (
    <button
      type="button"
      aria-label={t(isNext ? 'phone.nextWord' : 'phone.prevWord')}
      onClick={() => onStep(direction)}
      className={`flex h-11 min-w-[2.75rem] max-w-[48%] items-center gap-2 rounded-lg px-2 text-gray-500 active:bg-gray-100 dark:text-gray-400 dark:active:bg-gray-800 ${
        isNext ? 'flex-row-reverse text-right' : 'text-left'
      } ${FOCUS_RING}`}
    >
      <Icon className="h-5 w-5 shrink-0" />
      {isNamed && (
        <span className="min-w-0">
          <span className="block truncate font-mono text-[15px] leading-tight">
            {isNext && isDictation ? word.name.replace(/./g, '_') : word.name}
          </span>
          {/* Half of a phone has no room for a meaning, only for its first words. */}
          {isTransVisible && (
            <span className="hidden truncate text-[13px] leading-4 [@media(min-width:600px)]:block">{word.trans.join('；')}</span>
          )}
        </span>
      )}
    </button>
  )
}
