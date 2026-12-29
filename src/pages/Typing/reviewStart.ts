/** For this long, a wrong letter still belongs to the word before the review, in milliseconds. */
const RUN_ON_TIME = 400

let startedAt = -Infinity

export const noteReviewStart = () => (startedAt = performance.now())

/** Whether the hand may still type the last word of the chapter. */
export const isReviewJustStarted = () => performance.now() - startedAt < RUN_ON_TIME
