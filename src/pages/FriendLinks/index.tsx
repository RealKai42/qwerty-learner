import ezbdc from '@/assets/friendlinks/ezbdc.jpg'
import kai from '@/assets/friendlinks/kai.jpg'
import web_worker from '@/assets/friendlinks/web-worker.png'
import PageFrame from '@/components/PageFrame'
import { useBackToPractice } from '@/hooks/useBackToPractice'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import type React from 'react'
import { useTranslation } from 'react-i18next'

export const FriendLinks: React.FC = () => {
  const { t } = useTranslation()
  const onBack = useBackToPractice()
  useLeaveOnEscape(onBack)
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
      imgSrc: kai,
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
      <ul className="-mx-2.5 mt-5">
        {links.map((link) => (
          // The lines are as wide as the title and the text, and the colour under the pointer is a little wider.
          <li
            key={link.href}
            className="relative py-px before:absolute before:inset-x-2.5 before:top-0 before:h-px before:bg-gray-200 last:after:absolute last:after:inset-x-2.5 last:after:bottom-0 last:after:h-px last:after:bg-gray-200 dark:before:bg-gray-800 dark:last:after:bg-gray-800"
          >
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-4 rounded-md px-2.5 py-3.5 transition-colors hover:bg-gray-100 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-inset dark:hover:bg-gray-800"
            >
              <img src={link.imgSrc} alt="" className="h-9 w-9 shrink-0 rounded-md bg-white object-cover" />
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
