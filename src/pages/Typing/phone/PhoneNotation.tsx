import { NotationText } from '../components/WordPanel/components/Word/Notation'
import type { LanguageType } from '@/typings'
import { getTextLang } from '@/utils/writtenWord'
import { memo } from 'react'

const MAX_SIZE = 32
/** Smaller than this, it takes a second line instead. */
const MIN_SINGLE_LINE_SIZE = 20
/** The size of the readings over the characters. */
const READING_SIZE = 13
const SIDE = 20

/** The width of the text for a font size of 1. A long reading can be wider than the characters below it. */
function getTextWidth(text: string, fontSize: number) {
  // Letters of other alphabets are about half as wide.
  const measure = (part: string) =>
    Array.from(part).reduce((sum, letter) => sum + (/[\u3000-\u9fff\uff00-\uffef]/.test(letter) ? 1 : 0.62), 0)
  return (text.match(/[^)]+\)?/g) ?? [])
    .map((part) => {
      const [, plain, reading = ''] = part.match(/^([^(]*)(?:\((.*)\))?/) ?? []
      const start = plain.search(/[\u3400-\u9fff々〆ヶ]/)
      const withReading = start < 0 ? plain : plain.slice(start)
      return (
        measure(plain.slice(0, plain.length - withReading.length)) +
        Math.max(measure(withReading), (measure(reading) * READING_SIZE) / fontSize)
      )
    })
    .reduce((sum, width) => sum + width, 0)
}

/** The size with which the text fits in one line, and how wide it is then. Beside the letters to type, it never takes a second line. */
export function fitNotation(written: string, width: number, scale: number, isBeside: boolean) {
  const textWidth = getTextWidth(written, MAX_SIZE)
  const single = (width - SIDE * 2) / textWidth
  const fontSize = Math.min(MAX_SIZE * scale, isBeside ? single : Math.max(MIN_SINGLE_LINE_SIZE * scale, single))
  return { fontSize, width: getTextWidth(written, fontSize) * fontSize }
}

type PhoneNotationProps = {
  written: string
  language: LanguageType
  fontSize: number
  /** The least height over the letters to type. Beside them, it is 0: the readings reach over the line, which stays where it is. */
  height: number
  /** The kana tell how to type the word, which gives it away in dictation. It keeps its place. */
  isHidden: boolean
}

/** How a word is written, over the letters to type, as on a computer: 男の子 over "otokonoko". */
function PhoneNotation({ written, language, fontSize, height, isHidden }: PhoneNotationProps) {
  return (
    <div
      lang={getTextLang(language)}
      translate="no"
      data-testid="phone-notation"
      data-keep-clear
      className={`shrink-0 leading-tight text-foreground ${height > 0 ? 'flex items-end justify-center px-5' : '-mt-5 whitespace-nowrap'} ${
        isHidden ? 'invisible' : ''
      }`}
      // The same height for every word, so that nothing below it moves.
      style={{ fontSize, minHeight: height }}
    >
      <NotationText notation={written} className="font-mono [&_rt]:text-[13px] tight:[&_rt]:text-[11px]" />
    </div>
  )
}

export default memo(PhoneNotation)
