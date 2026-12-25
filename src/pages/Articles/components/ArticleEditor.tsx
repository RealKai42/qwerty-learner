import type { Article } from '../article'
import { SUBMIT_HOTKEY } from '../articleState'
import { cleanText } from '../cleanText'
import type { CleanLine } from '../cleanText'
import { OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import { formatHotkey } from '@/utils/hotkeys'
import { tabStorage } from '@/utils/tabStorage'
import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

const LARGE = '!h-10 !px-5 !text-[15px]'
const DRAFT_KEY = 'articleEdit'
type EditDraft = { id: string; text: string }

/** What the editor shows the next time, for this tab. */
export const saveEditDraft = (draft: EditDraft | undefined) => tabStorage.write(DRAFT_KEY, draft)

export function readEditDraft(id: string): string | undefined {
  const draft = tabStorage.read<EditDraft>(DRAFT_KEY)
  return draft?.id === id && typeof draft.text === 'string' ? draft.text : undefined
}

/** One sentence in a row, and an empty row between two paragraphs. */
const toEditedText = ({ lines }: Article) =>
  lines.map(({ text, paragraph }, index) => (index > 0 && lines[index - 1].paragraph !== paragraph ? `\n${text}` : text)).join('\n')

type ArticleEditorProps = {
  article: Article
  onSave: (lines: CleanLine[]) => void
  /** Gets the text when it was changed. */
  onCancel: (text: string | undefined) => void
}

export default function ArticleEditor({ article, onSave, onCancel }: ArticleEditorProps) {
  const { t } = useTranslation()
  const [original] = useState(() => toEditedText(article))
  const [text, setText] = useState(() => readEditDraft(article.id) ?? original)
  const [hasNothing, setHasNothing] = useState(false)
  const areaRef = useRef<HTMLTextAreaElement>(null)
  // Before the page is on show, so that the first keys are not lost.
  useLayoutEffect(() => areaRef.current?.focus({ preventScroll: true }), [])

  const change = (text: string) => {
    setText(text)
    setHasNothing(false)
    saveEditDraft(text === original ? undefined : { id: article.id, text })
  }
  const save = () => {
    const { lines } = cleanText(text)
    if (lines.length === 0) {
      setHasNothing(true)
      areaRef.current?.focus()
      return
    }
    saveEditDraft(undefined)
    onSave(lines)
  }
  const cancel = () => {
    saveEditDraft(undefined)
    onCancel(text === original ? undefined : text)
  }
  useLeaveOnEscape(cancel)

  return (
    <div className="scroll-fade flex w-full flex-1 overflow-y-auto px-16">
      <section className="m-auto w-full max-w-2xl py-6">
        <h1 className="text-[26px] font-semibold leading-9 text-gray-900 dark:text-gray-100">{t('article.edit.title')}</h1>
        <p className="mb-5 mt-0.5 text-[15px] text-gray-500 dark:text-gray-400">{t('article.edit.detail')}</p>
        <textarea
          ref={areaRef}
          lang="en"
          translate="no"
          spellCheck={false}
          aria-label={t('article.box.label')}
          value={text}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.nativeEvent.isComposing) return
            e.preventDefault()
            save()
          }}
          className="block h-[min(20rem,45vh)] w-full resize-y rounded-lg border border-gray-300 bg-transparent px-4 py-3 font-mono text-base text-gray-900 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400 dark:border-gray-600 dark:text-gray-100"
        />
        {hasNothing && (
          <p role="alert" className="mt-2.5 text-[15px] text-red-600 dark:text-red-400">
            {t(text.trim() ? 'article.box.nothing' : 'article.box.empty')}
          </p>
        )}
        <div className="mt-4 flex gap-3">
          <button type="button" className={`gap-2 ${PRIMARY_BUTTON} ${LARGE}`} onClick={save}>
            {t('article.edit.save')}
            <kbd className="font-sans text-xs font-normal opacity-75">{formatHotkey(SUBMIT_HOTKEY)}</kbd>
          </button>
          <button type="button" className={`${OUTLINE_BUTTON} ${LARGE}`} onClick={cancel}>
            {t('article.edit.cancel')}
          </button>
        </div>
      </section>
    </div>
  )
}
