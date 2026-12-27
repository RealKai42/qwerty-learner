import React from 'react'

const InfoBox: React.FC<InfoBoxProps> = ({ info, description }) => {
  return (
    <div className="flex items-baseline gap-1.5">
      <span className="text-lg font-semibold text-foreground tabular-nums">{info}</span>
      <span className="text-sm text-muted-foreground">{description}</span>
    </div>
  )
}

export default React.memo(InfoBox)

export type InfoBoxProps = {
  info: string
  description: string
}
