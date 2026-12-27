/** The address of the home page with ?support or ?support=50: the amounts of the introduction, and the link that a phone gives to a computer. */
const readSupport = () => new URLSearchParams(window.location.search).get('support')

export const isSupportLink = () => readSupport() !== null

/** The amount as the address spells it. */
export const getAskedAmount = readSupport

/** Whether an amount of the introduction led here. The address says it, because an iPhone opens a new tab without a referrer. */
export const isFromIntroduction = () => new URLSearchParams(window.location.search).get('from') === 'about'
