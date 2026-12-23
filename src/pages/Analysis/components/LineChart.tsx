import Plot from './Plot'

type Point = { x: number; y: number; tip: string; label?: string }

type LineChartProps = {
  label: string
  points: Point[]
  range: [number, number]
  formatValue: (value: number) => string
  /** The names below the chart, at the same x as the points. */
  names: { x: number; text: string }[]
}

const HEIGHT = 180
const LEFT = 42
const RIGHT = 16
const TOP = 18
const BOTTOM = 26

export default function LineChart({ label, ...props }: LineChartProps) {
  return (
    <Plot label={label} height={HEIGHT}>
      {(width) => <Lines width={width} {...props} />}
    </Plot>
  )
}

function Lines({ width, points, range: [min, max], formatValue, names }: Omit<LineChartProps, 'label'> & { width: number }) {
  const start = points[0].x
  const length = points[points.length - 1].x - start || 1
  const toX = (x: number) => LEFT + ((width - LEFT - RIGHT) * (x - start)) / length
  const toY = (y: number) => TOP + (HEIGHT - TOP - BOTTOM) * (1 - (y - min) / (max - min))
  const last = points[points.length - 1]
  const hasMarks = points.length <= 8

  return (
    <>
      {[min, (min + max) / 2, max].map((value) => (
        <g key={value}>
          <line x1={LEFT} x2={width - RIGHT} y1={toY(value)} y2={toY(value)} stroke="var(--line)" />
          <text x={LEFT - 8} y={toY(value) + 4} textAnchor="end">
            {formatValue(value)}
          </text>
        </g>
      ))}
      {names.map(({ x, text }) => (
        // A name below the last point has no space on its right.
        <text key={x} x={x === last.x ? width : toX(x)} y={HEIGHT - 4} textAnchor={x === last.x ? 'end' : 'middle'}>
          {text}
        </text>
      ))}
      <polyline
        points={points.map(({ x, y }) => `${toX(x).toFixed(1)},${toY(y).toFixed(1)}`).join(' ')}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {(hasMarks ? points : [last]).map(({ x, y }) => (
        <circle key={x} cx={toX(x)} cy={toY(y)} r={4.5} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
      ))}
      {points.map(
        ({ x, y, label }) =>
          label && (
            <text key={x} x={toX(x)} y={toY(y) - 11} textAnchor="middle" fontWeight={500}>
              {label}
            </text>
          ),
      )}
      {points.map(({ x, tip }, i) => {
        const left = i === 0 ? toX(x) - 8 : (toX(points[i - 1].x) + toX(x)) / 2
        const right = i === points.length - 1 ? toX(x) + 8 : (toX(points[i + 1].x) + toX(x)) / 2
        return <rect key={x} x={left} y={0} width={right - left} height={HEIGHT - BOTTOM} fill="transparent" data-tip={tip} />
      })}
    </>
  )
}
