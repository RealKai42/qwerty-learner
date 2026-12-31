import type { Place } from './analyse'

/* A dictionary has all meanings of a word. The one that fits the sentence should be the first. */

type Part = 'verb' | 'noun' | 'adjective' | 'adverb'

const PARTS: Record<Part, RegExp> = {
  verb: /^(?:\w+\.\s*&\s*)?(v|vt|vi|aux|phr\.? ?v)\b/i,
  noun: /^(?:\w+\.\s*&\s*)?(n|pl)\b/i,
  adjective: /^(?:\w+\.\s*&\s*)?(adj|a)\b/i,
  adverb: /^(?:\w+\.\s*&\s*)?(adv|ad)\b/i,
}
const DETERMINER = /^(the|a|an|this|that|these|those|my|your|his|her|its|our|their|some|any|no|every|each|whose|of|\w+'s)$/
const BEFORE_VERB =
  /^(to|will|would|can|could|may|might|must|shall|should|not|don't|didn't|doesn't|cannot|i|you|we|they|he|she|it|who|n't)$/
const BEFORE_ADJECTIVE = /^(is|was|are|were|be|been|being|am|very|so|too|more|most|quite|as|seem|seems|seemed|looked|felt|became)$/
const NOT_NOUN =
  /^(of|in|on|at|to|for|with|and|or|but|is|was|are|were|had|has|have|that|which|who|from|by|as|he|she|it|they|i|you|we|the|a|an|his|her|their|into|upon|than|when|while|will|would|could|can|if)$/
const OBJECT = /^(the|a|an|this|that|his|her|its|their|my|your|our|him|them|it|me|us|you)$/

const PARTICLE = /^(out|up|off|away|down|over|into|through)$/
const PLURAL_BEFORE = /[a-z]s\s+$/i
const NOT_PLURAL =
  /(ss|us|is|'s)$|^(as|was|has|does|always|perhaps|sometimes|besides|towards|afterwards|across|yes|less|plus|its|ours|yours|theirs|hers|whereas|unless)$/
const AFTER_VERB = /^(in|on|at|to|over|into|under|across|through|along|around|above|below|behind|by|like|and|when|while|as|with|\w+ly)$/

const getWordBefore = (line: string, at: number) => /[a-z']+(?=[^a-z']*$)/.exec(line.slice(0, at).toLowerCase())?.[0] ?? ''

/** Guesses the part of speech from the words around it. */
export function guessPart(line: string, { at, text }: Pick<Place, 'at' | 'text'>): Part {
  const word = text.toLowerCase()
  const before = getWordBefore(line, at)
  const after = /^\s+([a-z']+)/.exec(line.slice(at + text.length).toLowerCase())?.[1] ?? ''
  if (/ly$/.test(word)) return 'adverb'
  if (/ed$/.test(word) && PARTICLE.test(after)) return 'verb'
  // "Seagulls glide over the pier."
  if (PLURAL_BEFORE.test(line.slice(0, at)) && !NOT_PLURAL.test(before) && !/(s|ed|ing)$/.test(word) && (!after || AFTER_VERB.test(after)))
    return 'verb'
  if (/(ed|ing)$/.test(word) && !DETERMINER.test(before)) return 'verb'
  if (BEFORE_VERB.test(before) && !/ing$/.test(word)) return 'verb'
  const isBeforeNoun = after !== '' && !NOT_NOUN.test(after)
  if (DETERMINER.test(before)) return isBeforeNoun ? 'adjective' : 'noun'
  if (BEFORE_ADJECTIVE.test(before)) return 'adjective'
  if (/s$/.test(word) && !/(ss|ous|us)$/.test(word)) return OBJECT.test(after) ? 'verb' : 'noun'
  return isBeforeNoun ? 'adjective' : 'noun'
}

/** Whether a verb has an object. */
function guessVerb(line: string, { at, text }: Pick<Place, 'at' | 'text'>): 'vt' | 'vi' | undefined {
  const rest = line.slice(at + text.length)
  if (/^(is|was|are|were|be|been|being)$/.test(getWordBefore(line, at)) && /ed$/i.test(text)) return 'vt'
  if (/^\s+(the|a|an|this|that|these|those|my|your|his|her|its|our|their|him|them|it|me|us|you)\b/i.test(rest)) return 'vt'
  const isAlone =
    /^\s*([.,;:!?"”)]|$)/.test(rest) ||
    /^\s+(and|or|but|on|in|into|at|to|with|past|from|out|up|down|over|through|across|off|away|about|around|along|toward|towards|like|under|by)\b/i.test(
      rest,
    )
  return isAlone ? 'vi' : undefined
}

/** Puts the meanings that fit the sentence first. All others stay in their order. */
export function orderMeanings(rows: string[], line: string, place: Pick<Place, 'at' | 'text'>): string[] {
  const part = PARTS[guessPart(line, place)]
  const verb = guessVerb(line, place)
  const rank = (row: string) => (part.test(row) ? 0 : 2) + (/^v[ti]\./.test(row) && !row.startsWith(`${verb}.`) ? 1 : 0)
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => rank(a.row) - rank(b.row) || a.index - b.index)
    .map(({ row }) => row)
}
