import { loadShareFonts } from '@/components/ShareCard/fonts'
import type { Card } from '@/components/ShareCard/layout'
import type { Assets } from '@/components/ShareCard/paint'
import { SAVED_SCALE, loadLogo, measure, paintCard } from '@/components/ShareCard/paint'
import { getYearPosters } from '@/pages/Analysis/share/getYearPosters'
import type { Poster } from '@/pages/Analysis/share/posters'
import { layoutPoster } from '@/pages/Analysis/share/posters'
import { collectStats } from '@/pages/Analysis/stats/collect'
import { toDay } from '@/utils/review/schedule'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** Prototype: only draws the pictures one after the other, so that they can be saved. */
export default function YearReview() {
  const { t, i18n } = useTranslation()
  const [data, setData] = useState<{ posters: Poster[]; assets: Assets }>()
  useEffect(() => {
    Promise.all([collectStats(2026), loadLogo(), loadShareFonts()]).then(([stats, assets]) =>
      setData({ posters: getYearPosters(stats, 2026, toDay(new Date()), t, i18n.language), assets }),
    )
  }, [t, i18n.language])
  if (!data) return null
  const today = new Date()
  const date = today.getFullYear() > 2026 ? '2026.12.31' : `2026.${today.getMonth() + 1}.${today.getDate()}`
  return (
    <div id="year" data-count={data.posters.length}>
      {data.posters.map((poster) => (
        <Picture
          key={poster.kind}
          kind={poster.kind}
          card={layoutPoster(poster, { date, slogan: t('about.slogan') }, measure)}
          assets={data.assets}
        />
      ))}
    </div>
  )
}

function Picture({ kind, card, assets }: { kind: string; card: Card; assets: Assets }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (ref.current) paintCard(ref.current, card, assets, SAVED_SCALE)
  }, [card, assets])
  return <canvas ref={ref} data-kind={kind} data-background={card.background} />
}
