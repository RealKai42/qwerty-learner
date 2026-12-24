/** How long the values of one change in another tab take to arrive, in milliseconds. They come one by one. */
export const OTHER_TAB_DELAY = 1000

let changedAt = -Infinity

window.addEventListener('storage', ({ key }) => {
  if (key === 'currentDict' || key === 'currentChapter') changedAt = performance.now()
})

/** Whether another tab has just opened a chapter. The dictionary and the chapter may not fit each other yet. */
export function isOtherTabOpeningChapter(): boolean {
  return performance.now() - changedAt < OTHER_TAB_DELAY
}
