import { SITE_URL } from '@/components/CopyLink'

/** The introduction is a page of its own in public/about, outside of this app. It reads the language of the interface, and can change it. */
export const INTRODUCTION_URL = `${SITE_URL}about/`

/** Read at the start, because a sheet on a phone adds an entry of its own. A link that was opened in a new tab has nothing behind it. */
const hasPageBehind = window.history.length > 1

/** Whether a link of the introduction led to this address, and going back leads there again. */
export const isIntroductionBehind = () => hasPageBehind && document.referrer.startsWith(INTRODUCTION_URL)

export const openIntroduction = () => window.location.assign(INTRODUCTION_URL)
