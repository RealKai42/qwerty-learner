import { DonatingCard } from '../DonatingCard'
import { StickerButton } from '../DonatingCard/components/StickerButton'
import redBookCode from '@/assets/redBook-code.jpg'
import InfoPanel from '@/components/InfoPanel'
import { TEXT_LINK } from '@/components/ui/styles'
import { infoPanelStateAtom } from '@/store'
import type { InfoPanelType } from '@/typings'
import { recordOpenInfoPanelAction } from '@/utils'
import { useAtom } from 'jotai'
import type React from 'react'
import { useCallback } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import IconXiaoHongShu from '~icons/my-icons/xiaohongshu'
import IconWechat from '~icons/tabler/brand-wechat'
import IconCoffee from '~icons/tabler/coffee'
import IconTerminal2 from '~icons/tabler/terminal-2'

const panels = ['redBook', 'community', 'vsc', 'donate'] as const

const Footer: React.FC = () => {
  const { t } = useTranslation()
  const [infoPanelState, setInfoPanelState] = useAtom(infoPanelStateAtom)
  const navigate = useNavigate()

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
        <a className={TEXT_LINK} href="https://github.com/RealKai42/qwerty-learner" target="_blank" rel="noreferrer">
          GitHub
        </a>
        {panels.map((type) => (
          <button
            key={type}
            type="button"
            className={TEXT_LINK}
            onClick={(e) => {
              handleOpenInfoPanel(type)
              e.currentTarget.blur()
            }}
          >
            {t(`footer.links.${type}`)}
          </button>
        ))}
        <a className={TEXT_LINK} href="https://twitter.com/real_kai42" target="_blank" rel="noreferrer">
          X
        </a>
        <a className={TEXT_LINK} href="mailto:me@kaiyi.cool" target="_blank" rel="noreferrer">
          {t('footer.links.email')}
        </a>
        <button type="button" className={TEXT_LINK} onClick={() => navigate('/friend-links')}>
          {t('footer.links.friendLinks')}
        </button>
        <a className={TEXT_LINK} href="https://kaiyiwing.gitee.io/qwerty-learner" target="_self">
          {t('footer.links.chinaMirror')}
        </a>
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

export default Footer
