import { WordBookButton, useWordSource } from '@/components/WordBookButton'
import type { WordPronunciationIconRef } from '@/components/WordPronunciationIcon'
import { WordPronunciationIcon } from '@/components/WordPronunciationIcon'
import { ICON_BUTTON } from '@/components/ui/styles'
import { currentDictInfoAtom } from '@/store'
import type { Word } from '@/typings'
import { useToggleWordBook } from '@/utils/db/word-book'
import { useAtomValue } from 'jotai'
import { memo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

type WordCardProps = { word: Word; isActive: boolean; isSaved: boolean }

function WordCard({ word, isActive, isSaved }: WordCardProps) {
  const { t } = useTranslation()
  const wordPronunciationIconRef = useRef<WordPronunciationIconRef>(null)
  // Loading the sounds of all words would slow down the opening of the list. The pointer comes before the click.
  const [sound, setSound] = useState<'none' | 'loaded' | 'playing'>('none')
  const currentLanguage = useAtomValue(currentDictInfoAtom).language

  const toggle = useToggleWordBook(word, useWordSource(word))

  const loadSound = () => setSound((old) => (old === 'none' ? 'loaded' : old))
  const handlePlay = () => {
    if (sound === 'none') setSound('playing')
    else wordPronunciationIconRef.current?.play()
  }

  return (
    <div
      className={`flex cursor-pointer select-text items-center gap-3 rounded-lg px-2.5 py-3 focus:outline-none ${
        isActive ? 'bg-indigo-50 dark:bg-indigo-500/20' : 'hover:bg-gray-100 dark:hover:bg-gray-700'
      }`}
      key={word.name}
      onPointerEnter={loadSound}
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
        canLoad={sound !== 'none'}
        autoPlay={sound === 'playing'}
        className={ICON_BUTTON}
        iconClassName="h-[18px] w-[18px]"
        label={t('wordBook.playWord', { word: word.name })}
        ref={wordPronunciationIconRef}
      />
    </div>
  )
}

export default memo(WordCard)
