import { useGalleryState } from '@/hooks/useBackToPractice'
import { useNavigate } from 'react-router-dom'

/** Opens the gallery to choose another dictionary. It leads back here. */
export function useOpenGallery() {
  const navigate = useNavigate()
  const galleryState = useGalleryState()
  return () => navigate('/gallery', { state: galleryState })
}
