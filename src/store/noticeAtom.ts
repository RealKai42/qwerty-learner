import { atom, getDefaultStore } from 'jotai'

/** A short message over any page. Every message is an object of its own, so that the same text shows again. */
export const noticeAtom = atom<{ text: string } | null>(null)

/** Says that something has failed. Unlike `alert`, it stops neither the page nor the typing. */
export const showNotice = (text: string) => getDefaultStore().set(noticeAtom, { text })
