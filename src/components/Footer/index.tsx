import { DonatingCard } from '../DonatingCard'
import { StickerButton } from '../DonatingCard/components/StickerButton'
import redBookCode from '@/assets/redBook-code.jpg'
import InfoPanel from '@/components/InfoPanel'
import Tooltip from '@/components/Tooltip'
import { COLORED_ICON_BUTTON, TEXT_LINK } from '@/components/ui/styles'
import { infoPanelStateAtom } from '@/store'
import type { InfoPanelType } from '@/typings'
import { recordOpenInfoPanelAction } from '@/utils'
import { useAtom } from 'jotai'
import type { ComponentType } from 'react'
import type React from 'react'
import { useCallback, useEffect } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import IconXiaoHongShu from '~icons/my-icons/xiaohongshu'
import IconXiaoHongShuOutline from '~icons/my-icons/xiaohongshu-outline'
import IconGithub from '~icons/tabler/brand-github'
import IconVscode from '~icons/tabler/brand-vscode'
import IconWechat from '~icons/tabler/brand-wechat'
import IconBrandX from '~icons/tabler/brand-x'
import IconCoffee from '~icons/tabler/coffee'
import IconFlag from '~icons/tabler/flag-3'
import IconLink from '~icons/tabler/link'
import IconMail from '~icons/tabler/mail'
import IconTerminal2 from '~icons/tabler/terminal-2'

const panels = [
  { type: 'redBook', icon: IconXiaoHongShuOutline, color: 'hover:text-red-500 dark:hover:text-red-400' },
  { type: 'community', icon: IconWechat, color: 'hover:text-green-600 dark:hover:text-green-400' },
  { type: 'vsc', icon: IconVscode, color: 'hover:text-sky-600 dark:hover:text-sky-400' },
  { type: 'donate', icon: IconCoffee, color: 'hover:text-amber-600 dark:hover:text-amber-400' },
] as const

