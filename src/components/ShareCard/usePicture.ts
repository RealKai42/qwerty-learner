import type { Card } from './layout'
import type { Assets } from './paint'
import { SAVED_SCALE, paintCard, toBlob } from './paint'
import { recordShareAction } from '@/utils'
import { useCallback, useEffect, useState } from 'react'

/** How long the button says that the picture was copied, in milliseconds. */
const COPIED_TIME = 2000

const canCopy = () => typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard?.write === 'function'

type PictureProps = {
  /** Missing while something is still loading. */
  card: Card | undefined
  assets: Assets | undefined
  getFileName: () => string
  /** What the statistics of the site call the picture. */
  trackedStyle: string
  /** The user chose something that is still loading. The picture on show is an older one. */
  isWaiting?: boolean
}

/** Paints a share picture as the file that is saved, so that the preview and the file cannot differ, and copies or saves it. */
export function usePicture({ card, assets, getFileName, trackedStyle, isWaiting = false }: PictureProps) {
  /** The picture on show. It stays until the next one is painted. */
  const [shown, setShown] = useState<{ url: string; blob: Blob; card: Card }>()
  const [hasPaintFailed, setHasPaintFailed] = useState(false)
  /** What to do as soon as the picture that the user chose is there. */
  const [queued, setQueued] = useState<'copy' | 'save'>()
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    if (!card || !assets) return
    let isCurrent = true
    setHasPaintFailed(false)
    const canvas = document.createElement('canvas')
    try {
      paintCard(canvas, card, assets, SAVED_SCALE)
    } catch {
      setHasPaintFailed(true)
      return
    }
    toBlob(canvas).then(
      (blob) => {
        if (!isCurrent) return
        setCopyState('idle')
        setShown({ url: URL.createObjectURL(blob), blob, card })
      },
      () => isCurrent && setHasPaintFailed(true),
    )
    return () => {
      isCurrent = false
    }
  }, [card, assets])

  const shownUrl = shown?.url
  useEffect(() => {
    if (!shownUrl) return
    return () => URL.revokeObjectURL(shownUrl)
  }, [shownUrl])

  useEffect(() => {
    if (copyState !== 'copied') return
    const timer = window.setTimeout(() => setCopyState('idle'), COPIED_TIME)
    return () => window.clearTimeout(timer)
  }, [copyState])

  /** Whether the picture on show is the one that the user chose, or stays because the other did not load. */
  const isReady = shown !== undefined && shown.card === card && !isWaiting

  const copy = useCallback(async () => {
    if (!shown) return
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': shown.blob })])
      setCopyState('copied')
      recordShareAction('copy', trackedStyle)
    } catch {
      setCopyState('failed')
    }
  }, [shown, trackedStyle])

  const save = useCallback(async () => {
    if (!shown) return
    const { saveAs } = await import('file-saver')
    saveAs(shown.blob, getFileName())
    recordShareAction('download', trackedStyle)
  }, [shown, getFileName, trackedStyle])

  useEffect(() => {
    if (!queued || !isReady) return
    setQueued(undefined)
    if (queued === 'copy') copy()
    else save()
  }, [queued, isReady, copy, save])
  /** An early press waits, so that it never takes the picture before. The browsers want the copying in the click itself. */
  const press = (action: 'copy' | 'save') => {
    if (!isReady) return shown && setQueued(action)
    return action === 'copy' ? copy() : save()
  }

  return { shown, isReady, hasPaintFailed, copyState, hasCopy: canCopy(), press }
}
