import { UNTYPED } from '../cleanText'
import type { DraftRow } from '../draft'
import { forwardRef, memo, useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'

/** Both layers need the same line breaks, so they share everything that has to do with the text. */
const TEXT = 'whitespace-pre-wrap wrap-break-word pl-12 pr-6 text-[15px] leading-7 tracking-normal'

/** The browser takes seconds to put a book in place letter by letter, so the undo of the browser is for shorter texts. */
const MAX_UNDO_LENGTH = 30_000

export type DraftEditorHandle = {
  focus: () => void
  /** Takes the place of the selected text, or of all of it. The browser can undo it. */
  insert: (text: string, isAll?: boolean) => void
  showRow: (index: number) => void
}

type DraftEditorProps = {
  text: string
  rows: DraftRow[]
  /** The rows that may not belong to the text. */
  marked: ReadonlySet<number>
  isCode: boolean
  onChange: (text: string) => void
}

/**
 * A text with a number at each sentence. The letters are drawn by the layer behind, which can also mark them. The field
 * in front has the caret, the selection and the keys of the browser.
 */
const DraftEditor = forwardRef<DraftEditorHandle, DraftEditorProps>(function DraftEditor({ text, rows, marked, isCode, onChange }, ref) {
  const { t } = useTranslation()
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const layerRef = useRef<HTMLDivElement>(null)
  const textStyle = `${TEXT} ${isCode ? 'font-mono' : ''}`
  const texts = useMemo(() => text.split('\n'), [text])

  // Set only when it is different, because that ends the undo of the browser. A default value would do so with each letter.
  useLayoutEffect(() => {
    const area = areaRef.current
    if (area && area.value !== text) area.value = text
  }, [text])

  useImperativeHandle(ref, () => ({
    focus: () => areaRef.current?.focus({ preventScroll: true }),
    insert: (value, isAll) => {
      const area = areaRef.current
      if (!area) return
      const focused = document.activeElement
      const top = area.closest('[data-scroll]')?.scrollTop ?? 0
      area.focus({ preventScroll: true })
      if (isAll) area.select()
      if (value.length + area.value.length > MAX_UNDO_LENGTH || !document.execCommand(value ? 'insertText' : 'delete', false, value)) {
        area.setRangeText(value, area.selectionStart, area.selectionEnd, 'end')
        onChange(area.value)
      }
      if (!isAll) return
      if (focused !== area && focused instanceof HTMLElement) focused.focus({ preventScroll: true })
      area.closest('[data-scroll]')?.scrollTo({ top })
    },
    showRow: (index) => {
      const row = layerRef.current?.children[index]
      row?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    },
  }))

  return (
    <div className="relative min-h-full pb-6 pt-1">
      <div ref={layerRef} aria-hidden className={`${textStyle} pointer-events-none select-none text-gray-900 dark:text-gray-100`}>
        {texts.map((row, index) => (
          <Row key={index} text={row} kind={rows[index]?.kind ?? 'empty'} number={rows[index]?.number} isMarked={marked.has(index)} />
        ))}
      </div>
      <textarea
        ref={areaRef}
        lang="en"
        translate="no"
        spellCheck={false}
        autoCapitalize="off"
        aria-label={t('article.paste.text')}
        onChange={(e) => {
          const area = e.target
          onChange(area.value)
          // The undo of a big step selects the whole text, and the next letter would take its place.
          const isUndo = (e.nativeEvent as InputEvent).inputType === 'historyUndo'
          if (isUndo && area.selectionStart === 0 && area.selectionEnd === area.value.length)
            area.setSelectionRange(area.value.length, area.value.length)
        }}
        className={`${textStyle} absolute inset-0 block h-full w-full resize-none overflow-hidden border-0 bg-transparent pb-6 pt-1 text-transparent caret-gray-900 outline-hidden selection:bg-indigo-200/60 selection:text-transparent focus:ring-0 dark:caret-gray-100 dark:selection:bg-indigo-400/30`}
      />
    </div>
  )
})
export default DraftEditor

/** What is not, or may not be, in the practice. */
const GONE = 'text-gray-400 dark:text-gray-500'

type RowProps = DraftRow & { text: string; isMarked: boolean }

const Row = memo(function Row({ text, kind, number, isMarked }: RowProps) {
  return (
    <div className={`relative ${isMarked ? GONE : ''}`}>
      {number !== undefined && (
        <span
          className={`absolute -left-12 top-0 w-9 text-right text-xs tabular-nums leading-7 ${
            isMarked ? 'text-gray-300 dark:text-gray-600' : 'text-gray-400 dark:text-gray-500'
          }`}
        >
          {number}
        </span>
      )}
      {kind === 'chinese' ? <s className={GONE}>{text}</s> : markUntyped(text)}
      {/* An empty row is as high as the others. */}
      {'\u200b'}
    </div>
  )
})

/** Strikes out what is typed into the field but not in the practice. */
function markUntyped(text: string) {
  if (/^[\x20-\x7e]*$/.test(text)) return text
  const parts: React.ReactNode[] = []
  let end = 0
  Array.from(text.matchAll(UNTYPED)).forEach((match) => {
    const start = match.index ?? 0
    parts.push(
      text.slice(end, start),
      <s key={start} className={GONE}>
        {match[0]}
      </s>,
    )
    end = start + match[0].length
  })
  return [...parts, text.slice(end)]
}
