import { isKanji } from '@/utils/kana'
import { Fragment, useMemo } from 'react'

type NotationProps = {
  notation: string
}

type NotationInfo = {
  word: string
  phonetic?: string
}

/** In a low window with a keyboard under the word, it is smaller, so that the numbers and the footer keep their place. */
export default function Notation({ notation }: NotationProps) {
  return (
    <div className="mx-auto flex h-20 items-end [@media(max-height:740px)]:group-data-keyboard/keyboard:h-11">
      <NotationText
        notation={notation}
        className="mb-1 p-0 font-mono text-5xl text-foreground [@media(max-height:740px)]:group-data-keyboard/keyboard:text-3xl"
      />
    </div>
  )
}

/** Puts the readings in parentheses over the characters before them. */
export function NotationText({ notation, className }: NotationProps & { className: string }) {
  const infos: NotationInfo[] = useMemo(() => getNotationInfo(notation), [notation])
  return (
    <ruby className={className}>
      {infos.map(({ word, phonetic }, index) => {
        const hasPhonetic = !!phonetic?.trim()
        return (
          <Fragment key={index}>
            {word}
            {/* An empty reading keeps the next one from reaching over this part. It has no parentheses. */}
            {hasPhonetic && <rp>{'('}</rp>}
            <rt>{phonetic}</rt>
            {hasPhonetic && <rp>{')'}</rp>}
          </Fragment>
        )
      })}
    </ruby>
  )
}

const getNotationInfo = (notation: string): NotationInfo[] => {
  const re = /(.+?)\((.+?)\)/g
  let match
  let start = 0
  const ret = []
  while ((match = re.exec(notation))) {
    const [fullMatch, , phonetic] = match
    let word = match[1]
    if (match.index > start) {
      ret.push({ word: notation.substring(start, match.index), phonetic: '' })
    }
    let kanjiStart = 0
    for (let i = 0; i < word.length; i++) {
      if (!isKanji(word[i])) {
        kanjiStart += 1
      } else if (kanjiStart > 0) {
        ret.push({
          word: word.substring(0, i),
          phonetic: ' ',
        })
        word = word.substring(i)
        break
      }
    }
    ret.push({
      word,
      phonetic,
    })
    start = match.index + fullMatch.length
  }
  if (start < notation.length) {
    ret.push({
      word: notation.substring(start),
      phonetic: '',
    })
  }
  return ret
}
