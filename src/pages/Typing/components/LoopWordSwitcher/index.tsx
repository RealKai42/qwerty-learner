import ToolPopover from '../ToolPopover'
import { TOOL_ICON } from '@/components/ui/styles'
import { loopWordConfigAtom } from '@/store'
import type { LoopWordTimesOption } from '@/typings'
import { RadioGroup } from '@headlessui/react'
import { useAtom } from 'jotai'
import IconCheck from '~icons/tabler/check'
import IconRepeat from '~icons/tabler/repeat'

const loopOptions: { times: LoopWordTimesOption; name: string }[] = [
  { times: 1, name: '不循环' },
  { times: 3, name: '3 次' },
  { times: 5, name: '5 次' },
  { times: 8, name: '8 次' },
  { times: Number.MAX_SAFE_INTEGER, name: '无限' },
]

export default function LoopWordSwitcher() {
  const [{ times: loopTimes }, setLoopWordConfig] = useAtom(loopWordConfigAtom)
  const isLooping = loopTimes !== 1

  return (
    <ToolPopover
      label="单词循环次数"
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
          每个单词练习几次
        </RadioGroup.Label>
        {loopOptions.map(({ times, name }) => (
          <RadioGroup.Option
            key={name}
            value={times}
            className="-mx-2 flex h-9 cursor-pointer items-center justify-between rounded-md px-2 text-[15px] text-gray-800 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-gray-100 dark:hover:bg-gray-700"
          >
            {name}
            <IconCheck className="hidden h-4 w-4 text-indigo-600 ui-checked:block dark:text-indigo-300" />
          </RadioGroup.Option>
        ))}
      </RadioGroup>
    </ToolPopover>
  )
}
