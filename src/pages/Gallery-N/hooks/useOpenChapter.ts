import type { DictPlace } from '@/store/dictPlaceAtom'
import { openChapterAtom } from '@/store/dictPlaceAtom'
import { useSetAtom } from 'jotai'
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

/** Opens a chapter on the practice page. */
export default function useOpenChapter() {
  const openChapter = useSetAtom(openChapterAtom)
  const navigate = useNavigate()

  return useCallback(
    (dictId: string, { chapter, progress }: DictPlace) => {
      openChapter({ dictId, chapter, progress })
      navigate('/')
    },
    [navigate, openChapter],
  )
}
