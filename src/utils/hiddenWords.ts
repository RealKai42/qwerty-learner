/** Words that say little about a sentence. */
const COMMON_WORDS = new Set(
  (
    'the and but for nor yet you your yours our ours his her hers its their theirs they them she him who whom whose ' +
    'what which when where why how this that these those there here with from into onto over under about after before ' +
    'than then are was were been being has have had having does did doing done can could will would shall should may ' +
    'might must not all any some each both few more most other such only own same too very just also let ' +
    "i'm i've i'll i'd you're you've you'll you'd we're we've we'll we'd they're they've it's that's there's here's " +
    "what's let's he's she's don't doesn't didn't isn't aren't wasn't weren't can't couldn't won't wouldn't " +
    "shouldn't haven't hasn't hadn't"
  ).split(' '),
)

/** At most so many words of a sentence are hidden. */
const MAX_HIDDEN = 3

/**
 * The words to hide in a sentence of a list, in lower case and without the punctuation around them, as SentenceTyper
 * compares them. About one word in four, the longest first, and always the same ones for the same sentence.
 */
export function pickHiddenWords(sentence: string): string[] {
  const words = sentence
    .split(/\s+/)
    .map((part) => part.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ''))
    .filter((word) => /[a-z]/.test(word))
  const telling = words.filter((word) => word.length > 2 && !COMMON_WORDS.has(word))
  const candidates = Array.from(new Set(telling.length > 0 ? telling : words))
  const count = Math.min(Math.max(Math.round(words.length / 4), 1), MAX_HIDDEN)
  // The sort is stable, so of two words of the same length, the earlier one comes first.
  return candidates.sort((a, b) => b.length - a.length).slice(0, count)
}
