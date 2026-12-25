let shownChapter: string | undefined

/** Remembers the chapter on show, and tells whether the user came to it from another one, not from a refresh or another page. */
export function showChapter(key: string): boolean {
  const isFromOther = shownChapter !== undefined && shownChapter !== key
  shownChapter = key
  return isFromOther
}

/** The user chooses a chapter in the gallery, which can be the one that was on show. */
export function chooseShownChapter() {
  shownChapter = ''
}
