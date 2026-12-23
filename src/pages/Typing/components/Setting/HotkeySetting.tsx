import SettingScroll from './SettingScroll'
import styles from './index.module.css'
import { hotkeyConfigAtom } from '@/store'
import type { HotkeyAction } from '@/utils/hotkeys'
import { defaultHotkeyConfig, formatHotkey, hotkeyActions, readHotkey } from '@/utils/hotkeys'
import { useAtom } from 'jotai'
import { useEffect, useState } from 'react'

export default function HotkeySetting() {
  const [hotkeyConfig, setHotkeyConfig] = useAtom(hotkeyConfigAtom)
  const [recordingAction, setRecordingAction] = useState<HotkeyAction | null>(null)
  const [error, setError] = useState('')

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
        setError(`${formatHotkey(result.hotkey)} 已用于「${usedBy.name}」`)
        return
      }
      setHotkeyConfig((old) => ({ ...old, [recordingAction]: result.hotkey }))
      setRecordingAction(null)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [recordingAction, hotkeyConfig, setHotkeyConfig])

  const startRecording = (action: HotkeyAction) => {
    setError('')
    setRecordingAction(action)
  }

  return (
    <SettingScroll>
      <div className={styles.tabContent}>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>练习页快捷键</span>
          <span className={styles.sectionDescription}>
            点击快捷键后按下新的组合，按 Esc 取消。部分组合会被浏览器占用，无法使用。Enter 和章节结算页的快捷键不能修改
          </span>
          {hotkeyActions.map(({ id, name }) => {
            const isRecording = recordingAction === id
            return (
              <div key={id} className={styles.block}>
                <div className="flex w-full items-center justify-between">
                  <span className={styles.blockLabel}>{name}</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      className="text-xs text-gray-400 hover:text-indigo-500 disabled:invisible"
                      disabled={hotkeyConfig[id] === ''}
                      onClick={() => setHotkeyConfig((old) => ({ ...old, [id]: '' }))}
                      aria-label={`清除快捷键：${name}`}
                    >
                      清除
                    </button>
                    <button
                      type="button"
                      className={`h-8 min-w-[11rem] rounded-md border px-3 text-sm outline-none ${
                        isRecording
                          ? 'border-indigo-500 text-indigo-500'
                          : 'border-gray-300 text-gray-600 hover:border-indigo-400 dark:border-gray-600'
                      }`}
                      onClick={() => startRecording(id)}
                      onBlur={() => setRecordingAction((old) => (old === id ? null : old))}
                      aria-label={`修改快捷键：${name}`}
                    >
                      {isRecording ? '请按下新的快捷键' : formatHotkey(hotkeyConfig[id])}
                    </button>
                  </div>
                </div>
                {isRecording && error && (
                  <span role="alert" className="self-end text-xs text-red-500">
                    {error}
                  </span>
                )}
              </div>
            )
          })}
        </div>
        <button className="my-btn-primary ml-4" type="button" onClick={() => setHotkeyConfig({ ...defaultHotkeyConfig })}>
          恢复默认快捷键
        </button>
      </div>
    </SettingScroll>
  )
}
