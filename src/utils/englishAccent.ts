/** How English sounds. The setting is the one of the language in practice, which may be another one. */
export const toEnglishAccent = (type: string): 'us' | 'uk' => (type === 'uk' ? 'uk' : 'us')
