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

/** Add the hotkey to a tooltip, or leave the tooltip alone when there is none. */
export function withHotkey(text: string, hotkey: string): string {
  return hotkey ? i18n.t('hotkeys.tooltip', { text, key: formatHotkey(hotkey) }) : text
}

/** Keys that browsers keep for tabs, reload and the address bar, or that would be missed if a page took them. */
const BROWSER_KEYS = ['w', 't', 'n', 'q', 'r', 'l']

/** Page hotkeys must not act behind an open dialog, or take Tab, Space and Enter from it. */
export function isDialogOpen(): boolean {
  return document.querySelector('[role="dialog"], [role="menu"], [role="listbox"]') !== null
}

/** Enter belongs to the focused button or link, if there is one. */
export function isControlFocused(): boolean {
  return document.activeElement?.matches('button, a[href], input, textarea, select, [role="button"], [role="radio"]') ?? false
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
