import { useElementWidth } from '../hooks/useElementWidth'
import type { ReactNode } from 'react'
import { useRef } from 'react'

type PlotProps = {
  label: string
  height: number | ((width: number) => number)
  /** Draws for a width in pixels, so that the text keeps its size in a narrow window. */
  children: (width: number) => ReactNode
}

export default function Plot({ label, height, children }: PlotProps) {
  const ref = useRef<HTMLDivElement>(null)
  const width = useElementWidth(ref)
  const pixels = typeof height === 'number' ? height : height(width)
  return (
    <div ref={ref} style={{ height: pixels }}>
      {width > 0 && (
        <svg role="img" aria-label={label} width={width} height={pixels} className="block overflow-visible">
          {children(width)}
        </svg>
      )}
    </div>
  )
}
