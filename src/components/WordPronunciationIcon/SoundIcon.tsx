import { VolumeHighIcon, VolumeIcon, VolumeLowIcon, VolumeMediumIcon } from './VolumeIcon'
import { useIsPhone } from '@/hooks/useIsPhone'
import { blurUnlessTabbed } from '@/utils/hotkeys'
import { cn } from '@/utils/ui'
import type { MouseEventHandler } from 'react'
import { useEffect, useState } from 'react'
import IconVolume from '~icons/tabler/volume'
import IconVolumeOff from '~icons/tabler/volume-off'

const volumeIcons = [VolumeIcon, VolumeLowIcon, VolumeMediumIcon, VolumeHighIcon]

type SoundPictureProps = Pick<SoundIconProps, 'animated' | 'duration' | 'error'> & { className?: string }

/** The loudspeaker alone, for a button that has more to show. */
export const SoundPicture = ({ duration = 500, animated = false, error, className }: SoundPictureProps) => {
  const isPhone = useIsPhone()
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

  // The lists of a phone have the same loudspeaker.
  const Icon = error ? IconVolumeOff : isPhone && !animated ? IconVolume : volumeIcons[animationFrameIndex]
  // While it plays, each picture replaces the last one. A pointer on it would lose its click or its way out of the button.
  return <Icon className={cn('pointer-events-none', className)} />
}

export const SoundIcon = ({ duration, animated, onClick, iconClassName, className, label, error }: SoundIconProps) => {
  return (
    <button
      type="button"
      aria-label={label}
      aria-description={error}
      className={`focus:outline-hidden dark:fill-gray-400 dark:opacity-80 ${className}`}
      onClick={(e) => {
        onClick?.(e)
        // A focused button would take the next Space from the word.
        blurUnlessTabbed(e.currentTarget)
      }}
    >
      <SoundPicture duration={duration} animated={animated} error={error} className={iconClassName} />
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
