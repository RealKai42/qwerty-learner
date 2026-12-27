import type { PointerEvent } from 'react'

/** For `onPointerMove` of an element with the class `spotlight`. */
export function followPointer({ currentTarget, clientX, clientY }: PointerEvent<HTMLElement>) {
  const { left, top } = currentTarget.getBoundingClientRect()
  currentTarget.style.setProperty('--spotlight-x', `${clientX - left}px`)
  currentTarget.style.setProperty('--spotlight-y', `${clientY - top}px`)
}
