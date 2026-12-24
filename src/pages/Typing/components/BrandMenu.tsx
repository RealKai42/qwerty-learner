import { TypingDispatchContext, TypingStateActionType } from '../store'
import { donationDialogAtom } from '@/components/Donation'
import Slogan from '@/components/Slogan'
import { MENU_ITEM, PANEL } from '@/components/ui/styles'
import { PROJECT_START } from '@/constants'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { returnFocusIfTabbed } from '@/utils/hotkeys'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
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
    <DropdownMenu.Root onOpenChange={onOpenChange}>
      <DropdownMenu.Trigger
        ref={triggerRef}
        className={`-mx-2 px-2 py-1 transition-colors hover:bg-gray-100 data-[state=open]:bg-gray-100 dark:hover:bg-gray-800 dark:data-[state=open]:bg-gray-800 ${className}`}
        aria-label="Qwerty Learner"
      >
        {children}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={8}
          className={`${PANEL} z-40 w-80 p-1.5`}
          onCloseAutoFocus={(e) => returnFocusIfTabbed(e, triggerRef.current)}
        >
          <DropdownMenu.Label className="px-2.5 pb-1 pt-2">
            <p className="text-[15px] font-semibold leading-snug text-gray-900 dark:text-gray-100">
              <Slogan />
            </p>
            <p className="mt-0.5 text-sm font-normal leading-relaxed text-gray-600 [text-wrap:balance] dark:text-gray-300">
              {t('about.freeFor', { days: dayjs().diff(PROJECT_START, 'day') })}
            </p>
          </DropdownMenu.Label>
          <DropdownMenu.Separator className="mx-2.5 my-1.5 h-px bg-gray-200 dark:bg-gray-700" />
          <DropdownMenu.Item className={MENU_ITEM} onSelect={() => navigate('/about', { state: nextPageState })}>
            <IconInfo className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            {t('footer.links.about')}
          </DropdownMenu.Item>
          <DropdownMenu.Item className={MENU_ITEM} onSelect={() => setDonationDialog({ source: 'header' })}>
            <IconDonationHouse className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            {t('footer.links.donate')}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
