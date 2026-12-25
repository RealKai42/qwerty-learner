/** A dictionary with more words opens and saves too slowly. Measured: 20,000 words are saved in 3 seconds. */
export const MAX_WORDS = 20000
/** Far above 20,000 lines of notes, far below what would stall the page. */
export const MAX_FILE_BYTES = 5 * 1024 * 1024
