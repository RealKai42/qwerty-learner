import atomForConfig from './atomForConfig'
import type { SentenceMode } from '@/utils/db/sentences'

/** From easy to hard. */
export const ARTICLE_MODES: SentenceMode[] = ['copy', 'cloze', 'translation', 'dictation']

/** Reading aloud and what counts as a mistake are the same as for the sentences. */
export const articleConfigAtom = atomForConfig('articleConfig', {
  mode: 'copy' as SentenceMode,
  isTranslationShown: true,
})
