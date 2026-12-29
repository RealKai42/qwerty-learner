import { LANG_PRON_MAP } from '@/resources/soundResource'
import { phoneticConfigAtom, pronunciationConfigAtom } from '@/store'
import { PRONUNCIATION_PHONETIC_MAP } from '@/typings'
import { useAtom, useSetAtom } from 'jotai'
import { useEffect, useRef } from 'react'

const { pronunciation: ACCENTS, defaultPronIndex } = LANG_PRON_MAP.en

/** The cards are English, also for who practices another language. That one gets its sounds back afterwards. */
export function useEnglishAccent() {
  const [{ type, name }, setPronunciationConfig] = useAtom(pronunciationConfigAtom)
  const setPhoneticConfig = useSetAtom(phoneticConfigAtom)
  const otherRef = useRef<{ type: typeof type; name: string }>()

  useEffect(() => {
    if (ACCENTS.some(({ pron }) => pron === type)) return
    otherRef.current = { type, name }
    const { pron, name: accent } = ACCENTS[defaultPronIndex]
    setPronunciationConfig((old) => ({ ...old, type: pron, name: accent }))
  }, [name, setPronunciationConfig, type])
  useEffect(
    () => () => {
      const other = otherRef.current
      otherRef.current = undefined
      if (other) setPronunciationConfig((old) => ({ ...old, ...other }))
    },
    [setPronunciationConfig],
  )

  useEffect(() => {
    const phoneticType = PRONUNCIATION_PHONETIC_MAP[type]
    if (phoneticType) setPhoneticConfig((old) => ({ ...old, type: phoneticType }))
  }, [type, setPhoneticConfig])
}
