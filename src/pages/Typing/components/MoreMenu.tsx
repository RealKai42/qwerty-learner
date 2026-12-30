import { TypingDispatchContext, TypingStateActionType } from '../store'
import HandPositionIllustration from './HandPositionIllustration'
import Tooltip from '@/components/Tooltip'
import { Menu, MenuCheckboxItem, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu'
import { TOOL_BUTTON, TOOL_ICON, TOOL_OFF } from '@/components/ui/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { changeInterfaceLanguage } from '@/i18n'
import {
  canShowFingersAtom,
  chapterReviewAtom,
  hintSoundsConfigAtom,
  isOpenDarkModeAtom,
  isShowFingersAtom,
  keySoundsConfigAtom,
} from '@/store'
import { canAutoReviewAtom, isAutoReviewAtom } from '@/store/autoReviewAtom'
import { getChangelogUrl } from '@/utils/changelog'
import { returnFocusIfTabbed } from '@/utils/hotkeys'
import { openIntroduction } from '@/utils/introduction'
import { recordAutoReviewSwitch } from '@/utils/mixpanel'
import { useAtom, useAtomValue } from 'jotai'
import type { ComponentType } from 'react'
import { useContext, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import IconBell from '~icons/tabler/bell'
import IconKnown from '~icons/tabler/circle-check'
import IconDots from '~icons/tabler/dots'
import IconHandFinger from '~icons/tabler/hand-finger'
import IconAutoReview from '~icons/tabler/history'
import IconInfo from '~icons/tabler/info-circle'
import IconKeyboard from '~icons/tabler/keyboard'
import IconKeyboardShow from '~icons/tabler/keyboard-show'
import IconMoon from '~icons/tabler/moon'
import IconNews from '~icons/tabler/news'
import IconLanguage from '~icons/tabler/world'

/** The settings that change rarely. */
export default function MoreMenu() {
  const { t, i18n } = useTranslation()
  // Written in the language it switches to, so that people who cannot read the current one can find it.
  const nextLanguage =
    i18n.language === 'en' ? ({ id: 'zh', label: '切换为中文' } as const) : ({ id: 'en', label: 'Switch to English' } as const)
  const navigate = useNavigate()
  const nextPageState = useNextPageState()
  const dispatch = useContext(TypingDispatchContext)
  const [keySoundsConfig, setKeySoundsConfig] = useAtom(keySoundsConfigAtom)
  const [hintSoundsConfig, setHintSoundsConfig] = useAtom(hintSoundsConfigAtom)
  const [isOpenDarkMode, setIsOpenDarkMode] = useAtom(isOpenDarkModeAtom)
  const [isAutoReview, setIsAutoReview] = useAtom(isAutoReviewAtom)
  const [isShowFingers, setIsShowFingers] = useAtom(isShowFingersAtom)
  // Sentences and texts have this menu too, but not the keyboard.
  const canShowFingers = useAtomValue(canShowFingersAtom) && dispatch !== null
  const canAutoReview = useAtomValue(canAutoReviewAtom)
  const isInReview = useAtomValue(chapterReviewAtom) !== null
  const [isHandPositionOpen, setIsHandPositionOpen] = useState(false)

  const triggerRef = useRef<HTMLButtonElement>(null)
  const onOpenChange = (isOpen: boolean) => {
    // The menu takes the keyboard, so the timer must not run behind it.
    if (isOpen) dispatch?.({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
  }

  return (
    <>
      <Menu onOpenChange={onOpenChange}>
        <Tooltip content={t('header.more')} placement="bottom">
          <MenuTrigger ref={triggerRef} className={`${TOOL_BUTTON} ${TOOL_OFF} data-[state=open]:bg-accent`} aria-label={t('header.more')}>
            <IconDots className={TOOL_ICON} />
          </MenuTrigger>
        </Tooltip>
        <MenuContent
          align="end"

          className="w-52"
          onCloseAutoFocus={(e) => returnFocusIfTabbed(e, triggerRef.current)}
        >
          {canAutoReview && (
            <ToggleItem
              // A wider window has a button for it.
              className="min-[900px]:hidden"
              label={t('autoReview.title')}
              icon={IconAutoReview}
              checked={isAutoReview}
              onChange={(isOpen) => {
                recordAutoReviewSwitch(isOpen, 'header', isInReview)
                setIsAutoReview(isOpen)
              }}
            />
          )}
          <ToggleItem
            label={t('header.keySound')}
            icon={IconKeyboard}
            checked={keySoundsConfig.isOpen}
            onChange={(isOpen) => setKeySoundsConfig((old) => ({ ...old, isOpen }))}
          />
          <ToggleItem
            label={t('header.effectSound')}
            icon={IconBell}
            checked={hintSoundsConfig.isOpen}
            onChange={(isOpen) => setHintSoundsConfig((old) => ({ ...old, isOpen }))}
          />
          <ToggleItem label={t('header.darkMode')} icon={IconMoon} checked={isOpenDarkMode} onChange={setIsOpenDarkMode} />
          {canShowFingers && (
            <ToggleItem
              // The keyboard does not fit in a narrower window.
              className="max-[560px]:hidden"
              label={t('fingerKeyboard.title')}
              icon={IconKeyboardShow}
              checked={isShowFingers}
              onChange={setIsShowFingers}
            />
          )}
          <MenuSeparator />
          <MenuItem onSelect={() => navigate('/known-words', { state: nextPageState })}>
            <IconKnown className="h-4 w-4 text-muted-foreground" />
            {t('knownWords.title')}
          </MenuItem>
          <MenuItem onSelect={() => setIsHandPositionOpen(true)}>
            <IconHandFinger className="h-4 w-4 text-muted-foreground" />
            {t('header.fingerPosition')}
          </MenuItem>
          <MenuItem lang={nextLanguage.id} onSelect={() => changeInterfaceLanguage(nextLanguage.id)}>
            <IconLanguage className="h-4 w-4 text-muted-foreground" />
            {nextLanguage.label}
          </MenuItem>
          <MenuItem onSelect={() => window.location.assign(getChangelogUrl())}>
            <IconNews className="h-4 w-4 text-muted-foreground" />
            {t('footer.links.changelog')}
          </MenuItem>
          <MenuItem onSelect={openIntroduction}>
            <IconInfo className="h-4 w-4 text-muted-foreground" />
            {t('footer.links.about')}
          </MenuItem>
        </MenuContent>
      </Menu>
      <HandPositionIllustration isOpen={isHandPositionOpen} onClose={() => setIsHandPositionOpen(false)} canShowFingers={canShowFingers} />
    </>
  )
}

type ToggleItemProps = {
  label: string
  icon: ComponentType<{ className?: string }>
  checked: boolean
  onChange: (checked: boolean) => void
  className?: string
}

function ToggleItem({ label, icon: Icon, checked, onChange, className }: ToggleItemProps) {
  return (
    <MenuCheckboxItem
      className={className}
      checked={checked}
      onCheckedChange={onChange}
      // Keep the menu open, so that the change is visible and easy to take back.
      onSelect={(e) => e.preventDefault()}
    >
      <Icon className="h-4 w-4 text-muted-foreground" />
      {label}
    </MenuCheckboxItem>
  )
}
