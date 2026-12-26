import { List } from '../components/WordList'
import { useLoadPastRecords } from '../components/WordList/useOftenWrong'
import { CurrentWordContext } from '../store'
import Sheet from '@/components/phone/Sheet'
import { useContext, useRef } from 'react'
import { useTranslation } from 'react-i18next'

/** The words of the chapter, as in the drawer on a computer. */
export default function WordListSheet({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  return (
    <Sheet isOpen={isOpen} onClose={onClose} title={t('sidebar.wordList')}>
      <Words />
    </Sheet>
  )
}

function Words() {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { words, practiceId } = useContext(CurrentWordContext)!
  const focusRef = useRef<HTMLElement>(null)
  useLoadPastRecords(words, practiceId)

  return (
    <div className="-mx-gutter flex h-[70dvh] flex-col pt-2 [&_li>div:last-child_button]:!h-11 [&_li>div:last-child_button]:!w-11">
      <List skippedCount={0} emptyText={t('wordList.loading')} focusRef={focusRef} isNarrow />
    </div>
  )
}
