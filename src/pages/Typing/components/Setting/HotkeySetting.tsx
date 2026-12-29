import SettingScroll from './SettingScroll'
import Tooltip from '@/components/Tooltip'
import { Button } from '@/components/ui/button'
import { Shortcut } from '@/components/ui/kbd'
import { SettingGroup } from '@/components/ui/setting-row'
import { CARD_OFF, FOCUS_RING, ROW_ICON_BUTTON } from '@/components/ui/styles'
import { hotkeyConfigAtom } from '@/store'
import type { HotkeyAction } from '@/utils/hotkeys'
import { defaultHotkeyConfig, formatHotkey, hotkeyActions, readHotkey } from '@/utils/hotkeys'
import { useAtom } from 'jotai'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconX from '~icons/tabler/x'

export default function HotkeySetting() {
  const { t } = useTranslation()
  const [hotkeyConfig, setHotkeyConfig] = useAtom(hotkeyConfigAtom)
  const [recordingAction, setRecordingAction] = useState<HotkeyAction | null>(null)
  const [error, setError] = useState('')
  const isDefault = hotkeyActions.every(({ id, defaultHotkey }) => hotkeyConfig[id] === defaultHotkey)

  useEffect(() => {
    if (!recordingAction) return

    // Capture the key before the dialog and the other hotkeys see it.
    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault()
      event.stopPropagation()

      if (event.key === 'Escape') {
        setRecordingAction(null)
        return
      }

      const result = readHotkey(event)
      if (!result) return
      if ('error' in result) {
        setError(result.error)
        return
      }

      const usedBy = hotkeyActions.find(({ id }) => id !== recordingAction && hotkeyConfig[id] === result.hotkey)
      if (usedBy) {
        setError(t('hotkeys.error.used', { key: formatHotkey(result.hotkey), action: t(`hotkeys.actions.${usedBy.id}`) }))
        return
      }
      setHotkeyConfig((old) => ({ ...old, [recordingAction]: result.hotkey }))
      setRecordingAction(null)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [recordingAction, hotkeyConfig, setHotkeyConfig, t])

  const startRecording = (action: HotkeyAction) => {
    setError('')
    setRecordingAction(action)
  }

  return (
    <SettingScroll>
      <SettingGroup title={t('hotkeys.title')}>
        <p className="pb-2 text-[13px] text-muted-foreground">{t('hotkeys.description')}</p>
        <ul className="flex w-full flex-col divide-y divide-border">
          {hotkeyActions.map(({ id }) => {
            const name = t(`hotkeys.actions.${id}`)
            const isRecording = recordingAction === id
            return (
              <li key={id} className="group flex flex-col py-2.5">
                <div className="flex w-full items-center justify-between">
                  <span className="text-[15px] text-foreground">{name}</span>
                  <div className="flex items-center gap-1">
                    <Tooltip content={t('hotkeys.clear')}>
                      <button
                        type="button"
                        className={`${ROW_ICON_BUTTON} disabled:invisible`}
                        disabled={hotkeyConfig[id] === ''}
                        onClick={() => setHotkeyConfig((old) => ({ ...old, [id]: '' }))}
                        aria-label={t('hotkeys.clearAction', { action: name })}
                      >
                        <IconX className="h-4 w-4" />
                      </button>
                    </Tooltip>
                    <button
                      type="button"
                      className={`flex h-8 min-w-40 items-center justify-center rounded-md border px-3 text-sm ${FOCUS_RING} ${
                        isRecording ? 'border-ring bg-brand-soft text-brand ring-3 ring-ring/25' : `text-muted-foreground ${CARD_OFF}`
                      }`}
                      onClick={() => startRecording(id)}
                      onBlur={() => setRecordingAction((old) => (old === id ? null : old))}
                      aria-label={t('hotkeys.changeAction', { action: name, key: formatHotkey(hotkeyConfig[id]) })}
                    >
                      {isRecording ? (
                        t('hotkeys.recording')
                      ) : hotkeyConfig[id] ? (
                        <Shortcut keys={formatHotkey(hotkeyConfig[id])} />
                      ) : (
                        formatHotkey('')
                      )}
                    </button>
                  </div>
                </div>
                {isRecording && error && (
                  <span role="alert" className="mt-1.5 self-end text-xs text-destructive">
                    {error}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      </SettingGroup>
      <Button
        type="button"
        variant="outline"
        className="self-start"
        disabled={isDefault}
        onClick={() => setHotkeyConfig({ ...defaultHotkeyConfig })}
      >
        {t('hotkeys.reset')}
      </Button>
    </SettingScroll>
  )
}
