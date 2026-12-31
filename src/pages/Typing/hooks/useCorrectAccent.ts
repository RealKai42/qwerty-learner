import { LANG_PRON_MAP } from '@/resources/soundResource'
import { currentDictInfoAtom, phoneticConfigAtom, pronunciationConfigAtom } from '@/store'
import { PRONUNCIATION_PHONETIC_MAP } from '@/typings'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useEffect } from 'react'

/** Keeps the accent one that the language of the dictionary has, and the phonetic the one of the accent. */
export function useCorrectAccent() {
  const { language, defaultPronIndex, accent } = useAtomValue(currentDictInfoAtom)
  const [{ type }, setPronunciationConfig] = useAtom(pronunciationConfigAtom)
  const setPhoneticConfig = useSetAtom(phoneticConfigAtom)

  useEffect(() => {
    const { pronunciation, defaultPronIndex: defaultIndex } = LANG_PRON_MAP[language]
    if (accent) {
      if (type !== accent) setPronunciationConfig((old) => ({ ...old, type: accent, name: accent }))
      return
    }
    if (pronunciation.some(({ pron }) => pron === type)) return
    const { pron, name } = pronunciation[defaultPronIndex || defaultIndex]
    // only change the type and name, keep the isOpen state
    setPronunciationConfig((old) => ({ ...old, type: pron, name }))
  }, [accent, defaultPronIndex, language, setPronunciationConfig, type])

  useEffect(() => {
    const phoneticType = PRONUNCIATION_PHONETIC_MAP[type]
    if (phoneticType) setPhoneticConfig((old) => ({ ...old, type: phoneticType }))
  }, [type, setPhoneticConfig])
}
