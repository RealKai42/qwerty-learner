import useOpenChapter from './hooks/useOpenChapter'
import { RowButton } from '@/components/phone/KeyRow'
import { Button } from '@/components/ui/button'
import { CARD_ON, FOCUS_RING } from '@/components/ui/styles'
import { useIsPhone } from '@/hooks/useIsPhone'
import { getDictionaryName, getShelfText } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import type { StartingPoint } from '@/resources/dictionaryShelves'
import { useTranslation } from 'react-i18next'

type StartHereProps = { points: StartingPoint[]; onOpen: (dictId: string) => void }

/** The one dictionary to begin with, so that a beginner does not have to compare them all. */
export default function StartHere({ points, onOpen }: StartHereProps) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const openChapter = useOpenChapter()
  return (
    <section aria-label={t('gallery.startHere.label')} className="mb-7 phone:mb-5">
      <h2 className="mb-3 text-[17px] leading-6 font-semibold text-foreground">{t('gallery.startHere.label')}</h2>
      <div className="grid grid-cols-2 gap-3 phone:grid-cols-1 phone:gap-2">
        {points.map(({ id, note }) => {
          const dictionary = idDictionaryMap[id]
          const name = getDictionaryName(dictionary)
          const label = t('gallery.startHere.startName', { name })
          const start = () => openChapter(id, { chapter: 0, progress: null })
          return (
            <div key={id} className={`flex items-center rounded-lg border ${CARD_ON}`}>
              <button type="button" onClick={() => onOpen(id)} className={`min-w-0 flex-1 rounded-lg py-3 pl-4 text-left ${FOCUS_RING}`}>
                <span className="block truncate text-[15px] leading-5 font-medium text-foreground phone:text-[17px] phone:leading-snug">
                  {name}
                </span>
                <span className="mt-0.5 block text-[13px] leading-5 text-muted-foreground">{getShelfText(note)}</span>
              </button>
              {isPhone ? (
                <RowButton isMain label={label} className="mr-4 ml-3 flex shrink-0" onClick={start}>
                  {t('gallery.startHere.start')}
                </RowButton>
              ) : (
                <Button type="button" aria-label={label} className="mr-4 ml-3" onClick={start}>
                  {t('gallery.startHere.start')}
                </Button>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
