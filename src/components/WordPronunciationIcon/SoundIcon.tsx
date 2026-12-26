import { VolumeHighIcon, VolumeIcon, VolumeLowIcon, VolumeMediumIcon } from './VolumeIcon'
import { blurUnlessTabbed } from '@/utils/hotkeys'
import type { MouseEventHandler } from 'react'
import { useEffect, useState } from 'react'
import IconVolumeOff from '~icons/tabler/volume-off'

const volumeIcons = [VolumeIcon, VolumeLowIcon, VolumeMediumIcon, VolumeHighIcon]

export const SoundIcon = ({ duration = 500, animated = false, onClick, iconClassName, className, label, error }: SoundIconProps) => {
  const [animationFrameIndex, setAnimationFrameIndex] = useState(0)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const index = animated ? (animationFrameIndex < volumeIcons.length - 1 ? animationFrameIndex + 1 : 0) : 0

      setAnimationFrameIndex(index)
    }, duration)

    return () => {
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animated, animationFrameIndex])

  const Icon = error ? IconVolumeOff : volumeIcons[animationFrameIndex]

  return (
    <button
      type="button"
      aria-label={label}
      aria-description={error}
      className={`focus:outline-none dark:fill-gray-400 dark:opacity-80 ${className}`}
      onClick={(e) => {
        onClick?.(e)
        // A focused button would take the next Space from the word.
        blurUnlessTabbed(e.currentTarget)
      }}
    >
      <Icon className={iconClassName} />
    </button>
  )
}

export type SoundIconProps = {
  animated?: boolean
  duration?: number
  onClick?: MouseEventHandler<HTMLButtonElement>
  iconClassName?: string
  className?: string
  label?: string
  /** Why the sound cannot be played. */
  error?: string
}
