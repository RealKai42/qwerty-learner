import React from 'react'

const InfoBox: React.FC<InfoBoxProps> = ({ info, description, widest }) => {
  return (
    <div className="flex items-baseline gap-1.5">
      {/* The widest number is below, without height, and holds the place. */}
      <span
        data-widest={widest}
        className="flex flex-col items-end text-lg font-semibold text-foreground tabular-nums after:invisible after:h-0 after:overflow-hidden after:content-[attr(data-widest)]"
      >
        {info}
      </span>
      <span className="text-sm text-muted-foreground">{description}</span>
    </div>
  )
}

export default React.memo(InfoBox)

export type InfoBoxProps = {
  info: string
  description: string
  /** The place that the number has from the start. A row that moves with every new digit takes the eye off the word. */
  widest: string
}
