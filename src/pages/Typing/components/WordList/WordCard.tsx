import { WordBookButton, useWordBookToggle } from '@/components/WordBookButton'
import type { WordPronunciationIconRef } from '@/components/WordPronunciationIcon'
import { WordPronunciationIcon } from '@/components/WordPronunciationIcon'
import { ICON_BUTTON } from '@/components/ui/styles'
import { currentDictInfoAtom } from '@/store'
import type { Word } from '@/typings'
import { useAtomValue } from 'jotai'
import { useCallback, useRef } from 'react'
import { useTranslation } from 'react-i18next'

export default function WordCard({ word, isActive }: { word: Word; isActive: boolean }) {
  const { t } = useTranslation()
  const wordPronunciationIconRef = useRef<WordPronunciationIconRef>(null)
  const currentLanguage = useAtomValue(currentDictInfoAtom).language

  const { isSaved, toggle } = useWordBookToggle(word)

  const handlePlay = useCallback(() => {
    wordPronunciationIconRef.current?.play()
  }, [])

  return (
    <div
      className={`flex cursor-pointer select-text items-center gap-3 rounded-lg px-2.5 py-3 focus:outline-none ${
        isActive ? 'bg-indigo-50 dark:bg-indigo-500/20' : 'hover:bg-gray-100 dark:hover:bg-gray-700'
      }`}
      key={word.name}
      onClick={handlePlay}
    >
      <div className="flex-1">
        <p className="select-all font-mono text-xl font-normal leading-6 dark:text-gray-50">
          {['romaji', 'hapin'].includes(currentLanguage) ? word.notation : word.name}
        </p>
        <div className="mt-1 max-w-sm font-sans text-sm text-gray-500 dark:text-gray-400">{word.trans.join('；')}</div>
      </div>
      <WordBookButton isSaved={isSaved} onToggle={toggle} />
      <WordPronunciationIcon
        word={word}
        lang={currentLanguage}
        className={ICON_BUTTON}
        iconClassName="h-[18px] w-[18px]"
        label={t('wordBook.playWord', { word: word.name })}
        ref={wordPronunciationIconRef}
      />
    </div>
  )
}
