import { MAX_WORDS } from '../ImportDict/limits'
import { normalizeName } from '../ImportDict/parseWordList'
import { findBlockingIssue } from './WordRow'
import { OUTLINE_BUTTON } from '@/components/ui/styles'
import { showNotice } from '@/store/noticeAtom'
import { addCustomWord } from '@/utils/db/custom-dicts'
import { lookUpWord } from '@/utils/wordLibrary'
import type { FormEvent } from 'react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** The word is added without what the site knows when the network takes longer, in milliseconds. */
const LOOK_UP_TIMEOUT = 4000
const wait = (time: number) => new Promise<undefined>((resolve) => window.setTimeout(resolve, time))

const FIELD =
  'h-9 min-w-0 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-400 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100'

type AddWordProps = {
  dictId: string
  wordCount: number
  isTaken: (name: string) => boolean
}

/** Adds one word at the end. Without a meaning, it gets the one that the site has. */
export default function AddWord({ dictId, wordCount, isTaken }: AddWordProps) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [trans, setTrans] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)

  const issue = name.trim() ? findBlockingIssue(name, isTaken(name)) : undefined
  const isFull = wordCount >= MAX_WORDS
  const canAdd = name.trim() !== '' && !issue && !isFull && !isAdding

  const add = async (event: FormEvent) => {
    event.preventDefault()
    if (!canAdd) return
    setIsAdding(true)
    try {
      const clean = normalizeName(name)
      const found = await Promise.race([lookUpWord(clean).catch(() => undefined), wait(LOOK_UP_TIMEOUT)])
      const own = trans.trim()
      await addCustomWord(dictId, {
        name: clean,
        trans: own ? [own] : (found?.word.trans ?? []),
        usphone: found && !found.from ? found.word.usphone : '',
        ukphone: found && !found.from ? found.word.ukphone : '',
      })
      setName('')
      setTrans('')
      nameRef.current?.focus()
    } catch {
      showNotice(t('ownDict.saveFailed'))
    } finally {
      setIsAdding(false)
    }
  }

  return (
    <form onSubmit={add} className="mt-3 flex flex-wrap items-center gap-2" aria-label={t('ownDict.add')}>
      <input
        ref={nameRef}
        value={name}
        spellCheck={false}
        autoCapitalize="off"
        onChange={(event) => setName(event.target.value)}
        aria-label={t('ownDict.newWord')}
        placeholder={t('ownDict.newWord')}
        className={`${FIELD} w-[30%]`}
      />
      <input
        value={trans}
        onChange={(event) => setTrans(event.target.value)}
        aria-label={t('ownDict.newMeaning')}
        placeholder={t('ownDict.newMeaning')}
        className={`${FIELD} flex-1`}
      />
      <button type="submit" className={OUTLINE_BUTTON} disabled={!canAdd}>
        {t('ownDict.add')}
      </button>
      {(issue || isFull) && (
        <p role="alert" className="w-full text-[13px] text-amber-700 dark:text-amber-400">
          {isFull
            ? t('ownDict.full', { max: MAX_WORDS.toLocaleString() })
            : issue && t(issue === 'duplicate' ? 'ownDict.duplicate' : `importDict.check.note.${issue}`)}
        </p>
      )}
    </form>
  )
}
