import ezbdc from '@/assets/friendlinks/ezbdc.jpg'
import kk from '@/assets/friendlinks/kk.jpg'
import web_worker from '@/assets/friendlinks/web-worker.png'
import PageFrame from '@/components/PageFrame'
import type React from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

export const FriendLinks: React.FC = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const onBack = () => navigate('/')
  useHotkeys('esc', onBack)
  const links = [
    {
      title: t('friendLinks.items.ez.title'),
      href: 'https://ezbdc.dashu.ai',
      imgSrc: ezbdc,
      description: t('friendLinks.items.ez.description'),
    },
    {
      title: 'Kai',
      href: 'https://kaiyi.cool/',
      imgSrc: kk,
      description: t('friendLinks.items.kai.description'),
    },
    {
      title: t('friendLinks.items.webWorker.title'),
      href: 'https://www.xiaoyuzhoufm.com/podcast/613753ef23c82a9a1ccfdf35',
      imgSrc: web_worker,
      description: t('friendLinks.items.webWorker.description'),
    },
  ]

  return (
    <PageFrame title={t('friendLinks.title')} onClose={onBack}>
      <ul className="-mx-2.5 mt-5 divide-y divide-gray-200 border-y border-gray-200 dark:divide-gray-800 dark:border-gray-800">
        {links.map((link) => (
          <li key={link.href}>
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-4 rounded-md px-2.5 py-3.5 transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400 dark:hover:bg-gray-800"
            >
              <img src={link.imgSrc} alt="" className="h-9 w-9 shrink-0 rounded-md object-cover" />
              <span className="min-w-0">
                <span className="block text-[15px] font-medium text-gray-900 dark:text-gray-100">{link.title}</span>
                <span className="mt-0.5 block text-sm text-gray-500 dark:text-gray-400">{link.description}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-sm text-gray-500 dark:text-gray-400">
        {t('friendLinks.contact')}
        <a href="mailto:me@kaiyi.cool" className="text-indigo-600 hover:underline dark:text-indigo-300">
          me@kaiyi.cool
        </a>
      </p>
    </PageFrame>
  )
}
