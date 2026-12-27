/** The address of the home page with ?support or ?support=50: the amounts of the introduction, and the link that a phone gives to a computer. */
const readSupport = () => new URLSearchParams(window.location.search).get('support')

export const isSupportLink = () => readSupport() !== null

/** The amount as the address spells it. */
export const getAskedAmount = readSupport
