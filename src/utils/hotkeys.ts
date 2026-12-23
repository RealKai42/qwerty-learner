import { CTRL } from '@/utils'

/** Practice page actions with a hotkey that the user can change. Enter and the result page keys are fixed. */
export const hotkeyActions = [
  { id: 'peek', name: '按住显示单词和释义', defaultHotkey: 'tab' },
  { id: 'pronounce', name: '播放发音', defaultHotkey: 'ctrl+j' },
  { id: 'toggleDictation', name: '开关默写模式', defaultHotkey: 'ctrl+v' },
  { id: 'toggleTranslation', name: '开关释义显示', defaultHotkey: 'ctrl+shift+v' },
  { id: 'prevWord', name: '上一个单词', defaultHotkey: 'ctrl+shift+arrowleft' },
  { id: 'nextWord', name: '下一个单词', defaultHotkey: 'ctrl+shift+arrowright' },
] as const

export type HotkeyAction = (typeof hotkeyActions)[number]['id']
/** An empty string means that the action has no hotkey. */
export type HotkeyConfig = Record<HotkeyAction, string>

export const defaultHotkeyConfig = Object.fromEntries(hotkeyActions.map(({ id, defaultHotkey }) => [id, defaultHotkey])) as HotkeyConfig

const MODIFIER_KEYS = ['Control', 'Shift', 'Alt', 'Meta', 'AltGraph', 'OS']
const keyNames: Record<string, string> = {
  shift: 'Shift',
  alt: 'Alt',
  meta: 'Meta',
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

export function formatHotkey(hotkey: string): string {
  if (!hotkey) return '未设置'
  // CTRL is read here, not at the top: the store loads this file before '@/utils' is ready.
  return hotkey
    .split('+')
    .map((key) => (key === 'ctrl' ? CTRL : keyNames[key]) ?? key[0].toUpperCase() + key.slice(1))
    .join(' + ')
}

/** Add the hotkey to a tooltip, or leave the tooltip alone when there is none. */
export function withHotkey(text: string, hotkey: string): string {
  return hotkey ? `${text}（${formatHotkey(hotkey)}）` : text
}

/** Read the hotkey from a key press. Returns null while only modifiers are down. */
export function readHotkey(event: KeyboardEvent): { hotkey: string } | { error: string } | null {
  if (MODIFIER_KEYS.includes(event.key) || event.isComposing || !event.code) return null

  const key = event.code.replace(/^(Key|Digit|Numpad(?=\d))/, '').toLowerCase()
  if (['enter', 'numpadenter', 'space', 'escape', 'backspace'].includes(key)) return { error: '这个按键有固定用途，请换一个' }

  // A character without Ctrl, Alt or Meta is typed into the word.
  const isCharacter = event.key.length === 1 || event.key === 'Dead'
  if (isCharacter && !event.ctrlKey && !event.altKey && !event.metaKey) return { error: '字母、数字和符号需要搭配 Ctrl、Alt 或 Meta' }

  const modifiers = [event.ctrlKey && 'ctrl', event.altKey && 'alt', event.shiftKey && 'shift', event.metaKey && 'meta'].filter(Boolean)
  return { hotkey: [...modifiers, key].join('+') }
}
