import type { PageLocationState } from '@/hooks/useBackToPractice'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

/** Opens the gallery to choose another dictionary. It leads back here. */
export function useOpenGallery() {
  const navigate = useNavigate()
  const { from, depth } = useNextPageState()
  return useCallback(() => {
    navigate('/gallery', { state: { from, depth, cardsDepth: 1 } satisfies PageLocationState })
  }, [depth, from, navigate])
}
