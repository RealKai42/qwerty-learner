import { isPhone } from './useIsPhone'
import { KEY_SOUND_URL_PREFIX, SOUND_URL_PREFIX, keySoundResources } from '@/resources/soundResource'
import { hintSoundsConfigAtom, keySoundsConfigAtom } from '@/store'
import noop from '@/utils/noop'
import { reopenHowlerSound } from '@/utils/sounds/howlerSound'
import { loadPhoneSound, playPhoneSound } from '@/utils/sounds/phoneSounds'
import { useAtomValue, useSetAtom } from 'jotai'
import { useCallback, useEffect, useState } from 'react'
import useSound from 'use-sound'

export type PlayFunction = () => void

function useComputerSound(url: string, volume: number): PlayFunction {
  const [play] = useSound(url, { volume, interrupt: true })
  return play
}

function usePhoneSound(url: string, volume: number): PlayFunction {
  useEffect(() => {
    loadPhoneSound(url).catch(() => undefined)
  }, [url])
  return useCallback(() => playPhoneSound(url, volume), [url, volume])
}

export default function useKeySound(): [PlayFunction, PlayFunction, PlayFunction] {
  const { isOpen: isKeyOpen, isOpenClickSound, volume: keyVolume, resource: keyResource } = useAtomValue(keySoundsConfigAtom)
  const setKeySoundsConfig = useSetAtom(keySoundsConfigAtom)
  const {
    isOpen: isHintOpen,
    isOpenWrongSound,
    isOpenCorrectSound,
    volume: hintVolume,
    wrongResource,
    correctResource,
  } = useAtomValue(hintSoundsConfigAtom)
  const [keySoundUrl, setKeySoundUrl] = useState(`${KEY_SOUND_URL_PREFIX}${keyResource.filename}`)

  useEffect(() => {
    if (!keySoundResources.some((item) => item.filename === keyResource.filename && item.key === keyResource.key)) {
      const defaultKeySoundResource = keySoundResources.find((item) => item.key === 'Default') || keySoundResources[0]

      setKeySoundUrl(`${KEY_SOUND_URL_PREFIX}${defaultKeySoundResource.filename}`)
      setKeySoundsConfig((prev) => ({ ...prev, resource: defaultKeySoundResource }))
    }
  }, [keyResource, setKeySoundsConfig])

  // The pages of a phone and of a computer do not share a component that types, so this never changes.
  const [useOneSound] = useState(() => {
    if (isPhone()) return usePhoneSound
    reopenHowlerSound()
    return useComputerSound
  })
  const playClickSound = useOneSound(keySoundUrl, keyVolume)
  const playWrongSound = useOneSound(`${SOUND_URL_PREFIX}${wrongResource.filename}`, hintVolume)
  const playCorrectSound = useOneSound(`${SOUND_URL_PREFIX}${correctResource.filename}`, hintVolume)

  return [
    isKeyOpen && isOpenClickSound ? playClickSound : noop,
    isHintOpen && isOpenWrongSound ? playWrongSound : noop,
    isHintOpen && isOpenCorrectSound ? playCorrectSound : noop,
  ]
}
