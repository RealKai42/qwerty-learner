import logo from '@/assets/logo.svg'
import type { PropsWithChildren } from 'react'
import type React from 'react'
import { NavLink } from 'react-router-dom'

const Header: React.FC<PropsWithChildren> = ({ children }) => {
  return (
    <header className="container z-20 mx-auto w-full px-4 py-6 xl:px-10">
      <div className="flex w-full flex-col items-center justify-between space-y-3 xl:flex-row xl:space-y-0">
        <NavLink
          className="flex items-center text-2xl font-bold text-indigo-500 no-underline hover:no-underline xl:text-3xl 2xl:text-4xl"
          to="https://qwerty.kaiyi.cool/"
        >
          <img src={logo} className="mr-3 h-16 w-16" alt="Qwerty Learner Logo" />
          <h1 className="whitespace-nowrap">Qwerty Learner</h1>
        </NavLink>
        <nav className="my-card on element flex w-auto content-center items-center justify-end space-x-0.5 rounded-xl bg-white px-1 py-2 transition-colors duration-300 dark:bg-gray-800 md:px-2 lg:space-x-3 lg:p-4 xl:space-x-2 2xl:space-x-3">
          {children}
        </nav>
      </div>
    </header>
  )
}

export default Header
