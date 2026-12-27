import { PracticeStatusContext } from '../store'
import { getDictionaryName } from '@/i18n/dictionary'
import { currentChapterAtom, currentDictIdAtom, currentDictInfoAtom } from '@/store'
import { movedOnAtom } from '@/store/leaveFinishedAtom'
import { toPracticeListDictionary, wordBookPracticeAtom } from '@/store/wordBookAtom'
import { getChapterName } from '@/utils'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useContext, useEffect } from 'react'
import { useTranslation } from 'react-i18next'

/** Chinese has no spaces, but a name in Latin letters or with a number at its end has one beside it. */
const padEnd = (name: string) => (/[a-z0-9]$/i.test(name) ? `${name} ` : name)
const padStart = (name: string) => (/^[a-z0-9]/i.test(name) ? ` ${name}` : name)

/** Says that the practice went on by itself since the last visit, until the user types. */
export function useMovedOn(): { text: string; back?: { text: string; goBack: () => void } } | undefined {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { isTyping } = useContext(PracticeStatusContext)!
  const [movedOn, setMovedOn] = useAtom(movedOnAtom)
  const dictId = useAtomValue(currentDictIdAtom)
  const dictionary = useAtomValue(currentDictInfoAtom)
  const chapter = useAtomValue(currentChapterAtom)
  const setChapter = useSetAtom(currentChapterAtom)
  const { words: listWords } = useAtomValue(wordBookPracticeAtom)

  const isOver = movedOn !== null && (isTyping || movedOn.dictId !== dictId || movedOn.chapter !== chapter)
  useEffect(() => {
    if (isOver) setMovedOn(null)
  }, [isOver, setMovedOn])
  if (!movedOn || isOver) return undefined

  const { from } = movedOn
  const name = getChapterName(dictionary, chapter)
  if (from.kind === 'dictionary') return { text: t('start.lastChapterDone') }
  if (from.kind === 'chapter') {
    const fromName = getChapterName(dictionary, from.chapter)
    return {
      text: t('start.nextChapter', { from: padEnd(fromName), to: padStart(name) }),
      back: { text: t('start.backTo', { name: padStart(fromName) }), goBack: () => setChapter(from.chapter) },
    }
  }
  const list = from.id === 'mistakes' ? undefined : toPracticeListDictionary(from.id, listWords)
  return {
    text: t('start.reviewDone', {
      review: list ? getDictionaryName(list) : t('header.reviewMode'),
      name: padStart(`${getDictionaryName(dictionary)} ${name}`),
    }),
  }
}
