import { TypingDispatchContext, TypingStateActionType } from '../store'
import HandPositionIllustration from './HandPositionIllustration'
import Tooltip from '@/components/Tooltip'
import { MENU_ITEM, PANEL, TOOL_BUTTON, TOOL_ICON, TOOL_OFF } from '@/components/ui/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { changeInterfaceLanguage } from '@/i18n'
import { hintSoundsConfigAtom, isOpenDarkModeAtom, keySoundsConfigAtom } from '@/store'
import { returnFocusIfTabbed } from '@/utils/hotkeys'
import { openIntroduction } from '@/utils/introduction'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { useAtom } from 'jotai'
import type { ComponentType } from 'react'
import { useContext, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import IconBell from '~icons/tabler/bell'
import IconCheck from '~icons/tabler/check'
import IconKnown from '~icons/tabler/circle-check'
import IconDots from '~icons/tabler/dots'
import IconHandFinger from '~icons/tabler/hand-finger'
import IconInfo from '~icons/tabler/info-circle'
import IconKeyboard from '~icons/tabler/keyboard'
import IconMoon from '~icons/tabler/moon'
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
  const [isHandPositionOpen, setIsHandPositionOpen] = useState(false)

  const triggerRef = useRef<HTMLButtonElement>(null)
  const onOpenChange = (isOpen: boolean) => {
    // The menu takes the keyboard, so the timer must not run behind it.
    if (isOpen) dispatch?.({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
  }

  return (
    <>
      <DropdownMenu.Root onOpenChange={onOpenChange}>
        <Tooltip content={t('header.more')} placement="bottom">
          <DropdownMenu.Trigger
            ref={triggerRef}
            className={`${TOOL_BUTTON} ${TOOL_OFF} data-[state=open]:bg-gray-100 dark:data-[state=open]:bg-gray-800`}
            aria-label={t('header.more')}
          >
            <IconDots className={TOOL_ICON} />
          </DropdownMenu.Trigger>
        </Tooltip>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={6}
            className={`${PANEL} z-40 w-52 p-1.5`}
            onCloseAutoFocus={(e) => returnFocusIfTabbed(e, triggerRef.current)}
          >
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
            <DropdownMenu.Separator className="mx-2.5 my-1.5 h-px bg-gray-200 dark:bg-gray-700" />
            <DropdownMenu.Item className={MENU_ITEM} onSelect={() => navigate('/known-words', { state: nextPageState })}>
              <IconKnown className="h-4 w-4 text-gray-500 dark:text-gray-400" />
              {t('knownWords.title')}
            </DropdownMenu.Item>
            <DropdownMenu.Item className={MENU_ITEM} onSelect={() => setIsHandPositionOpen(true)}>
              <IconHandFinger className="h-4 w-4 text-gray-500 dark:text-gray-400" />
              {t('header.fingerPosition')}
            </DropdownMenu.Item>
            <DropdownMenu.Item className={MENU_ITEM} lang={nextLanguage.id} onSelect={() => changeInterfaceLanguage(nextLanguage.id)}>
              <IconLanguage className="h-4 w-4 text-gray-500 dark:text-gray-400" />
              {nextLanguage.label}
            </DropdownMenu.Item>
            <DropdownMenu.Item className={MENU_ITEM} onSelect={openIntroduction}>
              <IconInfo className="h-4 w-4 text-gray-500 dark:text-gray-400" />
              {t('footer.links.about')}
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <HandPositionIllustration isOpen={isHandPositionOpen} onClose={() => setIsHandPositionOpen(false)} />
    </>
  )
}

type ToggleItemProps = {
  label: string
  icon: ComponentType<{ className?: string }>
  checked: boolean
  onChange: (checked: boolean) => void
}

function ToggleItem({ label, icon: Icon, checked, onChange }: ToggleItemProps) {
  return (
    <DropdownMenu.CheckboxItem
      className={MENU_ITEM}
      checked={checked}
      onCheckedChange={onChange}
      // Keep the menu open, so that the change is visible and easy to take back.
      onSelect={(e) => e.preventDefault()}
    >
      <Icon className="h-4 w-4 text-gray-500 dark:text-gray-400" />
      {label}
      <DropdownMenu.ItemIndicator className="ml-auto">
        <IconCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
      </DropdownMenu.ItemIndicator>
    </DropdownMenu.CheckboxItem>
  )
}
