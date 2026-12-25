import type { PosterKind } from './posters'
import { createContext, useContext } from 'react'

type Share = {
  /** The pictures that the data is enough for. */
  kinds: Set<PosterKind>
  /** `dictId` chooses the dictionary of its picture. */
  open: (kind: PosterKind, dictId?: string) => void
}

export const ShareContext = createContext<Share>({ kinds: new Set(), open: () => undefined })
export const useShare = () => useContext(ShareContext)
