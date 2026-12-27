import type { SentenceBook } from '../useSentences'
import Sheet from '@/components/phone/Sheet'
import SheetChoice from '@/components/phone/SheetChoice'
import { PHONE_BUTTON } from '@/components/phone/styles'
import { getDictionaryName } from '@/i18n/dictionary'
import type { Dictionary } from '@/typings'
import { getChapterName } from '@/utils'
import { useTranslation } from 'react-i18next'

type GroupSheetProps = {
  isOpen: boolean
  onClose: () => void
  dictionary: Dictionary
  book: SentenceBook | undefined
  group: number | undefined
  seen: ReadonlySet<string>
  onChange: (group: number) => void
  onOpenGallery: () => void
}

/** Another group with one tap, and another dictionary with one more. */
export default function GroupSheet({ isOpen, onClose, dictionary, book, group, seen, onChange, onOpenGallery }: GroupSheetProps) {
  const { t } = useTranslation()
  // The chapters of a textbook have names, which tell more than the number of the group.
  const hasNames = !!dictionary.sections
  return (
    <Sheet isOpen={isOpen} onClose={onClose} title={getDictionaryName(dictionary)}>
      <div className="flex flex-col gap-3">
        <button
          type="button"
          className={PHONE_BUTTON}
          onClick={() => {
            onOpenGallery()
            onClose()
          }}
        >
          {t('phone.otherDictionary')}
        </button>
        {book && (
          <div className={`grid gap-2 ${hasNames ? 'grid-cols-1' : 'grid-cols-3'}`}>
            {book.groups.map((words, index) => (
              <SheetChoice
                key={words[0]}
                isCurrent={index === group}
                isDone={words.every((word) => seen.has(word))}
                isWide={hasNames}
                onClick={() => {
                  onClose()
                  onChange(index)
                }}
              >
                {t('sentence.group', { number: index + 1 })}
                {hasNames && (
                  <span className="ml-3 text-[13px] font-normal text-gray-500 dark:text-gray-400">
                    {getChapterName(dictionary, book.sentences.get(words[0])?.chapter ?? 0)}
                  </span>
                )}
              </SheetChoice>
            ))}
          </div>
        )}
      </div>
    </Sheet>
  )
}
