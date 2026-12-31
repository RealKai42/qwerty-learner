import type { CleanLine } from '../cleanText'
import { countWords } from '../cleanText'
import { describeRemoved } from '../describeRemoved'
import { findClutter, parseDraft, removeRows } from '../draft'
import { findSame } from '../pasteArticle'
import type { PasteDraft } from '../pasteDraft'
import { findOwnName, savePasteDraft, toPasteDraft } from '../pasteDraft'
import { splitSections } from '../study/split'
import Sheet from '@/components/phone/Sheet'
import { PHONE_BUTTON, PHONE_PRIMARY_BUTTON } from '@/components/phone/styles'
import { FIELD, FOCUS_RING } from '@/components/ui/styles'
import { cn } from '@/utils/ui'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

const MAX_NAME_LENGTH = 60
/** The user only looks whether it is the right text. A book has thousands of rows. */
const MAX_ROWS = 60
/** Some keyboards put in the clipboard without a paste event. Nobody types as much at once. */
const PASTED_LENGTH = 12

type PasteSheetProps = {
  isOpen: boolean
  onClose: () => void
  /** The text that waits since the last time. */
  draft: PasteDraft | undefined
  onChange: (draft: PasteDraft | undefined) => void
  /** Takes a text that was just pasted, unless it is one that has to be looked at here. */
  onPasted: (text: string) => Promise<boolean>
  /** With the article that has the same text already, if there is one. */
  onStart: (name: string, lines: CleanLine[], isCode: boolean, sameId?: string) => void
}

/** A text of the user: one box to paste it, and then a look at what will be typed. */
export default function PasteSheet({ isOpen, onClose, draft, onChange, onPasted, onStart }: PasteSheetProps) {
  const { t } = useTranslation()
  const keep = (draft: PasteDraft | undefined) => {
    savePasteDraft(draft)
    onChange(draft)
  }
  return (
    <Sheet isOpen={isOpen} onClose={onClose} title={t('article.paste.title')}>
      {draft?.text ? (
        <Preview draft={draft} onChange={keep} onStart={onStart} />
      ) : (
        <PasteBox
          onPaste={async (text) => {
            if (await onPasted(text)) return true
            const draft = toPasteDraft(text)
            if (draft.text) keep(draft)
            return !!draft.text
          }}
        />
      )}
    </Sheet>
  )
}

/** `onPaste` tells whether there is any English in it. */
function PasteBox({ onPaste }: { onPaste: (text: string) => Promise<boolean> }) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [problem, setProblem] = useState<string>()
  const boxRef = useRef<HTMLTextAreaElement>(null)

  const take = async (input: string) => {
    if (!input.trim()) return
    if (await onPaste(input)) return
    setText(input)
    setProblem(t('article.box.nothing'))
  }
  const readClipboard = async () => {
    try {
      const input = await navigator.clipboard.readText()
      if (input.trim()) return take(input)
    } catch {
      // The browser does not allow it, or the user has said no.
    }
    setProblem(t('phone.paste.blocked'))
    boxRef.current?.focus()
  }

  return (
    <div className="flex flex-col gap-3">
      <textarea
        ref={boxRef}
        value={text}
        aria-label={t('article.paste.text')}
        placeholder={t('phone.paste.place')}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        className={cn(FIELD, 'h-36 w-full resize-none rounded-xl px-3.5 py-3 text-base placeholder:text-muted-foreground')}
        onPaste={(event) => {
          // In the middle of a text, it is only a part of it.
          if (text.trim()) return
          event.preventDefault()
          take(event.clipboardData.getData('text/plain'))
        }}
        onChange={({ target }) => {
          setProblem(undefined)
          if (!text.trim() && target.value.trim().length >= PASTED_LENGTH) return void take(target.value)
          setText(target.value)
        }}
      />
      <p
        role={problem ? 'alert' : undefined}
        className={`text-[13px] leading-relaxed ${problem ? 'text-destructive' : 'text-muted-foreground'}`}
      >
        {problem ?? t('article.paste.detail')}
      </p>
      <button type="button" className={PHONE_PRIMARY_BUTTON} onClick={() => (text.trim() ? take(text) : readClipboard())}>
        {t(text.trim() ? 'phone.paste.tidy' : 'phone.paste.paste')}
      </button>
    </div>
  )
}

type PreviewProps = {
  draft: PasteDraft
  onChange: (draft: PasteDraft | undefined) => void
  onStart: PasteSheetProps['onStart']
}

