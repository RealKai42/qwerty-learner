/** Its browser does not open Alipay. */
export const isInWeChat = /MicroMessenger/i.test(navigator.userAgent)

/** The browsers inside other apps do not download. */
export const isInApp = isInWeChat || /\bQQ\/|Weibo|DingTalk|AlipayClient|aweme|NewsArticle|; wv\)/i.test(navigator.userAgent)
/** It puts a download into its files. Its list of apps is the way to the photos. */
export const isIPhone = /iPhone|iPod/.test(navigator.userAgent)
const isAndroid = /Android/i.test(navigator.userAgent)

/** Whether the way to the photos is the menu of an iPhone, with many other ways to go wrong. */
export const opensMenu = !isInApp && !isAndroid && typeof navigator.canShare === 'function'

/** No finger closes the menu so soon after it came, in milliseconds. Some browsers inside other apps say so without a menu. */
const MIN_OPEN_TIME = 500

/** The list of apps can take this long to come up, in milliseconds. Another tap in the meantime is not a problem. */
const OPENING_TIME = 3000

let lastShareAt = -Infinity

/** Hands a picture to the apps of the phone. `late` means that too much time has passed since the tap, so it takes another one. */
export async function sharePicture(file: File): Promise<'shared' | 'closed' | 'late' | 'failed'> {
  const startedAt = performance.now()
  const isOpening = startedAt - lastShareAt < OPENING_TIME
  lastShareAt = startedAt
  try {
    await navigator.share({ files: [file] })
    return 'shared'
  } catch (error) {
    const { name } = error as DOMException
    if (name === 'NotAllowedError') return 'late'
    if (name === 'InvalidStateError' && isOpening) return 'closed'
    return name === 'AbortError' && performance.now() - startedAt > MIN_OPEN_TIME ? 'closed' : 'failed'
  }
}

/** Saves a picture to the phone. `press` means that only a long press on the picture can do it, and `closed` that the user did not want to. */
export async function savePicture(file: File): Promise<'saved' | 'press' | 'closed'> {
  if (isInApp) return 'press'
  try {
    if (isAndroid) {
      const { saveAs } = await import('file-saver')
      saveAs(file, file.name)
      return 'saved'
    }
    if (typeof navigator.canShare !== 'function' || !navigator.canShare({ files: [file] })) return 'press'
    const result = await sharePicture(file)
    return result === 'shared' ? 'saved' : result === 'closed' ? 'closed' : 'press'
  } catch {
    return 'press'
  }
}
