import { TypingDispatchContext, TypingStateActionType } from '../../store'
import AdvancedSetting from './AdvancedSetting'
import DataSetting from './DataSetting'
import HotkeySetting from './HotkeySetting'
import SoundSetting from './SoundSetting'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { useIndicator } from '@/components/ui/indicator'
import { TOOL_BUTTON, TOOL_ICON, TOOL_OFF } from '@/components/ui/styles'
import ViewSetting from '@/pages/Typing/components/Setting/ViewSetting'
import { blurUnlessTabbed } from '@/utils/hotkeys'
import { Tabs } from 'radix-ui'
import { useContext, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconAdjustmentsHorizontal from '~icons/tabler/adjustments-horizontal'
import IconDatabase from '~icons/tabler/database'
import IconKeyboard from '~icons/tabler/keyboard'
import IconPalette from '~icons/tabler/palette'
import IconSettings from '~icons/tabler/settings'
import IconVolume from '~icons/tabler/volume'

const tabs = [
  { id: 'sound', icon: IconVolume, panel: SoundSetting },
  { id: 'advanced', icon: IconAdjustmentsHorizontal, panel: AdvancedSetting },
  { id: 'view', icon: IconPalette, panel: ViewSetting },
  { id: 'hotkeys', icon: IconKeyboard, panel: HotkeySetting },
  { id: 'data', icon: IconDatabase, panel: DataSetting },
] as const

export default function Setting() {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const [tab, setTab] = useState<string>(tabs[0].id)
  const isClosingRef = useRef(false)
  const dispatch = useContext(TypingDispatchContext)

  function closeModal() {
    isClosingRef.current = true
    // The focus can also go elsewhere: Safari does not focus a button on click.
    window.setTimeout(() => (isClosingRef.current = false), 500)
    setIsOpen(false)
  }

  function openModal() {
    setTab(tabs[0].id)
    setIsOpen(true)
    if (dispatch) {
      dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        onFocus={(e) => {
          // The closed dialog gives its focus back. On the button it would take the next Space from the word.
          if (isClosingRef.current) blurUnlessTabbed(e.currentTarget)
          isClosingRef.current = false
        }}
        className={`${TOOL_BUTTON} ${TOOL_OFF}`}
        aria-label={t('settings.open')}
      >
        <IconSettings className={TOOL_ICON} />
      </button>

      <Dialog open={isOpen} onOpenChange={(isOpen) => !isOpen && closeModal()}>
        <DialogContent
          className="h-144 max-h-[calc(100vh-2rem)] max-w-216 overflow-hidden p-0"
          initialFocus="window"
          closeLabel={t('common.closeDialog')}
          closeClassName="z-10"
        >
          <Tabs.Root orientation="vertical" value={tab} onValueChange={setTab} className="flex h-full">
            <div className="flex w-48 shrink-0 flex-col border-r border-border px-2.5 py-4">
              <DialogTitle className="px-2.5 pb-3 text-[15px] leading-6">{t('settings.title')}</DialogTitle>
              <SettingTabs current={tab} />
            </div>
            <div className="min-w-0 flex-1 pt-10 text-center">
              {tabs.map(({ id, panel: Panel }) => (
                <Tabs.Content key={id} value={id} className="h-full focus:outline-hidden">
                  <Panel />
                </Tabs.Content>
              ))}
            </div>
          </Tabs.Root>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** The mark slides to the chosen page. */
function SettingTabs({ current }: { current: string }) {
  const { t } = useTranslation()
  const [ref, place] = useIndicator<HTMLDivElement>(current)
  return (
    <Tabs.List ref={ref} className="relative flex flex-col gap-0.5">
      <span aria-hidden style={place} className="absolute rounded-md bg-muted motion-reduce:transition-none!" />
      {tabs.map(({ id, icon: Icon }) => (
        <Tabs.Trigger
          key={id}
          value={id}
          className="group relative flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-sm text-secondary-foreground transition-colors hover:text-foreground focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring data-[state=active]:font-medium data-[state=active]:text-foreground"
        >
          <Icon className="h-4 w-4 text-muted-foreground group-data-[state=active]:text-brand" />
          {t(`settings.tabs.${id}`)}
        </Tabs.Trigger>
      ))}
    </Tabs.List>
  )
}
