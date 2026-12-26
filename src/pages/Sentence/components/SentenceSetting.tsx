import { Key } from './Flow'
import { SettingChoice, SettingGroup, SettingSwitch } from '@/components/ui/setting-row'
import { TOOL_ICON } from '@/components/ui/styles'
import { useVoiceMode } from '@/hooks/useVoiceMode'
import ToolPopover from '@/pages/Typing/components/ToolPopover'
import { hotkeyConfigAtom } from '@/store'
import type { ReadingUnit } from '@/store/sentenceAtom'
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
  const [{ isReadAloud, readBy, onMistake, isStrict }, setConfig] = useAtom(sentenceConfigAtom)
  const { peek, pronounce } = useAtomValue(hotkeyConfigAtom)
  const voiceMode = useVoiceMode()
  // A setting from a backup can be anything.
  const isByWord = readBy === 'word'
  const isKept = onMistake === 'continue'

  const keys = [
    ...(peek ? [{ key: formatHotkey(peek), text: t('sentence.settings.peek') }] : []),
    { key: '↑ ↓', text: t('sentence.settings.lines') },
    { key: 'Enter', text: t('sentence.settings.skip') },
  ]

  return (
    <ToolPopover label={label} button={<IconAdjustments className={TOOL_ICON} />} align="end">
      <SettingGroup>
        <SettingSwitch
          label={t('sentence.settings.readAloud')}
          description={
            pronounce ? t('sentence.settings.readAloudHint', { key: formatHotkey(pronounce) }) : t('sentence.settings.readAloudHintNoKey')
          }
          checked={isReadAloud}
          onChange={(isReadAloud) => setConfig((old) => ({ ...old, isReadAloud }))}
        />
        <SettingChoice<ReadingUnit>
          label={t('sentence.settings.readBy')}
          description={t(
            isByWord
              ? voiceMode === 'unavailable'
                ? 'sentence.settings.readByWordOffline'
                : 'sentence.settings.readByWord'
              : voiceMode === 'unavailable'
              ? 'sentence.settings.readAloudNoVoice'
              : voiceMode === 'words'
              ? 'sentence.settings.readAloudWords'
              : 'sentence.settings.readBySentence',
          )}
          options={[
            { value: 'sentence', name: t('sentence.settings.sentence') },
            { value: 'word', name: t('sentence.settings.word') },
          ]}
          value={isByWord ? 'word' : 'sentence'}
          onChange={(readBy) => setConfig((old) => ({ ...old, readBy }))}
        />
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
