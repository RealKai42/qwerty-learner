import { isPhone } from '@/hooks/useIsPhone'
import i18n from '@/i18n'
import { CTRL } from '@/utils'

/** Practice page actions with a hotkey that the user can change. Their names are in the translations. Enter and the result page keys are fixed. */
export const hotkeyActions = [
  { id: 'peek', defaultHotkey: 'tab' },
  { id: 'pronounce', defaultHotkey: 'ctrl+j' },
  { id: 'toggleWordBook', defaultHotkey: 'ctrl+b' },
  { id: 'toggleKnown', defaultHotkey: 'ctrl+k' },
  { id: 'toggleDictation', defaultHotkey: 'ctrl+v' },
  { id: 'toggleTranslation', defaultHotkey: 'ctrl+shift+v' },
  { id: 'prevWord', defaultHotkey: 'ctrl+shift+arrowleft' },
  { id: 'nextWord', defaultHotkey: 'ctrl+shift+arrowright' },
] as const

export type HotkeyAction = (typeof hotkeyActions)[number]['id']
/** An empty string means that the action has no hotkey. */
export type HotkeyConfig = Record<HotkeyAction, string>

export const defaultHotkeyConfig = Object.fromEntries(hotkeyActions.map(({ id, defaultHotkey }) => [id, defaultHotkey])) as HotkeyConfig

/** The defaults for the actions that a saved config does not have yet. A key that the user gave to another action stays there. */
export function defaultsBeside(saved: Partial<HotkeyConfig>): HotkeyConfig {
  const used = Object.values(saved)
  return Object.fromEntries(
    Object.entries(defaultHotkeyConfig).map(([id, hotkey]) => [id, !(id in saved) && used.includes(hotkey) ? '' : hotkey]),
  ) as HotkeyConfig
}

const MODIFIER_KEYS = ['Control', 'Shift', 'Alt', 'Meta', 'AltGraph', 'OS']
const keyNames: Record<string, string> = {
  shift: 'Shift',
  arrowleft: '←',
  arrowright: '→',
  arrowup: '↑',
  arrowdown: '↓',
  comma: ',',
  period: '.',
  slash: '/',
  semicolon: ';',
  quote: "'",
  bracketleft: '[',
  bracketright: ']',
  backslash: '\\',
  backquote: '`',
  minus: '-',
  equal: '=',
}

/** CTRL is read in a function, not at the top: the store loads this file before '@/utils' is ready. */
function modifierNames(): Record<string, string> {
  const isMac = CTRL === 'Control'
  return { ctrl: CTRL, alt: isMac ? 'Option' : 'Alt', meta: isMac ? 'Command' : 'Meta' }
}

export function formatHotkey(hotkey: string): string {
  if (!hotkey) return i18n.t('hotkeys.none')
  return hotkey
    .split('+')
    .map((key) => modifierNames()[key] ?? keyNames[key] ?? key[0].toUpperCase() + key.slice(1))
    .join(' + ')
}

/** Add the hotkey to a tooltip, or leave the tooltip alone when there is none, or no keyboard to press it on. */
export function withHotkey(text: string, hotkey: string): string {
  return hotkey && !isPhone() ? i18n.t('hotkeys.tooltip', { text, key: formatHotkey(hotkey) }) : text
}

/** Keys that browsers keep for tabs, reload and the address bar, or that would be missed if a page took them. */
const BROWSER_KEYS = ['w', 't', 'n', 'q', 'r', 'l']

const DIALOG = '[role="dialog"], [role="menu"], [role="listbox"]'

/** Page hotkeys must not act behind an open dialog, or take Tab, Space and Enter from it. */
export function isDialogOpen(): boolean {
  return document.querySelector(DIALOG) !== null
}

let keyOfDialog: KeyboardEvent | undefined
window.addEventListener('keydown', (event) => (keyOfDialog = isDialogOpen() ? event : undefined), true)

/** Whether a key was for a dialog, a menu or a list. The one that has just taken it can be gone already. */
export function isKeyTaken(event: KeyboardEvent): boolean {
  return event === keyOfDialog || isDialogOpen()
}

