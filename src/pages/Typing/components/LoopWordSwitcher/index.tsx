import ToolPopover from '../ToolPopover'
import { TOOL_ICON } from '@/components/ui/styles'
import { loopWordConfigAtom } from '@/store'
import type { LoopWordTimesOption } from '@/typings'
import { RadioGroup } from '@headlessui/react'
import type { TFunction } from 'i18next'
import { useAtom } from 'jotai'
import { useTranslation } from 'react-i18next'
import IconCheck from '~icons/tabler/check'
import IconRepeat from '~icons/tabler/repeat'

export const LOOP_TIMES: LoopWordTimesOption[] = [1, 3, 5, 8, Number.MAX_SAFE_INTEGER]

export function getLoopName(t: TFunction, times: number): string {
  if (times === 1) return t('header.loopOff')
  return times === Number.MAX_SAFE_INTEGER ? t('header.loopInfinite') : t('header.loopCount', { times })
}

export default function LoopWordSwitcher() {
  const { t } = useTranslation()
  const [{ times: loopTimes }, setLoopWordConfig] = useAtom(loopWordConfigAtom)
  const isLooping = loopTimes !== 1

  return (
    <ToolPopover
      label={t('header.loop')}
      isOn={isLooping}
      button={
        <>
          <IconRepeat className={TOOL_ICON} />
          {isLooping && <span className="text-xs font-medium tabular-nums">{loopTimes === Number.MAX_SAFE_INTEGER ? '∞' : loopTimes}</span>}
        </>
      }
    >
      <RadioGroup value={loopTimes} onChange={(times: number) => setLoopWordConfig((old) => ({ ...old, times }))}>
        <RadioGroup.Label className="block py-2 text-[13px] font-medium text-gray-500 dark:text-gray-400">
          {t('header.loopTimes')}
        </RadioGroup.Label>
        {LOOP_TIMES.map((times) => (
          <RadioGroup.Option
            key={times}
            value={times}
            className="-mx-2 flex h-9 cursor-pointer items-center justify-between rounded-md px-2 text-[15px] text-gray-800 hover:bg-gray-100 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-gray-100 dark:hover:bg-gray-700"
          >
            {getLoopName(t, times)}
            <IconCheck className="hidden h-4 w-4 text-indigo-600 ui-checked:block dark:text-indigo-300" />
          </RadioGroup.Option>
        ))}
      </RadioGroup>
    </ToolPopover>
  )
}
