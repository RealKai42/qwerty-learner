/** The parts of a text, each with the comma at its end, for lines that do not break within a phrase. */
export const getPhrases = (text: string): string[] => text.match(/[^，]+，?|，/g) ?? []
