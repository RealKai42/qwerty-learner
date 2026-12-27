import { StartPracticeLink } from './StartPractice'
import logo from '@/assets/logo.svg'
import { TEXT_LINK } from '@/components/ui/styles'
import { useIsPhone } from '@/hooks/useIsPhone'
import type { PropsWithChildren } from 'react'
import { useTranslation } from 'react-i18next'
import IconBrandGithub from '~icons/tabler/brand-github'

const GITHUB_URL = 'https://github.com/RealKai42/qwerty-learner'
const VSCODE_URL = 'https://marketplace.visualstudio.com/items?itemName=Kaiyi.qwerty-learner'

export function AboutHeader({ className, children }: PropsWithChildren<{ className: string }>) {
  const isPhone = useIsPhone()
  return (
    // On a phone, the way to the practice stays in reach on the way down.
    <header
      className={`flex h-14 items-center gap-2.5 bg-white dark:bg-gray-900 phone:sticky phone:top-0 phone:z-10 phone:h-[calc(3.5rem+env(safe-area-inset-top))] phone:pt-[env(safe-area-inset-top)] md:h-16 ${className}`}
    >
      <img src={logo} className="h-[30px] w-[30px]" alt="" />
      <span className="whitespace-nowrap font-semibold phone:max-[350px]:hidden">Qwerty Learner</span>
      <div className="-mr-2.5 ml-auto flex items-center gap-2 max-[340px]:gap-0 min-[601px]:mr-0">
        {children}
        {!isPhone && (
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub"
            className={`flex h-11 w-11 items-center justify-center text-gray-500 dark:text-gray-400 ${TEXT_LINK}`}
          >
            <IconBrandGithub className="h-[22px] w-[22px]" aria-hidden />
          </a>
        )}
        <StartPracticeLink />
      </div>
    </header>
  )
}

export function AboutFooter({ className }: { className: string }) {
  const { t } = useTranslation()
  return (
    <footer className="border-t border-gray-200 pb-8 pt-4 text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400">
      <div className={`flex flex-wrap items-center justify-center gap-x-6 md:justify-start ${className}`}>
        <a className={`py-2.5 ${TEXT_LINK}`} href={GITHUB_URL} target="_blank" rel="noreferrer">
          GitHub
        </a>
        <a className={`py-2.5 ${TEXT_LINK}`} href={VSCODE_URL} target="_blank" rel="noreferrer">
          {t('footer.links.vsc')}
        </a>
        <a
          className={`py-2.5 max-md:w-full max-md:text-center md:ml-auto ${TEXT_LINK}`}
          href="https://beian.miit.gov.cn"
          target="_blank"
          rel="noreferrer"
        >
          鲁ICP备2022030649号
        </a>
      </div>
    </footer>
  )
}