function Preview({ draft, onChange, onStart }: PreviewProps) {
  const { t } = useTranslation()
  const { name, text, isCode, isCut, isTypedByHand, removed } = draft
  const parsed = useMemo(() => parseDraft(text, isTypedByHand), [text, isTypedByHand])
  const { rows, lines } = parsed
  const clutter = useMemo(() => (isCode ? new Set<number>() : findClutter(text)), [isCode, text])
  const wordCount = useMemo(() => countWords(lines), [lines])
  const partCount = useMemo(() => (lines.length > 0 ? splitSections(lines, []).length : 0), [lines])
  const ownName = useMemo(() => findOwnName(draft, parsed), [draft, parsed])

  // It has the same sentences as an article from before, so the user goes on with that one.
  const [sameId, setSameId] = useState<string>()
  useEffect(() => {
    let isCurrent = true
    if (lines.length > 0) findSame(lines, wordCount).then((id) => isCurrent && setSameId(id))
    return () => {
      isCurrent = false
    }
  }, [lines, wordCount])

  const notes = [
    sameId !== undefined && t('article.notice.pastedBefore'),
    describeRemoved(removed, t),
    isCode && t('article.notice.code'),
    isCut && t('article.notice.cut'),
  ].filter(Boolean)
  const texts = text.split('\n')
  const sentenceRows = rows.flatMap(({ kind }, row) => (kind === 'sentence' ? row : []))
  const size = [
    t('article.paste.size', { words: wordCount.toLocaleString(), sentences: lines.length.toLocaleString() }),
    partCount > 1 && t('article.paste.parts', { total: partCount }),
  ]

  return (
    <div className="flex flex-col gap-3">
      <input
        value={name}
        maxLength={MAX_NAME_LENGTH}
        aria-label={t('article.name')}
        placeholder={ownName}
        enterKeyHint="done"
        className={cn(
          FIELD,
          'h-11 w-full rounded-xl px-3.5 text-base font-medium placeholder:text-foreground focus:placeholder:text-faint-foreground',
        )}
        onChange={(event) => onChange({ ...draft, name: event.target.value })}
        onKeyDown={(event) => event.key === 'Enter' && !event.nativeEvent.isComposing && event.currentTarget.blur()}
      />
      <div role="status" className="text-[13px] leading-relaxed text-muted-foreground">
        <p>{size.filter(Boolean).join(t('article.paste.comma'))}</p>
        {notes.length > 0 && <p>{notes.join(' ')}</p>}
      </div>
      {clutter.size > 0 && (
        <div className="flex items-center gap-2 rounded-xl bg-muted pl-3.5 text-[13px] leading-snug text-secondary-foreground">
          <span className="min-w-0 flex-1 py-2">{t('article.paste.clutter', { total: clutter.size })}</span>
          <button
            type="button"
            className={`h-11 shrink-0 rounded-xl px-3.5 font-semibold text-brand ${FOCUS_RING}`}
            onClick={() => onChange({ ...draft, text: removeRows(text, clutter) })}
          >
            {t('article.paste.removeClutter')}
          </button>
        </div>
      )}
      <ol className="max-h-[32dvh] overflow-y-auto overscroll-contain rounded-xl border border-border px-3.5 py-1 text-[15px] leading-relaxed">
        {sentenceRows.slice(0, MAX_ROWS).map((row) => (
          <li
            key={row}
            lang="en"
            translate="no"
            className={`border-b border-border py-1.5 wrap-break-word last:border-0 ${
              clutter.has(row) ? 'text-faint-foreground' : 'text-foreground'
            }`}
          >
            {texts[row]}
          </li>
        ))}
        {sentenceRows.length > MAX_ROWS && (
          <li className="py-1.5 text-[13px] text-muted-foreground">
            {t('phone.paste.moreLines', { total: sentenceRows.length - MAX_ROWS })}
          </li>
        )}
      </ol>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" className={`${PHONE_BUTTON} text-[15px]!`} onClick={() => onChange(undefined)}>
          {t('phone.paste.again')}
        </button>
        <button
          type="button"
          className={PHONE_PRIMARY_BUTTON}
          disabled={lines.length === 0}
          onClick={async () => onStart(name.trim() || ownName, lines, isCode, await findSame(lines, wordCount))}
        >
          {t(sameId !== undefined ? 'article.paste.goOn' : 'article.paste.start')}
        </button>
      </div>
    </div>
  )
}
