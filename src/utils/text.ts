// Smart quotes from an IME or the OS. Words in this app use straight quotes.
export function straightenQuotes(value: string): string {
  return value.replace(/[\u2018\u2019\u201a\u201b]/g, "'").replace(/[\u201c\u201d\u201e\u201f]/g, '"')
}

// English keyboards have no key for é or ñ, so "e" completes café. Typing the accented letter works too.
// Russian й is a letter of its own, with its own key, while ё is often written as е.
export function withoutAccent(value: string): string {
  return value.normalize('NFC').replace(/[^йЙ]+/g, (part) => part.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
}
