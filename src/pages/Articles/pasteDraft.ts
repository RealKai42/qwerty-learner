import { toArticleName } from './article'
import type { CleanText } from './cleanText'
import { cleanText } from './cleanText'
import { findClutter, parseDraft, toDraft } from './draft'
import { safeStorage } from '@/utils/safeStorage'
import { tabStorage } from '@/utils/tabStorage'

/** A text on the way to an article: pasted and maybe changed, but not started. */
export type PasteDraft = {
  name: string
  text: string
  /** The text as it was pasted. Missing when it was typed by hand or is too long to keep. */
  original?: string
  /** Without the rows of a pasted text, so that the sentences have to be found. */
  isTypedByHand?: boolean
} & Pick<CleanText, 'removed' | 'isCode' | 'isCut'>

export const EMPTY_DRAFT: PasteDraft = { name: '', text: '', removed: {}, isCode: false, isCut: false, isTypedByHand: true }

const KEY = 'articlePaste'
/** Before the dialog, the text of the box on the page was here as it was typed. */
const OLD_KEY = 'articleDraft'
/** A longer text would leave no space for the settings. It stays as long as the page is open. */
const MAX_LENGTH = 200_000

let current: PasteDraft | undefined

export function readPasteDraft(): PasteDraft | undefined {
  if (current) return current
  try {
    const saved = JSON.parse(safeStorage.getItem(KEY) ?? 'null')
    if (typeof saved?.text === 'string' && saved.text.trim()) current = { ...EMPTY_DRAFT, isTypedByHand: undefined, ...saved }
  } catch {
    // It was not written by this version.
  }
  if (!current) savePasteDraft(readOldDraft())
  return current
}

function readOldDraft(): PasteDraft | undefined {
  const text = safeStorage.getItem(OLD_KEY)
  if (!text?.trim()) return undefined
  const draft = toPasteDraft(text)
  // Without any English, the user finds it as it was.
  return draft.text ? draft : { ...EMPTY_DRAFT, text }
}

export function savePasteDraft(draft: PasteDraft | undefined) {
  current = draft?.text.trim() ? draft : undefined
  safeStorage.removeItem(OLD_KEY)
  if (!current) return safeStorage.removeItem(KEY)
  const { original, ...rest } = current
  if (rest.text.length > MAX_LENGTH) return safeStorage.removeItem(KEY)
  safeStorage.setItem(KEY, JSON.stringify(rest.text.length + (original?.length ?? 0) > MAX_LENGTH ? rest : current))
}

export function toPasteDraft(input: string): PasteDraft {
  const { lines, removed, isCode, isCut } = cleanText(input)
  return { name: '', text: toDraft(lines), original: input, removed, isCode, isCut }
}

/** The name of a text that the user gave no name: its first words, but not those of a menu. */
export function findOwnName({ text, isTypedByHand, isCode }: PasteDraft, parsed = parseDraft(text, isTypedByHand)) {
  const { rows, lines } = parsed
  if (lines.length === 0) return ''
  const clutter = isCode ? undefined : findClutter(text)
  const first = rows.find(({ number }, index) => number !== undefined && !clutter?.has(index))
  return toArticleName(first?.number ? [lines[first.number - 1]] : lines)
}

const EDIT_KEY = 'articleEdits'
/** Before the dialog, the only text that was being changed was here, without a name. */
const OLD_EDIT_KEY = 'articleEdit'
/** Without a name, it is the one of the article. */
type EditDraft = { name?: string; text: string }
let edits: Record<string, EditDraft> | undefined

function readEdits(): Record<string, EditDraft> {
  if (edits) return edits
  edits = {}
  try {
    const saved: unknown = JSON.parse(safeStorage.getItem(EDIT_KEY) ?? 'null')
    if (typeof saved === 'object' && saved !== null)
      Object.entries(saved).forEach(([id, draft]) => {
        if (edits && typeof draft?.text === 'string' && ['string', 'undefined'].includes(typeof draft.name))
          edits[id] = { name: draft.name, text: draft.text }
      })
  } catch {
    // It was not written by this version.
  }
  const old = tabStorage.read<{ id?: unknown; text?: unknown }>(OLD_EDIT_KEY)
  if (typeof old?.id === 'string' && typeof old.text === 'string' && !edits[old.id]) edits[old.id] = { text: old.text }
  return edits
}

/** The changes of a saved article that are not saved yet. */
export const readEditDraft = (id: string): EditDraft | undefined => readEdits()[id]

export function saveEditDraft(id: string, draft: EditDraft | undefined) {
  const { [id]: old, ...others } = readEdits()
  if (!old && !draft) return
  tabStorage.write(OLD_EDIT_KEY, undefined)
  edits = draft ? { ...others, [id]: { name: draft.name, text: draft.text } } : others
  // The latest ones are at the end. They stay as long as there is space.
  let length = 0
  const kept = Object.entries(edits)
    .reverse()
    .filter(([, { text }]) => (length += text.length) <= MAX_LENGTH)
    .reverse()
  if (kept.length === 0) return safeStorage.removeItem(EDIT_KEY)
  safeStorage.setItem(EDIT_KEY, JSON.stringify(Object.fromEntries(kept)))
}
