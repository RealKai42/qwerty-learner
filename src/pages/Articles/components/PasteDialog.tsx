import type { Article } from '../article'
import { toArticleName } from '../article'
import { SUBMIT_HOTKEY } from '../articleState'
import type { CleanLine, Removed } from '../cleanText'
import { countWords } from '../cleanText'
import { compareWithOriginal, findClutter, fitPasted, parseDraft, removeRows, toDraft } from '../draft'
import { splitParts } from '../parts'
import { findSame } from '../pasteArticle'
import type { PasteDraft } from '../pasteDraft'
import { EMPTY_DRAFT, findOwnName, readEditDraft, readPasteDraft, saveEditDraft, savePasteDraft, toPasteDraft } from '../pasteDraft'
import type { DraftEditorHandle } from './DraftEditor'
import DraftEditor from './DraftEditor'
import { DialogContent, Dialog as DialogRoot, DialogTitle } from '@/components/ui/dialog'
import { PRIMARY_BUTTON } from '@/components/ui/styles'
import { CTRL } from '@/utils'
import { formatHotkey } from '@/utils/hotkeys'
import type { ReactNode } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconPencil from '~icons/tabler/pencil'

/** In the order of the message. */
const REMOVED_KINDS: Removed[] = ['chinese', 'links', 'footnotes', 'times', 'bullets', 'emoji', 'symbols']
const PASTE_KEY = CTRL === 'Control' ? 'meta+v' : 'ctrl+v'
const MAX_NAME_LENGTH = 60
/** What was removed is looked up in the original, which takes too long for a book. */
const MAX_COMPARED_LENGTH = 60_000

const LINK =
  'shrink-0 rounded font-medium text-indigo-600 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-indigo-300'

/** What the dialog is opened with: a new text, or an article that the user has pasted before. */
export type PasteSession = {
  draft: PasteDraft
  /** What the draft takes the place of: a text that was not started, or an article without the changes that were not saved. */
  before?: PasteDraft
  article?: Article
}

export type PasteResult = { name: string; lines: CleanLine[] }

type PasteDialogProps = {
  session: PasteSession | undefined
  /** `isChanged` when an article was changed, but not saved. */
  onClose: (isChanged: boolean) => void
  /** With the article that has the same text already, if there is one. */
  onDone: (result: PasteResult, sameId?: string) => void
}

export default function PasteDialog({ session, onClose, onDone }: PasteDialogProps) {
  // The content stays while the dialog fades out.
  const lastRef = useRef(session)
  if (session) lastRef.current = session
  const closeRef = useRef<() => void>()
  return (
    <DialogRoot open={!!session} onOpenChange={(isOpen) => !isOpen && closeRef.current?.()}>
      {lastRef.current && <Content session={lastRef.current} closeRef={closeRef} onClose={onClose} onDone={onDone} />}
    </DialogRoot>
  )
}

type ContentProps = Omit<PasteDialogProps, 'session'> & {
  session: PasteSession
  closeRef: React.MutableRefObject<(() => void) | undefined>
}

function Content(props: ContentProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const focusTextRef = useRef<() => void>()
  const { session } = props
  return (
    <DialogContent
      aria-describedby={undefined}
      className="flex h-[min(42rem,calc(100vh-3rem))] w-[calc(100%-2rem)] max-w-3xl flex-col gap-0 overflow-hidden p-0 sm:rounded-xl"
      onOpenAutoFocus={(event) => {
        event.preventDefault()
        // Enter starts at once. Only an empty field has to have the caret.
        if (session.draft.text) rootRef.current?.focus({ preventScroll: true })
        else focusTextRef.current?.()
      }}
      onCloseAutoFocus={(event) => event.preventDefault()}
      onEscapeKeyDown={(event) => event.isComposing && event.preventDefault()}
    >
      <Body {...props} rootRef={rootRef} focusTextRef={focusTextRef} />
    </DialogContent>
  )
}

type Message = {
  text: string
  /** Goes to another draft. */
  action?: string
  draft?: PasteDraft
  /** Whether it stays after the next change. */
  isKept?: boolean
}

type BodyProps = ContentProps & { rootRef: React.RefObject<HTMLDivElement>; focusTextRef: React.MutableRefObject<(() => void) | undefined> }

