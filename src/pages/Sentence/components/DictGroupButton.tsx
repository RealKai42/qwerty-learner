import type { SentenceBook } from '../useSentences'
import DoneDot from '@/components/DoneDot'
import ListButton from '@/components/ListButton'
import Tooltip from '@/components/Tooltip'
import { Select } from '@/components/ui/select'
import { TOOL_BUTTON, TOOL_ICON } from '@/components/ui/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { getDictionaryNameParts } from '@/i18n/dictionary'
import type { Dictionary } from '@/typings'
import { getChapterName } from '@/utils'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router-dom'
import IconGallery from '~icons/tabler/books'
import IconChevronDown from '~icons/tabler/chevron-down'

const CHIP = `${TOOL_BUTTON} text-foreground`

type DictGroupButtonProps = {
  dictionary: Dictionary
  book: SentenceBook | undefined
  /** `undefined` until it is known, or after the last group. */
  group: number | undefined
  seen: ReadonlySet<string>
  onChange: (group: number) => void
}

/** The dictionary and the group of the sentences, as the words have a dictionary and a chapter. */
export default function DictGroupButton({ dictionary, book, group, seen, onChange }: DictGroupButtonProps) {
  const { t } = useTranslation()
  const nextPageState = useNextPageState()
  const { set, volume, note } = getDictionaryNameParts(dictionary)

  return (
    <div className="flex min-w-0 items-center">
      <Tooltip content={t('header.switchDictionary')} placement="bottom" className="min-w-0">
        <NavLink className={CHIP} to="/gallery" state={nextPageState}>
          {/* The same as in the sidebar. A narrower window needs the space for the name. */}
          <IconGallery
            className={`${TOOL_ICON} hidden shrink-0 text-muted-foreground xl:block xl:[&:lang(en)]:hidden 2xl:[&:lang(en)]:block`}
          />
          <span className="flex max-w-36 min-w-0 whitespace-pre lg:max-w-[16rem]">
            <span className="min-w-0 truncate">{set}</span>
            {volume && <span className="shrink-0">{volume}</span>}
            {note && <span className="hidden min-w-0 shrink-99 truncate md:block">{note}</span>}
          </span>
          <IconChevronDown className="hidden h-3.5 w-3.5 shrink-0 text-faint-foreground md:block" />
        </NavLink>
      </Tooltip>
      {book && group !== undefined && (
        <Select
          value={`${group}`}
          onChoose={(value) => onChange(Number(value))}
          className={dictionary.sections ? 'w-72' : 'w-56'}
          options={book.groups.map((words, index) => ({
            value: `${index}`,
            text: `${index + 1}`,
            content: (
              <>
                <span className="shrink-0">{t('sentence.group', { number: index + 1 })}</span>
                {words.every((word) => seen.has(word)) && <DoneDot />}
                <span className="ml-auto truncate pl-2 text-[13px] font-normal text-muted-foreground">
                  {getChapterName(dictionary, book.sentences.get(words[0])?.chapter ?? 0)}
                </span>
              </>
            ),
          }))}
        >
          <ListButton tooltip={t('sentence.switchGroup')}>{t('sentence.group', { number: group + 1 })}</ListButton>
        </Select>
      )}
    </div>
  )
}
