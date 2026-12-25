import type { PosterKind, SharePoster } from './posters'
import { layoutPoster } from './posters'
import PictureDialog from '@/components/ShareCard/PictureDialog'
import { getFileName } from '@/components/ShareCard/days'
import { loadShareFonts } from '@/components/ShareCard/fonts'
import type { Assets } from '@/components/ShareCard/paint'
import { loadLogo, measure } from '@/components/ShareCard/paint'
import dayjs from 'dayjs'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

type StatsShareDialogProps = {
  onClose: () => void
  posters: SharePoster[]
  /** The one to show first. */
  initialKind: PosterKind
}

/** The share pictures of the statistics, one for each thing that the data of the user can say. */
export default function StatsShareDialog({ onClose, posters, initialKind }: StatsShareDialogProps) {
  const { t } = useTranslation()
  const [kind, setKind] = useState(initialKind)
  const [assets, setAssets] = useState<Assets>()
  const [hasFailed, setHasFailed] = useState(false)

  // The pictures measure their texts, so nothing is laid out before the fonts are there.
  useEffect(() => {
    let isCurrent = true
    Promise.all([loadLogo(), loadShareFonts()]).then(
      ([assets]) => isCurrent && setAssets(assets),
      () => isCurrent && setHasFailed(true),
    )
    return () => {
      isCurrent = false
    }
  }, [])

  const options = useMemo(() => {
    if (!assets) return []
    const common = { date: dayjs().format('YYYY.MM.DD'), slogan: t('about.slogan') }
    return posters.map((poster) => ({
      id: poster.kind,
      name: t(`analysis.share.names.${poster.kind}`),
      card: layoutPoster(poster, common, measure),
    }))
  }, [assets, posters, t])

  const poster = posters.find((poster) => poster.kind === kind)
  const name = poster?.kind === 'dict' ? poster.name : t(`analysis.share.names.${kind}`)
  const getName = useCallback(() => getFileName(dayjs().format('YYYY-MM-DD'), name), [name])

  return (
    <PictureDialog
      isOpen
      onClose={onClose}
      title={t('analysis.share.title')}
      groupLabel={t('analysis.share.pick')}
      options={options}
      selected={kind}
      onSelect={setKind}
      assets={assets}
      alt={t('analysis.share.picture', { text: poster?.summary ?? name })}
      getFileName={getName}
      trackedStyle={`stats-${kind}`}
      hasFailed={hasFailed}
    />
  )
}
