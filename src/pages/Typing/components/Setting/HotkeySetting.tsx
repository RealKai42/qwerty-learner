import SettingScroll from './SettingScroll'
import styles from './index.module.css'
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
      <div className={styles.tabContent}>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>{t('hotkeys.title')}</span>
          <span className={styles.sectionDescription}>{t('hotkeys.description')}</span>
          <ul className="flex w-full flex-col divide-y divide-gray-100 pl-4 dark:divide-gray-700">
            {hotkeyActions.map(({ id }) => {
              const name = t(`hotkeys.actions.${id}`)
              const isRecording = recordingAction === id
              return (
                <li key={id} className="flex flex-col py-2.5">
                  <div className="flex w-full items-center justify-between">
                    <span className="text-sm text-gray-600 dark:text-gray-300">{name}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className="rounded-md p-1.5 text-gray-400 outline-none transition-colors hover:bg-gray-100 hover:text-gray-600 focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:invisible dark:hover:bg-gray-700 dark:hover:text-gray-200"
                        disabled={hotkeyConfig[id] === ''}
                        onClick={() => setHotkeyConfig((old) => ({ ...old, [id]: '' }))}
                        title={t('hotkeys.clear')}
                        aria-label={t('hotkeys.clearAction', { action: name })}
                      >
                        <IconX className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        className={`h-8 min-w-[10rem] rounded-md px-3 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                          isRecording
                            ? 'bg-indigo-50 text-indigo-600 ring-2 ring-indigo-400 dark:bg-indigo-900/40 dark:text-indigo-200'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600'
                        }`}
                        onClick={() => startRecording(id)}
                        onBlur={() => setRecordingAction((old) => (old === id ? null : old))}
                        aria-label={t('hotkeys.changeAction', { action: name, key: formatHotkey(hotkeyConfig[id]) })}
                      >
                        {isRecording ? t('hotkeys.recording') : formatHotkey(hotkeyConfig[id])}
                      </button>
                    </div>
                  </div>
                  {isRecording && error && (
                    <span role="alert" className="mt-1.5 self-end text-xs text-red-500 dark:text-red-400">
                      {error}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
          <span className={styles.sectionDescription}>{t('hotkeys.fixedNote')}</span>
        </div>
        <button
          className="ml-4 rounded-md px-3 py-1.5 text-sm text-indigo-500 outline-none transition-colors hover:bg-indigo-50 focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:cursor-default disabled:text-gray-400 disabled:hover:bg-transparent dark:text-indigo-300 dark:hover:bg-gray-700 dark:disabled:text-gray-500"
          type="button"
          disabled={isDefault}
          onClick={() => setHotkeyConfig({ ...defaultHotkeyConfig })}
        >
          {t('hotkeys.reset')}
        </button>
      </div>
    </SettingScroll>
  )
}
