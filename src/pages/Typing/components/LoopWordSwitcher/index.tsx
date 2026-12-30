import ToolPopover from '../ToolPopover'
import { RadioList } from '@/components/ui/radio-list'
import { TOOL_ICON } from '@/components/ui/styles'
import { loopWordConfigAtom } from '@/store'
import type { LoopWordTimesOption } from '@/typings'
import type { TFunction } from 'i18next'
import { useAtom } from 'jotai'
import { useTranslation } from 'react-i18next'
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
          <span className="hidden xl:inline xl:[&:lang(en)]:hidden 2xl:[&:lang(en)]:inline">{t('header.loopName')}</span>
          {isLooping && <span className="text-xs font-medium tabular-nums">{loopTimes === Number.MAX_SAFE_INTEGER ? '∞' : loopTimes}</span>}
        </>
      }
    >
      <RadioList
        title={t('header.loopTimes')}
        options={LOOP_TIMES.map((value) => ({ value, name: getLoopName(t, value) }))}
        value={loopTimes}
        onChange={(times) => setLoopWordConfig((old) => ({ ...old, times }))}
      />
    </ToolPopover>
  )
}
