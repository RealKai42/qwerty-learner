/**
 * An answer of the site can come between a letter in a field and its input event. What is drawn right then puts the old text
 * back, and React never hears of the letter. In a task of its own, the answer waits until the event is over.
 */
export const nextTask = () => new Promise<void>((resolve) => window.setTimeout(resolve))
