import type { Card } from './layout'
import type { Assets } from './paint'
import { SAVED_SCALE, paintCard, toBlob } from './paint'
import { recordShareAction } from '@/utils'
import { isIPhone, isInApp, sharePicture } from '@/utils/savePicture'
import { toDataUrl } from '@/utils/toDataUrl'
import { useCallback, useEffect, useState } from 'react'

/** How long the button says that the picture was copied, in milliseconds. */
const COPIED_TIME = 2000

type Action = 'copy' | 'save' | 'share'

const canShareFile = (file: File) => typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })
/** Whether the phone can hand a picture to its apps. */
export const canSharePicture = () => canShareFile(new File([], 'picture.png', { type: 'image/png' }))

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
  /** The browsers inside other apps cannot download. A long press saves the picture there, but only one with its data in the address. */
  isPhone?: boolean
}

/** Paints a share picture as the file that is saved, so that the preview and the file cannot differ, and copies or saves it. */
export function usePicture({ card, assets, getFileName, trackedStyle, isWaiting = false, isPhone = false }: PictureProps) {
  /** The picture on show. It stays until the next one is painted. */
  const [shown, setShown] = useState<{ url: string; blob: Blob; card: Card }>()
  const [hasPaintFailed, setHasPaintFailed] = useState(false)
  /** What to do as soon as the picture that the user chose is there. */
  const [queued, setQueued] = useState<Action>()
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  /** What a phone asks for when the button did not do it: another tap, or a long press on the picture. */
  const [help, setHelp] = useState<'again' | 'press'>()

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
      async (blob) => {
        if (!isCurrent) return
        setCopyState('idle')
        setHelp(undefined)
        const url = isPhone ? await toDataUrl(blob) : URL.createObjectURL(blob)
        if (isCurrent) setShown({ url, blob, card })
      },
      () => isCurrent && setHasPaintFailed(true),
    )
    return () => {
      isCurrent = false
    }
  }, [card, assets, isPhone])

  const shownUrl = shown?.url
  useEffect(() => {
    if (!shownUrl?.startsWith('blob:')) return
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
    if (isPhone && (isInApp || isIPhone)) return setHelp('press')
    const { saveAs } = await import('file-saver')
    saveAs(shown.blob, getFileName())
    recordShareAction('download', trackedStyle)
  }, [shown, getFileName, trackedStyle, isPhone])

  const share = useCallback(
    async (hasWaited: boolean) => {
      if (!shown) return
      const file = new File([shown.blob], getFileName(), { type: 'image/png' })
      setHelp(undefined)
      if (!canShareFile(file)) return save()
      const result = await sharePicture(file)
      if (result === 'shared') {
        setHelp(undefined)
        recordShareAction('share', trackedStyle)
      }
      // A tap that did not have to wait is as new as the next one would be.
      if (result === 'late') setHelp(hasWaited ? 'again' : 'press')
      if (result === 'failed') await save()
    },
    [shown, getFileName, trackedStyle, save],
  )

  const run = useCallback(
    (action: Action, hasWaited = false) => ({ copy, save, share: () => share(hasWaited) })[action](),
    [copy, save, share],
  )

  useEffect(() => {
    if (!queued || !isReady) return
    setQueued(undefined)
    run(queued, true)
  }, [queued, isReady, run])
  /** An early press waits, so that it never takes the picture before. The browsers want the copying in the click itself. */
  const press = (action: Action) => {
    // Before the first picture is there, nobody can see what would be copied.
    if (!isReady) return (shown || isPhone) && setQueued(action)
    return run(action)
  }

  return { shown, isReady, isQueued: queued !== undefined, hasPaintFailed, copyState, help, hasCopy: canCopy(), press }
}
