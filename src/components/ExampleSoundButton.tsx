import Tooltip from './Tooltip'
import { SoundIcon } from './WordPronunciationIcon/SoundIcon'
import type { useExampleReader } from '@/hooks/useExampleReader'
import { useTranslation } from 'react-i18next'

type ExampleSoundButtonProps = { sound: Pick<ReturnType<typeof useExampleReader>, 'isReading' | 'hasFailed' | 'toggle'>; hotkey?: string }

/** The speaker after an example. */
export default function ExampleSoundButton({ sound: { isReading, hasFailed, toggle }, hotkey }: ExampleSoundButtonProps) {
  const { t } = useTranslation()
  return (
    <span className="inline-block align-middle" onClick={(event) => event.stopPropagation()}>
      <Tooltip content={t(hasFailed ? 'example.readFailed' : 'example.read')} hotkey={hasFailed ? undefined : hotkey} placement="bottom">
        <SoundIcon
          animated={isReading}
          onClick={toggle}
          label={t('example.read')}
          error={hasFailed ? t('example.readFailed') : undefined}
          className="-my-1.5 block h-8 w-8 cursor-pointer text-muted-foreground phone:-my-2.5 phone:h-11 phone:w-11"
          iconClassName="mx-auto h-[18px] w-[18px]"
        />
      </Tooltip>
    </span>
  )
}
