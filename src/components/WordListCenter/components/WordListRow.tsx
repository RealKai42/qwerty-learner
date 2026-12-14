import { normalizeTrans } from '../trans'
import type { Word } from '@/typings'
import type { ReactNode } from 'react'

export default function WordListRow({ word, meta, actions }: { word: Word; meta?: ReactNode; actions?: ReactNode }) {
  const phonetic = word.usphone || word.ukphone
  const transText = normalizeTrans(word.trans).join('；')

  return (
    <div className="group flex items-center gap-3 rounded-lg px-3 py-1.5 transition-colors hover:bg-indigo-50/70 dark:hover:bg-gray-700/60">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="max-w-[15rem] shrink-0 truncate font-mono text-lg text-gray-700 dark:text-gray-200">{word.name}</span>
        {phonetic && <span className="shrink-0 font-mono text-xs text-gray-400">/{phonetic}/</span>}
        <span className="truncate text-sm text-gray-500 dark:text-gray-400">{transText}</span>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {meta}
        {actions}
      </div>
    </div>
  )
}
