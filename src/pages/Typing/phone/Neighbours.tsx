import { CurrentWordContext } from '../store'
import { FOCUS_RING } from '@/components/ui/styles'
import { activeDictationConfigAtom, currentDictInfoAtom, isLetterCountHiddenAtom, isShowPrevAndNextWordAtom } from '@/store'
import type { Word } from '@/typings'
import { getMeaning } from '@/utils/examAnswers'
import { drawHidden, getPlainWord, getTextLang } from '@/utils/writtenWord'
import { useAtomValue } from 'jotai'
import { memo, useContext } from 'react'
import { useTranslation } from 'react-i18next'
import IconPrev from '~icons/tabler/arrow-narrow-left'
import IconNext from '~icons/tabler/arrow-narrow-right'

type NeighboursProps = {
  onStep: (direction: 'prev' | 'next') => void
  /** The word that was typed last, when some of its accents were left out. */
  notedWord?: Word
  noted?: readonly number[]
}

/** The word before and the one after, in the corners as on a computer. Without their names, the arrows stay. */
function Neighbours({ onStep, notedWord, noted }: NeighboursProps) {
  return (
    <div className="flex h-11 shrink-0 justify-between px-[calc(var(--gutter)-11px)]">
      <Neighbour direction="prev" onStep={onStep} notedWord={notedWord} noted={noted} />
      <Neighbour direction="next" onStep={onStep} />
    </div>
  )
}

export default memo(Neighbours)

function Neighbour({ direction, onStep, notedWord, noted }: NeighboursProps & { direction: 'prev' | 'next' }) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { words, index, isTransVisible } = useContext(CurrentWordContext)!
  const isNamed = useAtomValue(isShowPrevAndNextWordAtom)
  const { isOpen: isDictation, isListening } = useAtomValue(activeDictationConfigAtom)
  const isNext = direction === 'next'
  const isLineOnly = useAtomValue(isLetterCountHiddenAtom) && isNext
  const word = words[index + (isNext ? 1 : -1)]
  const { language } = useAtomValue(currentDictInfoAtom)
  if (!word) return <span />

  const written = getPlainWord(word, language)
  const Icon = isNext ? IconNext : IconPrev
  return (
    <button
      type="button"
      aria-label={t(isNext ? 'phone.nextWord' : 'phone.prevWord')}
      onClick={() => onStep(direction)}
      className={`flex h-11 max-w-[48%] min-w-11 items-center gap-2 rounded-lg px-2 text-muted-foreground active:bg-accent ${
        isNext ? 'flex-row-reverse text-right' : 'text-left'
      } ${FOCUS_RING}`}
    >
      <Icon className="h-5 w-5 shrink-0" />
      {isNamed && (
        <span className="min-w-0">
          <span lang={getTextLang(language)} className="-mt-1 block truncate pt-1 font-mono text-[15px] leading-tight">
            {isLineOnly ? (
              <span className="inline-block w-[4em] border-b border-current" />
            ) : isNext && isDictation ? (
              drawHidden(written)
            ) : noted && word === notedWord ? (
              (written.match(/.\u0301?/gu) ?? []).map((letter, at) => (
                <span key={at} className={noted.includes(at) ? 'text-warning underline decoration-2 underline-offset-4' : undefined}>
                  {letter}
                </span>
              ))
            ) : (
              written
            )}
          </span>
          {/* Half of a phone has no room for a meaning, only for its first words. */}
          {(!isNext || (isTransVisible && !isListening)) && (
            <span className="hidden truncate text-[13px] leading-4 wide:block">{getMeaning(word, language, isNext && isDictation)}</span>
          )}
        </span>
      )}
    </button>
  )
}
