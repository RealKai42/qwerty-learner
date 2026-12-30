import { MAX_WORDS } from '../ImportDict/limits'
import { normalizeName } from '../ImportDict/parseWordList'
import { findBlockingIssue } from './WordRow'
import { Button } from '@/components/ui/button'
import { FIELD } from '@/components/ui/styles'
import { showNotice } from '@/store/noticeAtom'
import { addCustomWord } from '@/utils/db/custom-dicts'
import { lookUpWord } from '@/utils/wordLibrary'
import type { FormEvent } from 'react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** The word is added without what the site knows when the network takes longer, in milliseconds. */
const LOOK_UP_TIMEOUT = 4000
const wait = (time: number) => new Promise<undefined>((resolve) => window.setTimeout(resolve, time))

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
  const fieldsRef = useRef({ name, trans })
  fieldsRef.current = { name, trans }

  const issue = name.trim() ? findBlockingIssue(name, isTaken(name)) : undefined
  const isFull = wordCount >= MAX_WORDS
  const canAdd = name.trim() !== '' && !issue && !isFull && !isAdding

  const add = async (event: FormEvent) => {
    event.preventDefault()
    if (!canAdd) return
    setIsAdding(true)
    // At once, because the user can go on with the next word while this one is looked up.
    setName('')
    setTrans('')
    nameRef.current?.focus()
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
    } catch {
      showNotice(t('ownDict.saveFailed'))
      const now = fieldsRef.current
      if (now.name || now.trans) return
      setName(name)
      setTrans(trans)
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
        className={`${FIELD} h-9 w-[30%] min-w-0 px-3 text-sm`}
      />
      <input
        value={trans}
        onChange={(event) => setTrans(event.target.value)}
        aria-label={t('ownDict.newMeaning')}
        placeholder={t('ownDict.newMeaning')}
        className={`${FIELD} h-9 min-w-0 flex-1 px-3 text-sm`}
      />
      <Button type="submit" className="h-9" variant="outline" disabled={!canAdd}>
        {t('ownDict.add')}
      </Button>
      {(issue || isFull) && (
        <p role="alert" className="w-full text-[13px] text-warning">
          {isFull
            ? t('ownDict.full', { max: MAX_WORDS.toLocaleString() })
            : issue && t(issue === 'duplicate' ? 'ownDict.duplicate' : `importDict.check.note.${issue}`)}
        </p>
      )}
    </form>
  )
}
