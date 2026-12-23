import type { Keepsake } from './keepsake'
import { useTranslation } from 'react-i18next'

type KeepsakeCardProps = {
  keepsake: Keepsake
  /** 'special' is for donations from 50 yuan. */
  edition: 'standard' | 'special'
  /** The text of the SVG. */
  picture: string
  /** The same picture as an image, which a phone can save. */
  pngUrl?: string
}

/** The picture that thanks for a donation. It never shows the amount, and it looks the same in the dark. */
export default function KeepsakeCard({ keepsake: { design, seed }, edition, picture, pngUrl }: KeepsakeCardProps) {
  const { t } = useTranslation()
  const attributes = {
    'data-design': design,
    'data-seed': seed,
    'data-edition': edition,
    className:
      'h-[440px] w-[330px] overflow-hidden rounded-xl shadow-[0_18px_44px_rgb(10_6_50/0.32)] max-[850px]:h-80 max-[850px]:w-60 [&>svg]:h-full [&>svg]:w-full',
  }
  if (pngUrl) return <img src={pngUrl} alt={t('donate.picture')} {...attributes} />
  return <div role="img" aria-label={t('donate.picture')} {...attributes} dangerouslySetInnerHTML={{ __html: picture }} />
}
