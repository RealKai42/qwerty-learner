import type { TextStats } from './stats/collectTexts'
import type { TFunction } from 'i18next'

/** The speed says where it is from when the user types in both places. */
export const getCopySpeedName = ({ from }: TextStats['sentenceCopy'], t: TFunction) =>
  t(
    from === 'phone'
      ? 'analysis.texts.copySpeedOnPhone'
      : from === 'computer'
        ? 'analysis.texts.copySpeedOnComputer'
        : 'analysis.texts.copySpeed',
  )
