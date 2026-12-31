/// <reference types="vite/client" />
declare const REACT_APP_DEPLOY_ENV: string
declare const LATEST_COMMIT_HASH: string
/** The last update with new dictionaries, and its place on the page of all updates. */
declare const NEW_DICTIONARIES: { count: number; place: string }
declare module 'react-app-polyfill/stable'
declare module 'regenerator-runtime/runtime'
/** The version in the names of the example files, and the English dictionaries without any example. */
declare const EXAMPLES: { version: string; without: string[] }
declare const WORD_NOTES: { version: string; without: string[] }
declare const WORD_SENSES: { version: string; without: string[] }
/** The version in the names of the files with the meanings of common words. */
declare const MEANINGS_VERSION: string
declare const WORD_LIBRARY_VERSION: string
/** The version in the names of the files that tell how difficult a word is. */
declare const STUDY_WORDS_VERSION: string
/** The version in the names of the files of the chapter texts, and the dictionaries with a text for a chapter. */
declare const CHAPTER_TEXTS: { version: string; dicts: string[] }
/** The version in the name of the file with the words of the articles. */
declare const ARTICLE_WORDS_VERSION: string