function Body({ session, closeRef, onClose, onDone, rootRef, focusTextRef }: BodyProps) {
  const { t } = useTranslation()
  const { article } = session
  const [draft, setDraft] = useState(session.draft)
  // The field tells about a change before the page is drawn again.
  const draftRef = useRef(draft)
  const [view, setView] = useState<'text' | 'original'>('text')
  const [isInText, setIsInText] = useState(false)
  const [message, setMessage] = useState<Message | undefined>(
    session.before && {
      text: t(article ? 'article.edit.resumed' : 'article.paste.draftReplaced'),
      action: t(article ? 'article.edit.discard' : 'wordBook.undo'),
      draft: session.before,
      isKept: true,
    },
  )
  /** The drafts before each big step. The undo of the browser only knows the text of them. */
  const stepsRef = useRef<PasteDraft[]>([])
  const [sameId, setSameId] = useState<string>()
  const editorRef = useRef<DraftEditorHandle>(null)
  const clutterPlaceRef = useRef(-1)
  focusTextRef.current = () => editorRef.current?.focus()

  const { name, text, original } = draft
  const { rows, lines } = useMemo(() => parseDraft(text, draft.isTypedByHand), [draft.isTypedByHand, text])
  const clutter = useMemo(() => (draft.isCode || article ? new Set<number>() : findClutter(text)), [article, draft.isCode, text])
  const isEmpty = text.trim() === ''
  const hasNothing = lines.length === 0 && (!!original?.trim() || !isEmpty)
  const wordCount = useMemo(() => countWords(lines), [lines])
  const partCount = useMemo(() => (lines.length > 0 ? splitParts(lines).length : 0), [lines])
  const ownName = useMemo(() => findOwnName(draft, { rows, lines }), [draft, rows, lines])

  const keep = (next: PasteDraft) => {
    draftRef.current = next
    setDraft(next)
    if (!article) return savePasteDraft(next)
    const { name, text } = session.before ?? session.draft
    saveEditDraft(article.id, next.text === text && next.name === name ? undefined : next)
  }
  const addStep = (draft: PasteDraft) => {
    stepsRef.current = [...stepsRef.current.slice(-20), draft]
  }
  const changeText = (text: string) => {
    if (text === draftRef.current.text) return
    if (!message?.isKept) setMessage(undefined)
    const step = stepsRef.current.find((step) => step.text === text)
    if (step) return keep(step)
    if (text.trim()) return keep({ ...draftRef.current, text })
    addStep(draftRef.current)
    keep({ ...EMPTY_DRAFT, name: draftRef.current.name, text })
  }
  /** Changes the text in one step, which the user can take back. */
  const replace = (next: PasteDraft, text?: string) => {
    setMessage(text ? { text, action: t('wordBook.undo'), draft } : undefined)
    addStep(draftRef.current)
    addStep(next)
    keep(next)
    // The button that was pressed goes away, and Enter has to start.
    rootRef.current?.focus({ preventScroll: true })
    editorRef.current?.insert(next.text, true)
  }

  // It is there again after a look at something else.
  const [firstDraft] = useState(draft)
  useEffect(() => {
    if (!article && firstDraft.text) savePasteDraft(firstDraft)
  }, [article, firstDraft])

  // It has the same sentences as an article from before, so the user goes on with that one.
  useEffect(() => {
    let isCurrent = true
    const timer = window.setTimeout(async () => {
      const id = article || lines.length === 0 ? undefined : await findSame(lines, wordCount)
      if (isCurrent) setSameId(id)
    }, 200)
    return () => {
      isCurrent = false
      window.clearTimeout(timer)
    }
  }, [article, lines, wordCount])

  const done = async () => {
    if (lines.length === 0) return
    const id = article ? undefined : await findSame(lines, wordCount)
    if (article) saveEditDraft(article.id, undefined)
    onDone({ name: name.trim() || ownName, lines }, id)
  }
  closeRef.current = () => onClose(!!article && readEditDraft(article.id) !== undefined)

  const describeRemoved = (removed: PasteDraft['removed']) => {
    const facts = REMOVED_KINDS.flatMap((kind) => {
      const total = removed[kind]
      return total ? t(`article.removed.${kind}`, { total }) : []
    })
    return facts.length > 0 && t('article.notice.removed', { list: facts.join(t('article.separator')) })
  }

  const takePasted = (event: React.ClipboardEvent) => {
    const pasted = event.clipboardData.getData('text/plain')
    if (!pasted.trim()) return
    event.preventDefault()
    const { target } = event
    if (target instanceof HTMLTextAreaElement && !isEmpty) {
      const { value, selectionStart, selectionEnd } = target
      const before = value.slice(0, selectionStart).split('\n').pop() ?? ''
      const [after] = value.slice(selectionEnd).split('\n', 1)
      const { text, removed } = fitPasted(pasted, before, after)
      if (!text) return setMessage({ text: t('article.paste.noEnglish') })
      editorRef.current?.insert(text)
      const list = describeRemoved(removed)
      if (list) setMessage({ text: list })
      return
    }
    const next = article ? { ...toPasteDraft(pasted), name } : toPasteDraft(pasted)
    // The text that is there is better than nothing.
    if (!next.text && !isEmpty) return setMessage({ text: t('article.paste.noEnglish') })
    replace(next, isEmpty ? undefined : t('article.paste.replaced'))
    setView('text')
    rootRef.current?.focus({ preventScroll: true })
  }

  const infos: ReactNode[] = [
    sameId !== undefined && t('article.notice.pastedBefore'),
    describeRemoved(draft.removed),
    draft.isCode && t('article.notice.code'),
    draft.isCut && t('article.notice.cut'),
  ].filter(Boolean)

  const canCompare = !!original && !article
  const kbd = isInText ? formatHotkey(SUBMIT_HOTKEY) : 'Enter'
  return (
    <div
      ref={rootRef}
      // It has the focus after a paste, so that Enter starts.
      tabIndex={-1}
      className="flex min-h-0 flex-1 flex-col outline-none"
      onPaste={(event) => {
        if (!(event.target as Element).matches('input')) takePasted(event)
      }}
      // Not when the focus leaves the text: a change of the page in that moment makes the dialog take the focus.
      onFocus={(event) => setIsInText((event.target as Element).matches('textarea'))}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.repeat) return
        const target = event.target as Element
        if (event.metaKey || event.ctrlKey || !target.matches('textarea, button')) {
          event.preventDefault()
          done()
        }
      }}
    >
      <DialogTitle className="sr-only">{t(article ? 'article.edit.title' : 'article.paste.title')}</DialogTitle>
      <div className="flex shrink-0 items-center gap-2 py-4 pl-12 pr-14">
        <div className="relative min-w-0 flex-1 text-xl font-semibold leading-8">
          <input
            value={name}
            maxLength={MAX_NAME_LENGTH}
            aria-label={t('article.name')}
            className="peer block w-full truncate border-0 bg-transparent p-0 text-xl font-semibold leading-8 text-gray-900 focus:outline-none focus:ring-0 dark:text-gray-100"
            onChange={(e) => keep({ ...draftRef.current, name: e.target.value })}
          />
          {/* A placeholder that changes would end the undo of the browser with each letter. */}
          <span
            translate="no"
            className={`pointer-events-none absolute inset-0 truncate text-gray-900 peer-focus:text-gray-400 dark:text-gray-100 dark:peer-focus:text-gray-500 ${
              name ? 'invisible' : ''
            }`}
          >
            {ownName || t(article ? 'article.edit.title' : 'article.paste.title')}
          </span>
        </div>
      </div>

      {(infos.length > 0 || canCompare || message) && !isEmpty && (
        <div className="flex shrink-0 items-center gap-4 pb-3 pl-12 pr-6 text-[13px] leading-5 text-gray-500 dark:text-gray-400">
          <p role="status" className="min-w-0 flex-1">
            {message && (
              <>
                {message.text}{' '}
                {message.action && (
                  <button type="button" className={LINK} onClick={() => message.draft && replace(message.draft)}>
                    {message.action}
                  </button>
                )}{' '}
              </>
            )}
            {(!message || message.isKept) && infos.join(' ')}
          </p>
          {canCompare && (
            <div role="group" className="flex shrink-0 rounded-md bg-gray-100 p-0.5 dark:bg-gray-900">
              {(['text', 'original'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={view === value}
                  className={`h-6 rounded px-2.5 text-[13px] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                    view === value
                      ? 'bg-white font-medium text-gray-900 shadow-sm dark:bg-gray-700 dark:text-gray-100'
                      : 'hover:text-gray-900 dark:hover:text-gray-100'
                  }`}
                  onClick={() => {
                    setView(value)
                    rootRef.current?.focus({ preventScroll: true })
                  }}
                >
                  {t(`article.paste.views.${value}`)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {clutter.size > 0 && view === 'text' && (
        <div className="mx-6 mb-2 flex shrink-0 items-center gap-4 rounded-lg bg-gray-100 py-2 pl-6 pr-4 text-[13px] text-gray-700 dark:bg-gray-900 dark:text-gray-200">
          <span className="min-w-0 flex-1">{t('article.paste.clutter', { total: clutter.size })}</span>
          <button
            type="button"
            className={LINK}
            onClick={() => {
              // The next group of them, and the first one after the last.
              const starts = Array.from(clutter).filter(
                (row) => !clutter.has(row - 1) && !(rows[row - 1]?.kind === 'empty' && clutter.has(row - 2)),
              )
              const next = starts.find((row) => row > clutterPlaceRef.current) ?? starts[0]
              clutterPlaceRef.current = next
              editorRef.current?.showRow(next)
            }}
          >
            {t('article.paste.showClutter')}
          </button>
          <button
            type="button"
            className={LINK}
            onClick={() => {
              replace({ ...draft, text: removeRows(text, clutter) }, t('article.paste.clutterRemoved', { total: clutter.size }))
              rootRef.current?.focus({ preventScroll: true })
            }}
          >
            {t('article.paste.removeClutter')}
          </button>
        </div>
      )}

      <div data-scroll className="relative min-h-0 flex-1 overflow-y-auto border-t border-gray-100 pt-2 dark:border-gray-700">
        {isEmpty && (
          <div className="pointer-events-none absolute inset-x-0 top-3 pl-12 pr-6 text-[15px] leading-7 text-gray-500 dark:text-gray-400">
            {hasNothing ? (
              <p role="alert" className="text-red-600 dark:text-red-400">
                {t('article.box.nothing')}
              </p>
            ) : (
              <>
                <p>{t('article.paste.placeholder', { key: formatHotkey(PASTE_KEY) })}</p>
                <p className="text-[13px] leading-6 text-gray-400 dark:text-gray-500">{t('article.paste.detail')}</p>
              </>
            )}
          </div>
        )}
        <div className={`min-h-full ${view === 'original' ? 'hidden' : ''}`}>
          <DraftEditor ref={editorRef} text={text} rows={rows} marked={clutter} isCode={draft.isCode} onChange={changeText} />
        </div>
        {view === 'original' && original && <Original original={original} lines={lines} />}
      </div>

      <div className="flex shrink-0 items-center gap-3 border-t border-gray-100 py-3 pl-12 pr-6 dark:border-gray-700">
        <p className="min-w-0 flex-1 truncate text-[13px] tabular-nums text-gray-500 dark:text-gray-400">
          {lines.length > 0 &&
            [
              t('article.paste.size', { words: wordCount.toLocaleString(), sentences: lines.length.toLocaleString() }),
              partCount > 1 && t('article.paste.parts', { total: partCount }),
            ]
              .filter(Boolean)
              .join(t('article.paste.comma'))}
        </p>
        {!isInText && !isEmpty && view === 'text' && (
          <span className="flex items-center gap-1 text-[13px] text-gray-400 dark:text-gray-500">
            <IconPencil className="h-3.5 w-3.5" />
            {t('article.paste.canEdit')}
          </span>
        )}
        <button type="button" className={`!h-9 gap-2 ${PRIMARY_BUTTON}`} disabled={lines.length === 0} onClick={done}>
          {t(article ? 'article.edit.save' : sameId !== undefined ? 'article.paste.goOn' : 'article.paste.start')}
          <kbd className="font-sans text-xs font-normal opacity-75">{kbd}</kbd>
        </button>
      </div>
    </div>
  )
}

/** The text as it was pasted. What is not in the practice is struck out. */
function Original({ original, lines }: { original: string; lines: CleanLine[] }) {
  const { t } = useTranslation()
  const parts = useMemo(() => compareWithOriginal(original.slice(0, MAX_COMPARED_LENGTH), lines), [original, lines])
  return (
    <div className="whitespace-pre-wrap break-words px-12 pb-6 pt-1 text-[15px] leading-7 text-gray-900 dark:text-gray-100">
      {parts.map(({ text, isRemoved }, index) =>
        isRemoved ? (
          <s key={index} className="text-gray-400 decoration-gray-300 dark:text-gray-500 dark:decoration-gray-600">
            {text}
          </s>
        ) : (
          text
        ),
      )}
      {original.length > MAX_COMPARED_LENGTH && <p className="mt-4 text-[13px] text-gray-500">{t('article.paste.originalCut')}</p>}
    </div>
  )
}

export function createPasteSession(input: string): PasteSession {
  const draft = toPasteDraft(input)
  const before = readPasteDraft()
  return { draft, before: before && draft.text && before.text !== draft.text ? before : undefined }
}

export function createEditSession(article: Article): PasteSession {
  const saved: PasteDraft = {
    ...EMPTY_DRAFT,
    isTypedByHand: false,
    name: article.text && article.text.name !== toArticleName(article.lines) ? article.text.name : '',
    text: toDraft(article.lines),
  }
  const { name = saved.name, text = saved.text } = readEditDraft(article.id) ?? {}
  const isChanged = text !== saved.text || name !== saved.name
  return isChanged ? { article, draft: { ...saved, name, text }, before: saved } : { article, draft: saved }
}
