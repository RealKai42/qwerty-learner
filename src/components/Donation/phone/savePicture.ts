/** Its browser does not open Alipay. */
export const isInWeChat = /MicroMessenger/i.test(navigator.userAgent)

/** The browsers inside other apps do not download. */
const isInApp = isInWeChat || /\bQQ\/|Weibo|DingTalk|AlipayClient|aweme|NewsArticle|; wv\)/i.test(navigator.userAgent)
const isAndroid = /Android/i.test(navigator.userAgent)

/** Whether the way to the photos is the menu of an iPhone, with many other ways to go wrong. */
export const opensMenu = !isInApp && !isAndroid && typeof navigator.canShare === 'function'

/** Saves a picture to the phone. `press` means that only a long press on the picture can do it, and `closed` that the user did not want to. */
export async function savePicture(file: File): Promise<'saved' | 'press' | 'closed'> {
  if (isInApp) return 'press'
  try {
    if (isAndroid) {
      const { saveAs } = await import('file-saver')
      saveAs(file, file.name)
      return 'saved'
    }
    // An iPhone puts a download into its files. Its list of apps is the way to the photos.
    if (typeof navigator.canShare !== 'function' || !navigator.canShare({ files: [file] })) return 'press'
    await navigator.share({ files: [file] })
    return 'saved'
  } catch (error) {
    return (error as DOMException).name === 'AbortError' ? 'closed' : 'press'
  }
}
