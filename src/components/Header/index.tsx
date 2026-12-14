import logo from '@/assets/logo.svg'
import type { PropsWithChildren } from 'react'
import type React from 'react'
import { NavLink } from 'react-router-dom'

const Header: React.FC<PropsWithChildren> = ({ children }) => {
  return (
    <header className="z-20 mx-auto w-full max-w-[1536px] px-3 py-3 xl:px-10 xl:py-6">
      <div className="flex w-full flex-wrap items-center justify-center gap-y-2 xl:justify-between">
        <NavLink
          className="flex shrink-0 items-center whitespace-nowrap text-2xl font-bold text-indigo-500 no-underline hover:no-underline lg:text-4xl"
          to="https://qwerty.kaiyi.cool/"
        >
          <img src={logo} className="mr-0 h-10 w-10 shrink-0 xl:mr-3 xl:h-16 xl:w-16" alt="Qwerty Learner Logo" />
          <h1 className="hidden min-[1360px]:block">Qwerty Learner</h1>
        </NavLink>
        <nav className="my-card on element flex w-auto shrink-0 flex-nowrap content-center items-center justify-end space-x-2 whitespace-nowrap rounded-xl bg-white p-2 transition-colors duration-300 dark:bg-gray-800 xl:space-x-3 xl:p-4">
          {children}
        </nav>
      </div>
    </header>
  )
}

export default Header
