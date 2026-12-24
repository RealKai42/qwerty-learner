import logo from '@/assets/logo.svg'
import type { PropsWithChildren, ReactNode } from 'react'
import type React from 'react'
import { NavLink } from 'react-router-dom'

const BRAND = 'flex shrink-0 items-center gap-2.5 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400'

type HeaderProps = PropsWithChildren<{
  /** Gets the look and the content of the name, for a page where the name is more than a link to the practice. */
  renderBrand?: (className: string, content: ReactNode) => ReactNode
}>

const Header: React.FC<HeaderProps> = ({ renderBrand, children }) => {
  const brand = (
    <>
      <img src={logo} className="h-7 w-7" alt="" />
      {/* The pages to practice on have more in the header. */}
      <span
        className={`hidden whitespace-nowrap text-[15px] font-semibold text-gray-900 dark:text-gray-100 ${
          renderBrand ? 'xl:block' : 'lg:block'
        }`}
      >
        Qwerty Learner
      </span>
    </>
  )

  return (
    <header className="z-20 flex h-14 w-full shrink-0 items-center gap-2 px-4 md:gap-3 lg:px-6">
      <h1 className="flex shrink-0">
        {renderBrand ? (
          renderBrand(BRAND, brand)
        ) : (
          <NavLink className={`no-underline ${BRAND}`} to="https://qwerty.kaiyi.cool/" aria-label="Qwerty Learner">
            {brand}
          </NavLink>
        )}
      </h1>
      <nav className="flex min-w-0 flex-1 items-center">{children}</nav>
    </header>
  )
}

export default Header
