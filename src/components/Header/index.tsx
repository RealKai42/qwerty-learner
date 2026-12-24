import logo from '@/assets/logo.svg'
import { TEXT_LINK } from '@/components/ui/styles'
import type { PropsWithChildren } from 'react'
import type React from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router-dom'

const Header: React.FC<PropsWithChildren> = ({ children }) => {
  const { t } = useTranslation()
  return (
    <header className="z-20 flex h-14 w-full shrink-0 items-center gap-3 px-4 lg:px-6">
      <NavLink
        className="flex shrink-0 items-center gap-2.5 rounded-md no-underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        to="https://qwerty.kaiyi.cool/"
      >
        <img src={logo} className="h-7 w-7" alt="Qwerty Learner Logo" />
        <h1 className="hidden whitespace-nowrap text-[15px] font-semibold text-gray-900 dark:text-gray-100 lg:block">Qwerty Learner</h1>
      </NavLink>
      {/* In a narrower window the dictionary needs the room, and it is in the menu. */}
      <Link className={`hidden shrink-0 px-1.5 py-1 text-sm text-gray-500 dark:text-gray-400 xl:block ${TEXT_LINK}`} to="/about">
        {t('header.about')}
      </Link>
      <nav className="flex min-w-0 flex-1 items-center">{children}</nav>
    </header>
  )
}

export default Header
