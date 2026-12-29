import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const SITE = 'https://qwerty.kaiyi.cool/'
/** The pages that a search engine keeps under an address of their own, see `APP_PAGES` in scripts/searchPages.js. */
const OWN_ADDRESS = /^\/(gallery|articles)\/?$/

/** Tells search engines which page this is. The file that came first says it for its own address only. */
export default function CanonicalAddress() {
  const { pathname } = useLocation()
  useEffect(() => {
    const address = SITE + (OWN_ADDRESS.exec(pathname)?.[1] ?? '')
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', address)
  }, [pathname])
  return null
}
