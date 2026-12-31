import { getCharacter } from '@/pages/Sentence/keys'

/** The typing is there long before this. In milliseconds. */
const MAX_TIME = 3000

let held: string[] = []
let release: (() => void) | undefined

/** Keeps what is typed from the first letter on, until the page that types is there. */
export function holdKeys(first: string) {
  release?.()
  held = [first]
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const character = getCharacter(event)
    if (!character) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (!event.repeat) held.push(character)
  }
  window.addEventListener('keydown', onKeyDown, true)
  const timer = window.setTimeout(() => takeKeys(), MAX_TIME)
  release = () => {
    window.removeEventListener('keydown', onKeyDown, true)
    window.clearTimeout(timer)
  }
}

export function takeKeys(): string[] {
  release?.()
  release = undefined
  const keys = held
  held = []
  return keys
}
