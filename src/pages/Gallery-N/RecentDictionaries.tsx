import { getStartOfNextVolume } from './hooks/useDictPlace'
import type { DictPractice } from './hooks/useDictPractices'
import useOpenChapter from './hooks/useOpenChapter'
import { getNeighbor } from './shelves'
import { RowButton } from '@/components/phone/KeyRow'
import { Button } from '@/components/ui/button'
import { CARD_ON, FOCUS_RING } from '@/components/ui/styles'
import { useIsPhone } from '@/hooks/useIsPhone'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { getChapterName } from '@/utils'
import { useTranslation } from 'react-i18next'

type RecentDictionariesProps = {
  /** The latest first. */
  practices: Map<string, DictPractice>
  currentDictId: string
  onOpen: (dictId: string) => void
}

/** The way back into the dictionaries that the user has practiced. */
export default function RecentDictionaries({ practices, currentDictId, onOpen }: RecentDictionariesProps) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const openChapter = useOpenChapter()
  if (practices.size === 0) return null

  return (
    <section
      aria-label={t('gallery.recent.label')}
      className="mb-7 grid grid-cols-2 gap-3 lg:grid-cols-3 phone:mb-5 phone:grid-cols-1 phone:gap-2"
    >
      {Array.from(practices)
        .slice(0, 3)
        .map(([id, { place, isAtEnd, isFinished }], position) => {
          const dictionary = idDictionaryMap[id]
          const name = getDictionaryName(dictionary)
          const next = isAtEnd ? getNeighbor(id, 1) : undefined
          const isCurrent = id === currentDictId
          const startsAgain = isAtEnd && isFinished
          const stop = place.progress ? t('gallery.inProgress', { word: place.progress.index + 1 }) : ''
          const status = startsAgain
            ? t('gallery.finished')
            : [getChapterName(dictionary, place.chapter), stop].filter(Boolean).join(t('common.comma'))

          const onContinue = () => {
            if (next) openChapter(next.dictionary.id, getStartOfNextVolume(practices.get(next.dictionary.id)))
            else openChapter(id, startsAgain ? { chapter: 0, progress: null } : place)
          }
          const action = next
            ? t(`gallery.next.${next.kind}`, { name: next.name })
            : startsAgain
              ? t('gallery.startAgain')
              : t('gallery.recent.continue')
          const label = next || startsAgain ? `${name} ${action}` : t('gallery.recent.continueName', { name })

          return (
            <div
              key={id}
              className={`items-center rounded-lg border ${position === 2 ? 'hidden lg:flex' : 'flex'} ${
                isCurrent
                  ? CARD_ON
                  : 'border-border transition-colors hover:border-input hover:bg-accent has-[[data-open]:active]:bg-accent-press'
              }`}
            >
              <button
                type="button"
                data-open
                onClick={() => onOpen(id)}
                className={`min-w-0 flex-1 rounded-lg py-3 pl-4 text-left ${FOCUS_RING}`}
              >
                <span
                  className="block truncate text-[15px] leading-5 font-medium text-foreground phone:line-clamp-2 phone:text-[17px] phone:leading-snug phone:whitespace-normal"
                  title={name}
                >
                  {name}
                </span>
                <span className="mt-0.5 block truncate text-[13px] leading-5 text-muted-foreground tabular-nums">{status}</span>
              </button>
              {isPhone ? (
                <RowButton isMain={isCurrent} label={label} className="mr-4 ml-3 flex shrink-0" onClick={onContinue}>
                  {action}
                </RowButton>
              ) : (
                <Button
                  type="button"
                  variant={isCurrent ? 'default' : 'outline'}
                  aria-label={label}
                  className="mr-4 ml-3"
                  onClick={onContinue}
                >
                  {action}
                </Button>
              )}
            </div>
          )
        })}
    </section>
  )
}
