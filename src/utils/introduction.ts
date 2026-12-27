import { isFromIntroduction } from './supportLink'
import { tabStorage } from './tabStorage'
import { SITE_URL } from '@/components/CopyLink'

/** The introduction is a page of its own in public/about, outside of this app. It reads the language of the interface, and can change it. */
export const INTRODUCTION_URL = `${SITE_URL}about/`

/** Read at the start, because a sheet on a phone adds an entry of its own. A link that was opened in a new tab has nothing behind it. */
const hasPageBehind = window.history.length > 1

const OWN_TAB_KEY = 'hasOwnTab'

/** Whether a link of the introduction led to this address, and going back leads there again. */
export const isIntroductionBehind = () =>
  hasPageBehind && !tabStorage.read<boolean>(OWN_TAB_KEY) && document.referrer.startsWith(INTRODUCTION_URL)

// An amount that was opened in a tab of its own gives its place in the history to the introduction. In Safari, going back from the
// next amount then missed the introduction, and in the end led to an empty page. So such a tab never goes back.
if (isFromIntroduction() && !isIntroductionBehind()) tabStorage.write(OWN_TAB_KEY, true)

export const openIntroduction = () => window.location.assign(INTRODUCTION_URL)
