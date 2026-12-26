import { Key } from './Flow'
import VoiceSettings from './VoiceSettings'
import { SettingGroup, SettingSwitch } from '@/components/ui/setting-row'
import { TOOL_ICON } from '@/components/ui/styles'
import ToolPopover from '@/pages/Typing/components/ToolPopover'
import { hotkeyConfigAtom } from '@/store'
import { sentenceConfigAtom } from '@/store/sentenceAtom'
import { formatHotkey } from '@/utils/hotkeys'
import { useAtom, useAtomValue } from 'jotai'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import IconAdjustments from '~icons/tabler/adjustments-horizontal'

type SentenceSettingProps = {
  label: string
  /** The settings that only this page has. */
  children?: ReactNode
}

export default function SentenceSetting({ label, children }: SentenceSettingProps) {
  const { t } = useTranslation()
  const [{ onMistake, isStrict }, setConfig] = useAtom(sentenceConfigAtom)
  const { peek } = useAtomValue(hotkeyConfigAtom)
  // A setting from a backup can be anything.
  const isKept = onMistake === 'continue'

  const keys = [
    ...(peek ? [{ key: formatHotkey(peek), text: t('sentence.settings.peek') }] : []),
    { key: '↑ ↓', text: t('sentence.settings.lines') },
    { key: 'Enter', text: t('sentence.settings.skip') },
  ]

  return (
    <ToolPopover label={label} button={<IconAdjustments className={TOOL_ICON} />} align="end">
      <SettingGroup>
        <VoiceSettings />
        {children}
        <SettingSwitch
          label={t('sentence.settings.keep')}
          description={t(isKept ? 'sentence.settings.keepOn' : 'sentence.settings.keepOff')}
          checked={isKept}
          onChange={(isKept) => setConfig((old) => ({ ...old, onMistake: isKept ? 'continue' : 'clear' }))}
        />
        <SettingSwitch
          label={t('sentence.settings.strict')}
          description={t(isStrict ? 'sentence.settings.strictOn' : 'sentence.settings.strictOff')}
          checked={isStrict}
          onChange={(isStrict) => setConfig((old) => ({ ...old, isStrict }))}
        />
        <div className="py-3">
          <p className="pb-2 text-[13px] font-medium text-gray-500 dark:text-gray-400">{t('sentence.settings.keys')}</p>
          <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-[13px] text-gray-700 dark:text-gray-200">
            {keys.map(({ key, text }) => (
              <div key={key} className="contents">
                <dt>
                  <Key name={key} />
                </dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </SettingGroup>
    </ToolPopover>
  )
}