/** Enter belongs to the focused button or link, if there is one. */
export function isControlFocused(): boolean {
  return document.activeElement?.matches('button, a[href], input, textarea, select, [role="button"], [role="radio"]') ?? false
}

/** The controls that the user went to with Tab since the last click. */
let tabbedControls = new WeakSet<EventTarget>()
let isTabbing = false
window.addEventListener(
  'keydown',
  ({ key }) => {
    isTabbing = key === 'Tab'
  },
  true,
)
window.addEventListener('keyup', () => (isTabbing = false), true)
window.addEventListener(
  'pointerdown',
  () => {
    isTabbing = false
    tabbedControls = new WeakSet()
  },
  true,
)
window.addEventListener('focusin', ({ target }) => isTabbing && target && tabbedControls.add(target))
let lastLeft: { element: EventTarget | null; at: number } = { element: null, at: -Infinity }
window.addEventListener('focusout', ({ target }) => (lastLeft = { element: target, at: performance.now() }))

/** What gets the focus back when a dialog closes. Many buttons give up the focus as they open one. */
export function findOpener(): Element | null {
  const { activeElement: element } = document
  if (element && element !== document.body) return element
  const { element: left, at } = lastLeft
  return left instanceof Element && tabbedControls.has(left) && performance.now() - at < 200 ? left : null
}

/**
 * Whether the user went to a button or link with Tab. One that has the focus for another reason, such as the button of
 * a dialog that was just closed, must not take keys from the practice.
 */
export function isControlChosenByKeyboard(): boolean {
  return isControlFocused() && document.activeElement !== null && tabbedControls.has(document.activeElement)
}

/**
 * Takes the focus off a button that got it from a click or from a dialog that was closed, because it would take the
 * next Space from the word. Whoever goes there with Tab stays on it.
 */
export function blurUnlessTabbed(element: HTMLElement) {
  if (!isTabbing && !tabbedControls.has(element)) element.blur()
}

/**
 * For a closed menu. The focus goes back to its button for whoever came with Tab. Otherwise it stays off the button,
 * which would take the next Space from the word.
 */
export function returnFocusIfTabbed(event: Event, button: HTMLElement | null) {
  event.preventDefault()
  if (!button || !tabbedControls.has(button)) return
  // Something else that has opened keeps the focus, but not the dialog that the button is in.
  if (!isDialogOpen() || button.closest(DIALOG)) button.focus()
}

/** Whether the key presses the control that the user went to with the keyboard. Space does nothing on a link. */
export function isKeyForControl({ key }: KeyboardEvent): boolean {
  if (key !== 'Enter' && key !== ' ') return false
  return isControlChosenByKeyboard() && !(key === ' ' && document.activeElement?.matches('a'))
}

/** Typing goes to the practice. A button that keeps the focus would take Space, Enter and Tab from it. */
export function leaveControl() {
  const element = document.activeElement
  if (element instanceof HTMLElement && element.matches('button, a[href], [role="button"]')) element.blur()
}

/** Read the hotkey from a key press. Returns null while only modifiers are down. */
export function readHotkey(event: KeyboardEvent): { hotkey: string } | { error: string } | null {
  if (MODIFIER_KEYS.includes(event.key) || event.isComposing || !event.code) return null

  const key = event.code.replace(/^(Key|Digit|Numpad(?=\d))/, '').toLowerCase()
  if (['enter', 'numpadenter', 'space', 'escape', 'backspace'].includes(key)) return { error: i18n.t('hotkeys.error.fixed') }

  // A character without Ctrl, Alt or Meta is typed into the word.
  const isCharacter = event.key.length === 1 || event.key === 'Dead'
  if (isCharacter && !event.ctrlKey && !event.altKey && !event.metaKey) {
    const { ctrl, alt, meta } = modifierNames()
    return { error: i18n.t('hotkeys.error.needsModifier', { ctrl, alt, meta }) }
  }

  if (key === 'f5' || ((event.ctrlKey || event.metaKey) && BROWSER_KEYS.includes(key))) return { error: i18n.t('hotkeys.error.browser') }

  const modifiers = [event.ctrlKey && 'ctrl', event.altKey && 'alt', event.shiftKey && 'shift', event.metaKey && 'meta'].filter(Boolean)
  return { hotkey: [...modifiers, key].join('+') }
}
