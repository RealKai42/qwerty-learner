import { idDictionaryMap } from '@/resources/dictionary'

/** Whether a dictionary has whole sentences instead of words. */
export const isSentenceList = (dictId: string): boolean => idDictionaryMap[dictId]?.content === 'sentences'
