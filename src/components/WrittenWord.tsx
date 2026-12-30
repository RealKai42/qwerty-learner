import { NotationText } from '@/pages/Typing/components/WordPanel/components/Word/Notation'
import { isKunreiShikiEnabledAtom } from '@/store'
import type { LanguageType } from '@/typings'
import { hepburnToKunreiShiki } from '@/utils/kana'
import { getShownWord, getTextLang, getWrittenWord } from '@/utils/writtenWord'
import { useAtomValue } from 'jotai'

type WrittenWordProps = {
  name: string
  notation?: string
  language: LanguageType
  /** The letters to type stand below the word, and not beside it. */
  isStacked?: boolean
  /** For the letters to type, next to a word that is written in other ones. */
  typedClassName?: string
}

/** A word in a list: as it is written, and then what is typed for it, when that is not the same. */
export default function WrittenWord({ name, notation, language, isStacked, typedClassName = 'text-[13px] leading-5' }: WrittenWordProps) {
  const isKunreiShiki = useAtomValue(isKunreiShikiEnabledAtom)
  const written = getWrittenWord({ name, notation }, language)
  if (written === name) return <span lang={getTextLang(language)}>{getShownWord({ name, notation }, language)}</span>
  return (
    <>
      <span lang={getTextLang(language)}>
        <NotationText notation={written} className="[&_rt]:text-[11px]" />
      </span>
      <span className={`font-mono text-muted-foreground ${isStacked ? 'block' : 'ml-2'} ${typedClassName}`}>
        {language === 'romaji' && isKunreiShiki ? hepburnToKunreiShiki(name) : name}
      </span>
    </>
  )
}
