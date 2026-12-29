import type { GivenAnswer } from './answers'
import { getCurrentName } from '@/utils/renamedWords'

/** Whether the user forgot each word, by its name now, on each day that it was on a card. One mistake is enough. */
export function readForgottenDays(answers: readonly GivenAnswer[]): Map<string, Map<number, boolean>> {
  const words = new Map<string, Map<number, boolean>>()
  answers.forEach(({ word: name, dict, day, isRecalled }) => {
    const word = getCurrentName(dict, name)
    const days = words.get(word) ?? new Map<number, boolean>()
    words.set(word, days.set(day, days.get(day) === true || !isRecalled))
  })
  return words
}
