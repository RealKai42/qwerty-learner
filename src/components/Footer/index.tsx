import { DonationDialog, donationDialogAtom } from '../Donation'
import redBookCode from '@/assets/redBook-code.jpg'
import weChatGroupCode from '@/assets/weChat-group.png'
import InfoPanel, { InfoPanelCode, InfoPanelLetter } from '@/components/InfoPanel'
import Tooltip from '@/components/Tooltip'
import { COLORED_ICON_BUTTON, OUTLINE_BUTTON, TEXT_LINK } from '@/components/ui/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { infoPanelStateAtom } from '@/store'
import type { InfoPanelType } from '@/typings'
import { recordOpenInfoPanelAction } from '@/utils'
import { openIntroduction } from '@/utils/introduction'
import { useAtom, useSetAtom } from 'jotai'
import type { ComponentType } from 'react'
import type React from 'react'
import { memo, useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import IconDonationHouse from '~icons/my-icons/donation-house'
import IconXiaoHongShuOutline from '~icons/my-icons/xiaohongshu-outline'
import IconGithub from '~icons/tabler/brand-github'
import IconVscode from '~icons/tabler/brand-vscode'
import IconWechat from '~icons/tabler/brand-wechat'
import IconBrandX from '~icons/tabler/brand-x'
import IconInfo from '~icons/tabler/info-circle'
import IconLink from '~icons/tabler/link'
import IconMail from '~icons/tabler/mail'

const panels = [
  { type: 'redBook', icon: IconXiaoHongShuOutline, color: 'hover:text-red-500 dark:hover:text-red-400' },
  { type: 'community', icon: IconWechat, color: 'hover:text-green-600 dark:hover:text-green-400' },
  { type: 'vsc', icon: IconVscode, color: 'hover:text-sky-600 dark:hover:text-sky-400' },
  { type: 'donate', icon: IconDonationHouse, color: 'hover:text-amber-600 dark:hover:text-amber-400' },
] as const

const Footer: React.FC = () => {
  const { t } = useTranslation()
  const [infoPanelState, setInfoPanelState] = useAtom(infoPanelStateAtom)
  const setDonationDialog = useSetAtom(donationDialogAtom)
  const navigate = useNavigate()
  const nextPageState = useNextPageState()

  // Going back in the browser leaves the page with its panel. The next page must not open with it.
  useEffect(() => () => setInfoPanelState({ vsc: false, community: false, redBook: false }), [setInfoPanelState])

  const handleOpenInfoPanel = useCallback(
    (modalType: InfoPanelType) => {
      recordOpenInfoPanelAction(modalType, 'footer')
      if (modalType === 'donate') setDonationDialog({ source: 'footer' })
      else setInfoPanelState((state) => ({ ...state, [modalType]: true }))
    },
    [setDonationDialog, setInfoPanelState],
  )

  const handleCloseInfoPanel = useCallback(
    (modalType: InfoPanelType) => {
      setInfoPanelState((state) => ({ ...state, [modalType]: false }))
    },
    [setInfoPanelState],
  )

  return (
    <>
      <DonationDialog />

      <InfoPanel openState={infoPanelState.vsc} title={t('footer.vscodeTitle')} onClose={() => handleCloseInfoPanel('vsc')}>
        <p>{t('footer.vscodeDescription')}</p>
        <div className="mt-4 flex gap-2">
          <a
            className={OUTLINE_BUTTON}
            href="https://marketplace.visualstudio.com/items?itemName=Kaiyi.qwerty-learner"
            target="_blank"
            rel="noreferrer"
          >
            {t('footer.vscodeMarketplace')}
          </a>
          <a className={OUTLINE_BUTTON} href="https://github.com/RealKai42/qwerty-learner-vscode" target="_blank" rel="noreferrer">
            {t('footer.vscodeGithub')}
          </a>
        </div>
      </InfoPanel>

      <InfoPanel openState={infoPanelState.community} title={t('footer.communityTitle')} onClose={() => handleCloseInfoPanel('community')}>
        <InfoPanelLetter
          paragraphs={[t('footer.about'), t('footer.communityJoin'), t('footer.communityInvite'), t('footer.communityThanks')]}
        />
        <InfoPanelCode src={weChatGroupCode} hint={t('footer.communityScan')} className="w-52" />
      </InfoPanel>

      <InfoPanel openState={infoPanelState.redBook} title={t('footer.redBookTitle')} onClose={() => handleCloseInfoPanel('redBook')}>
        <InfoPanelLetter paragraphs={[t('footer.about'), t('footer.redBookFollow'), t('footer.redBookInvite')]} />
        <InfoPanelCode src={redBookCode} hint={t('footer.redBookScan')} />
      </InfoPanel>

      <footer className="flex w-full flex-wrap items-center justify-center gap-x-4 gap-y-1 px-6 text-xs text-gray-500 dark:text-gray-400">
        <div className="flex items-center gap-0.5">
          <FooterIcon name={t('footer.links.about')} icon={IconInfo} onClick={openIntroduction} />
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
          <FooterIcon
            name={t('footer.links.friendLinks')}
            icon={IconLink}
            onClick={() => navigate('/friend-links', { state: nextPageState })}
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
}

function FooterIcon({ name, icon: Icon, color = 'hover:text-indigo-600 dark:hover:text-indigo-300', onClick, href }: FooterIconProps) {
  // A control that keeps the focus after a click would take the next Space or Enter from the practice.
  const className = `${COLORED_ICON_BUTTON} ${color}`
  const icon = <Icon className="h-[18px] w-[18px]" />
  return (
    <Tooltip content={name}>
      {href ? (
        <a className={className} href={href} target="_blank" rel="noreferrer" aria-label={name} onClick={(e) => e.currentTarget.blur()}>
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

/** It has nothing of the practice in it, and must not render with every key. */
export default memo(Footer)
