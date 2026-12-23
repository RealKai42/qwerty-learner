import type { ComponentType } from 'react'
import { lazy, useState } from 'react'

type PageModule = { default: ComponentType }

/** A page whose files are downloaded on the first visit, or before it with `preload`. */
export function lazyPage(load: () => Promise<PageModule>) {
  let loaded: ComponentType | undefined
  const loadPage = async () => {
    const page = await load()
    loaded = page.default
    return page
  }
  const LazyPage = lazy(loadPage)

  function Page() {
    // React.lazy shows the loading screen for a moment even when the files are there. A loaded page opens at once instead.
    // The choice is kept, because another component would drop the state of an open page.
    const [Component] = useState(() => loaded ?? LazyPage)
    return <Component />
  }

  return Object.assign(Page, { preload: loadPage })
}