const Footer: React.FC = () => {
  const { t } = useTranslation()
  const [infoPanelState, setInfoPanelState] = useAtom(infoPanelStateAtom)
  const navigate = useNavigate()

  // Going back in the browser leaves the page with its panel. The next page must not open with it.
  useEffect(() => () => setInfoPanelState({ donate: false, vsc: false, community: false, redBook: false }), [setInfoPanelState])

  const handleOpenInfoPanel = useCallback(
    (modalType: InfoPanelType) => {
      recordOpenInfoPanelAction(modalType, 'footer')
      setInfoPanelState((state) => ({ ...state, [modalType]: true }))
    },
    [setInfoPanelState],
  )

  const handleCloseInfoPanel = useCallback(
    (modalType: InfoPanelType) => {
      setInfoPanelState((state) => ({ ...state, [modalType]: false }))
    },
    [setInfoPanelState],
  )

  return (
    <>
      <InfoPanel
        openState={infoPanelState.donate}
        title="Buy us a coffee"
        icon={IconCoffee}
        buttonClassName="bg-amber-500 hover:bg-amber-400"
        iconClassName="text-amber-500 bg-amber-100 dark:text-amber-300 dark:bg-amber-500"
        onClose={() => handleCloseInfoPanel('donate')}
      >
        <p className="indent-4 text-sm text-gray-500 dark:text-gray-300">
          {t('footer.donateThanks')}
          <br />
          {t('footer.donateUse')}
          <br />
        </p>
        <br />
        <p className="indent-4 text-sm text-gray-700 dark:text-gray-200">{t('footer.donateBelief')}</p>
        <br />
        <p className="indent-4 text-sm text-gray-700 dark:text-gray-200">
          <Trans i18nKey="donate.sticker" components={{ small: <span className="text-xs" /> }} />
        </p>
        <div className="flex items-center justify-center py-2">
          <StickerButton className="" />
        </div>

        <DonatingCard />
      </InfoPanel>

      <InfoPanel
        openState={infoPanelState.vsc}
        title={t('footer.vscodeTitle')}
        icon={IconTerminal2}
        buttonClassName="bg-sky-500 hover:bg-sky-400"
        iconClassName="text-sky-500 bg-sky-100 dark:text-sky-300 dark:bg-sky-500"
        onClose={() => handleCloseInfoPanel('vsc')}
      >
        <p className="text-sm text-gray-500  dark:text-gray-400">{t('footer.vscodeDescription')}</p>
        <br /> <br />
        <a className="mr-5 underline dark:text-gray-300" href="https://github.com/RealKai42/qwerty-learner-vscode">
          {t('footer.vscodeGithub')}
        </a>
        <a className="underline dark:text-gray-300" href="https://marketplace.visualstudio.com/items?itemName=Kaiyi.qwerty-learner">
          {t('footer.vscodeMarketplace')}
        </a>
        <br />
      </InfoPanel>

      <InfoPanel
        openState={infoPanelState.community}
        title={t('footer.communityTitle')}
        icon={IconWechat}
        buttonClassName="bg-green-500 hover:bg-green-400"
        iconClassName="text-green-500 bg-green-100 dark:text-green-300 dark:bg-green-500"
        onClose={() => handleCloseInfoPanel('community')}
      >
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t('footer.about')}
          <br />
          {t('footer.communityJoin')}
          <br />
          <br />
        </p>
        <p className="text-sm text-gray-700 dark:text-gray-200">{t('footer.communityInvite')}</p>
        <br />
        <p className="text-sm text-gray-500  dark:text-gray-400">{t('footer.communityThanks')}</p>
        <br />
        <img className="ml-1 w-2/6 " src="https://qwerty.kaiyi.cool/weChat-group.png" alt="weChat-group" />
        <br />
      </InfoPanel>

      <InfoPanel
        openState={infoPanelState.redBook}
        title={t('footer.redBookTitle')}
        icon={IconXiaoHongShu}
        buttonClassName="bg-red-500 hover:bg-red-400"
        iconClassName="text-red-500 bg-red-100 dark:text-red-600 dark:bg-red-500"
        onClose={() => handleCloseInfoPanel('redBook')}
      >
        <p className="text-sm text-gray-500  dark:text-gray-400">
          {t('footer.about')}
          <br />
          {t('footer.redBookFollow')}
          <br />
          <br />
        </p>
        <p className="text-sm text-gray-700 dark:text-gray-200">{t('footer.redBookInvite')}</p>
        <br />
        <img className="ml-1 w-5/12 " src={redBookCode} alt="redBook" />
        <p className="text-sm text-gray-500 dark:text-gray-400">{t('footer.redBookScan')}</p>
        <br />
      </InfoPanel>

      <footer className="flex w-full flex-wrap items-center justify-center gap-x-4 gap-y-1 px-6 text-xs text-gray-500 dark:text-gray-400">
        <div className="flex items-center gap-0.5">
          <FooterIcon
            name="GitHub"
            icon={IconGithub}
            color="hover:text-gray-900 dark:hover:text-gray-100"
            href="https://github.com/RealKai42/qwerty-learner"
          />
          {panels.map(({ type, icon, color }) => (
            <FooterIcon key={type} name={t(`footer.links.${type}`)} icon={icon} color={color} onClick={() => handleOpenInfoPanel(type)} />
          ))}
          <FooterIcon
            name="X"
            icon={IconBrandX}
            color="hover:text-gray-900 dark:hover:text-gray-100"
            href="https://twitter.com/real_kai42"
          />
          <FooterIcon name={t('footer.links.email')} icon={IconMail} href="mailto:me@kaiyi.cool" />
          <FooterIcon name={t('footer.links.friendLinks')} icon={IconLink} onClick={() => navigate('/friend-links')} />
          <FooterIcon
            name={t('footer.links.chinaMirror')}
            icon={IconFlag}
            color="hover:text-red-500 dark:hover:text-red-400"
            href="https://kaiyiwing.gitee.io/qwerty-learner"
            target="_self"
          />
        </div>
        <a className={TEXT_LINK} href="https://beian.miit.gov.cn" target="_blank" rel="noreferrer">
          鲁ICP备2022030649号
        </a>
        <span className="select-none">
          Build <span className="select-all">{LATEST_COMMIT_HASH}</span>
        </span>
      </footer>
    </>
  )
}

type FooterIconProps = {
  name: string
  icon: ComponentType<{ className?: string }>
  color?: string
  onClick?: () => void
  href?: string
  target?: string
}

function FooterIcon({
  name,
  icon: Icon,
  color = 'hover:text-indigo-600 dark:hover:text-indigo-300',
  onClick,
  href,
  target = '_blank',
}: FooterIconProps) {
  // A control that keeps the focus after a click would take the next Space or Enter from the practice.
  const className = `${COLORED_ICON_BUTTON} ${color}`
  const icon = <Icon className="h-[18px] w-[18px]" />
  return (
    <Tooltip content={name}>
      {href ? (
        <a className={className} href={href} target={target} rel="noreferrer" aria-label={name} onClick={(e) => e.currentTarget.blur()}>
          {icon}
        </a>
      ) : (
        <button
          type="button"
          className={className}
          onClick={(e) => {
            onClick?.()
            e.currentTarget.blur()
          }}
          aria-label={name}
        >
          {icon}
        </button>
      )}
    </Tooltip>
  )
}

export default Footer
