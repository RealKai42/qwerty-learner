import { findIssue, normalizeName } from '../ImportDict/parseWordList'
import { ICON_BUTTON } from '@/components/ui/styles'
import { showNotice } from '@/store/noticeAtom'
import type { ICustomWord } from '@/utils/db/custom-dict-db'
import { finishRename, renameCustomWord, updateCustomWord } from '@/utils/db/custom-dicts'
import { lookUpWord } from '@/utils/wordLibrary'
import { memo, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconX from '~icons/tabler/x'

const CELL =
  'h-8 min-w-0 rounded-md border border-transparent bg-transparent px-2 py-0 text-sm text-gray-900 hover:border-gray-200 focus:border-indigo-400 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-indigo-400 dark:text-gray-100 dark:hover:border-gray-700 dark:focus:bg-gray-900'
/** A closing page does not wait for a write, so a meaning is saved while it is typed. */
const SAVE_DELAY = 500

/** Why this can't be the spelling of a word, or `undefined`. */
export function findBlockingIssue(name: string, isTaken: boolean) {
  const issue = findIssue(name)
  if (issue === 'noWord' || issue === 'chinese' || issue === 'tooLong') return issue
  return isTaken ? 'duplicate' : undefined
}

/** What the site has for this very word, and not for another form of it. */
async function findWord(name: string) {
  const found = await lookUpWord(name).catch(() => undefined)
  return found && !found.from ? found.word : undefined
}

type WordRowProps = {
  row: ICustomWord
  top: number
  height: number
  chapterName: string
  isTaken: (name: string, ownId?: string) => boolean
  onRemove: (row: ICustomWord) => void
}

function WordRow({ row, top, height, chapterName, isTaken, onRemove }: WordRowProps) {
  const { t } = useTranslation()
  const savedTrans = row.trans.join('；')
  const [name, setName] = useState(row.name)
  // Only while the user changes it. Otherwise the saved one is on show, also when another tab has changed it.
  const [trans, setTrans] = useState<string>()
  useEffect(() => setName(row.name), [row.name])

  const issue = name === row.name ? undefined : findBlockingIssue(name, isTaken(name, row.id))
  const fail = () => showNotice(t('ownDict.saveFailed'))

  const saveTrans = () => {
    window.clearTimeout(timerRef.current)
    if (trans === undefined || trans.trim() === savedTrans) return
    void updateCustomWord(row.id, { trans: trans.trim() ? [trans.trim()] : [] }).catch(fail)
  }
  const saveName = async () => {
    const next = normalizeName(name)
    if (next === row.name) {
      setName(row.name)
      return
    }
    if (issue) return
    try {
      const lookUp = Promise.all([findWord(next), findWord(row.name)])
      // Most often the site has answered while the user was typing. Otherwise the new spelling is saved first.
      const known = await Promise.race([lookUp, new Promise<undefined>((resolve) => window.setTimeout(resolve))])
      if (!(await renameCustomWord(row.id, next, Date.now(), !!known && known.every(Boolean)))) {
        setName(row.name)
        return
      }
      const [found, old] = await lookUp
      const { usphone = '', ukphone = '' } = found ?? {}
      await finishRename(row.id, { oldName: row.name, name: next, areBothWords: !!found && !!old, usphone, ukphone })
    } catch {
      fail()
    }
  }

  const timerRef = useRef<number>()
  const saveTransRef = useRef(saveTrans)
  saveTransRef.current = saveTrans
  useEffect(() => {
    if (trans === undefined) return
    timerRef.current = window.setTimeout(() => saveTransRef.current(), SAVE_DELAY)
    return () => window.clearTimeout(timerRef.current)
  }, [trans])

  // The row goes when it is scrolled away or the page is left, and then no blur comes.
  const saveAllRef = useRef<() => void>()
  saveAllRef.current = () => {
    saveTrans()
    void saveName()
  }
  useEffect(() => () => saveAllRef.current?.(), [])

  return (
    <li
      className="absolute inset-x-0 flex items-center gap-1.5 border-b border-gray-100 px-1.5 dark:border-gray-800"
      style={{ top, height }}
    >
      <input
        value={name}
        spellCheck={false}
        autoCapitalize="off"
        aria-label={t('ownDict.wordOf', { word: row.name })}
        aria-invalid={!!issue}
        onChange={(event) => {
          setName(event.target.value)
          void findWord(row.name)
          void findWord(event.target.value)
        }}
        onBlur={saveName}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return
          if (event.key === 'Enter') event.currentTarget.blur()
          if (event.key === 'Escape' && name !== row.name) {
            event.preventDefault()
            setName(row.name)
          }
        }}
        className={`${CELL} w-[30%] shrink-0 font-medium ${issue ? 'border-amber-400! dark:border-amber-500/70!' : ''}`}
      />
      <input
        value={trans ?? savedTrans}
        aria-label={t('importDict.check.meaningOf', { word: row.name })}
        onChange={(event) => setTrans(event.target.value)}
        onBlur={() => {
          saveTrans()
          setTrans(undefined)
        }}
        onKeyDown={(event) => event.key === 'Enter' && !event.nativeEvent.isComposing && event.currentTarget.blur()}
        className={`${CELL} flex-1`}
      />
      <span
        role={issue ? 'alert' : undefined}
        className={`w-40 shrink-0 truncate text-right text-xs ${
          issue ? 'text-amber-700 dark:text-amber-400' : 'text-gray-400 dark:text-gray-500'
        }`}
        title={issue ? undefined : chapterName}
      >
        {issue
          ? t('ownDict.notSaved', { reason: t(issue === 'duplicate' ? 'ownDict.duplicate' : `importDict.check.note.${issue}`) })
          : chapterName}
      </span>
      <button
        type="button"
        className={ICON_BUTTON}
        aria-label={t('ownDict.remove', { word: row.name })}
        title={t('ownDict.removeTitle')}
        onClick={() => onRemove(row)}
      >
        <IconX className="h-4 w-4" aria-hidden />
      </button>
    </li>
  )
}

export default memo(WordRow)
