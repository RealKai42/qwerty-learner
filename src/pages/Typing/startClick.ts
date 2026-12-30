import type { MouseEvent } from 'react'

/** The hand goes from the mouse to the keys, and can push the pointer a little, in px. */
const MAX_PUSH = 24

let place: { x: number; y: number } | undefined

/** The practice was started with a click on the word. */
export const noteStartClick = ({ clientX, clientY }: MouseEvent) => (place = { x: clientX, y: clientY })

export const forgetStartClick = () => (place = undefined)

/** Whether the pointer only lies where the click left it. In dictation, that is no question for the answer. */
export const isLeftFromStart = ({ clientX, clientY }: MouseEvent) =>
  place !== undefined && Math.hypot(clientX - place.x, clientY - place.y) < MAX_PUSH
