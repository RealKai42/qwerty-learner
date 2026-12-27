import { TypingDispatchContext, TypingStateActionType } from '../store'
import { donationDialogAtom } from '@/components/Donation'
import Slogan from '@/components/Slogan'
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from '@/components/ui/menu'
import { PROJECT_START } from '@/constants'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { returnFocusIfTabbed } from '@/utils/hotkeys'
import dayjs from 'dayjs'
import { useSetAtom } from 'jotai'
import type { ReactNode } from 'react'
import { useContext, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import IconDonationHouse from '~icons/my-icons/donation-house'
import IconInfo from '~icons/tabler/info-circle'

type BrandMenuProps = { className: string; children: ReactNode }

/** Behind the name in the header: what this site is, and how to support it. */
export default function BrandMenu({ className, children }: BrandMenuProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const nextPageState = useNextPageState()
  const dispatch = useContext(TypingDispatchContext)
  const setDonationDialog = useSetAtom(donationDialogAtom)

  const triggerRef = useRef<HTMLButtonElement>(null)
  const onOpenChange = (isOpen: boolean) => {
    // The menu takes the keyboard, so the timer must not run behind it.
    if (isOpen) dispatch?.({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
  }

  return (
    <Menu onOpenChange={onOpenChange}>
      <MenuTrigger
        ref={triggerRef}
        className={`-mx-2 px-2 py-1 transition-colors hover:bg-accent data-[state=open]:bg-accent ${className}`}
        aria-label="Qwerty Learner"
      >
        {children}
      </MenuTrigger>
      <MenuContent align="start" sideOffset={8} className="w-80" onCloseAutoFocus={(e) => returnFocusIfTabbed(e, triggerRef.current)}>
        <MenuLabel className="px-2.5 pt-2 pb-1">
          <p className="text-[15px] leading-snug font-semibold text-foreground">
            <Slogan />
          </p>
          <p className="mt-0.5 text-sm leading-relaxed font-normal text-balance text-secondary-foreground">
            {t('about.freeFor', { days: dayjs().diff(PROJECT_START, 'day') })}
          </p>
        </MenuLabel>
        <MenuSeparator />
        <MenuItem onSelect={() => navigate('/about', { state: nextPageState })}>
          <IconInfo className="h-4 w-4 text-muted-foreground" />
          {t('footer.links.about')}
        </MenuItem>
        <MenuItem onSelect={() => setDonationDialog({ source: 'header' })}>
          <IconDonationHouse className="h-4 w-4 text-muted-foreground" />
          {t('footer.links.donate')}
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}
