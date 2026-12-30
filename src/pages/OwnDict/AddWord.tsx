import { MAX_WORDS } from '../ImportDict/limits'
import { normalizeName } from '../ImportDict/parseWordList'
import { findBlockingIssue } from './WordRow'
import { Button } from '@/components/ui/button'
import { FIELD } from '@/components/ui/styles'
import { showNotice } from '@/store/noticeAtom'
import { addCustomWord, toNameKey } from '@/utils/db/custom-dicts'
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
  /** Words that are looked up or saved right now, by their keys. They are not in the list yet. */
  const [pending, setPending] = useState<string[]>([])
  const lastSaveRef = useRef<Promise<unknown>>(Promise.resolve())
  const nameRef = useRef<HTMLInputElement>(null)
  const fieldsRef = useRef({ name, trans })
  fieldsRef.current = { name, trans }

  const issue = name.trim() ? findBlockingIssue(name, isTaken(name) || pending.includes(toNameKey(name))) : undefined
  const isFull = wordCount + pending.length >= MAX_WORDS
  const canAdd = name.trim() !== '' && !issue && !isFull

  const add = async (event: FormEvent) => {
    event.preventDefault()
    if (!canAdd) return
    const clean = normalizeName(name)
    const key = toNameKey(name)
    setPending((others) => [...others, key])
    // At once, because the user can go on with the next word while this one is looked up.
    setName('')
    setTrans('')
    nameRef.current?.focus()
    const lookUp = Promise.race([lookUpWord(clean).catch(() => undefined), wait(LOOK_UP_TIMEOUT)])
    const own = trans.trim()
    // The words keep the order in which they were typed, whichever is found first.
    const save = lastSaveRef.current.then(async () => {
      const found = await lookUp
      await addCustomWord(dictId, {
        name: clean,
        trans: own ? [own] : (found?.word.trans ?? []),
        usphone: found && !found.from ? found.word.usphone : '',
        ukphone: found && !found.from ? found.word.ukphone : '',
      })
    })
    lastSaveRef.current = save.catch(() => undefined)
    try {
      await save
    } catch {
      const now = fieldsRef.current
      if (now.name || now.trans) {
        showNotice(t('ownDict.wordNotSaved', { word: clean }))
        return
      }
      showNotice(t('ownDict.saveFailed'))
      fieldsRef.current = { name, trans }
      setName(name)
      setTrans(trans)
    } finally {
      setPending((others) => others.filter((other) => other !== key))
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
