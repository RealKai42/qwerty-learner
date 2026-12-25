import { useTranslation } from 'react-i18next'

const FINGERS = ['pinky', 'ring', 'middle', 'index', 'thumb'] as const
type Finger = (typeof FINGERS)[number]

/** A key that rests under its finger is a shade deeper than the keys the finger reaches for. */
const COLORS: Record<Finger, { reach: string; rest: string }> = {
  pinky: {
    reach: 'bg-amber-100 text-amber-900 dark:bg-amber-400/20 dark:text-amber-100',
    rest: 'bg-amber-200 text-amber-950 dark:bg-amber-400/40 dark:text-amber-50',
  },
  ring: {
    reach: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-400/20 dark:text-emerald-100',
    rest: 'bg-emerald-200 text-emerald-950 dark:bg-emerald-400/40 dark:text-emerald-50',
  },
  middle: {
    reach: 'bg-sky-100 text-sky-900 dark:bg-sky-400/20 dark:text-sky-100',
    rest: 'bg-sky-200 text-sky-950 dark:bg-sky-400/40 dark:text-sky-50',
  },
  index: {
    reach: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-400/20 dark:text-indigo-100',
    rest: 'bg-indigo-200 text-indigo-950 dark:bg-indigo-400/40 dark:text-indigo-50',
  },
  thumb: {
    reach: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
    rest: 'bg-gray-200 text-gray-700 dark:bg-gray-600 dark:text-gray-200',
  },
}

type Key = { label: string; finger?: Finger; width?: number; rest?: boolean; bump?: boolean; align?: 'left' | 'right' }

const letters = (keys: string, fingers: Finger[], restKeys = ''): Key[] =>
  keys.split('').map((label, index) => ({ label, finger: fingers[index], rest: restKeys.includes(label) }))

// From the left little finger to the right one. The index fingers have two columns each.
const COLUMNS: Finger[] = ['pinky', 'ring', 'middle', 'index', 'index', 'index', 'index', 'middle', 'ring', 'pinky', 'pinky', 'pinky']

const ROWS: Key[][] = [
  [
    { label: '`', finger: 'pinky' },
    ...letters('1234567890-=', COLUMNS),
    { label: '⌫', finger: 'pinky', width: 2, align: 'right' },
  ],
  [
    { label: 'Tab', finger: 'pinky', width: 1.5, align: 'left' },
    ...letters('QWERTYUIOP[]', COLUMNS),
    { label: '\\', finger: 'pinky', width: 1.5 },
  ],
  [
    { label: 'Caps', finger: 'pinky', width: 1.75, align: 'left' },
    ...letters("ASDFGHJKL;'", COLUMNS, 'ASDFJKL;').map((key) => ({ ...key, bump: key.label === 'F' || key.label === 'J' })),
    { label: 'Enter', finger: 'pinky', width: 2.25, align: 'right' },
  ],
  [
    { label: 'Shift', finger: 'pinky', width: 2.25, align: 'left' },
    ...letters('ZXCVBNM,./', COLUMNS),
    { label: 'Shift', finger: 'pinky', width: 2.75, align: 'right' },
  ],
  [
    { label: '', width: 1.25 },
    { label: '', width: 1.25 },
    { label: '', width: 1.25 },
    { label: 'Space', finger: 'thumb', width: 6.25, rest: true },
    { label: '', width: 1.25 },
    { label: '', width: 1.25 },
    { label: '', width: 1.25 },
    { label: '', width: 1.25 },
  ],
]

const NO_FINGER = 'bg-gray-50 dark:bg-gray-700/40'

/** Which finger presses which key. Drawn here, so that it is sharp at any size and has its own colours in the dark. */
export default function Keyboard() {
  const { t } = useTranslation()

  return (
    <div>
      <div className="flex flex-col gap-1.5" role="img" aria-label={t('header.finger.picture')}>
        {ROWS.map((row, index) => (
          <div key={index} className="flex gap-1.5">
            {row.map(({ label, finger, width = 1, rest, bump, align }, keyIndex) => (
              <span
                key={keyIndex}
                data-finger={finger}
                style={{ flex: `${width} 0 0` }}
                className={`relative flex h-10 min-w-0 items-center rounded-md px-2 font-mono ${
                  label.length > 1 ? 'text-[11px]' : 'text-sm'
                } ${align === 'left' ? 'justify-start' : align === 'right' ? 'justify-end' : 'justify-center'} ${
                  finger ? COLORS[finger][rest ? 'rest' : 'reach'] : NO_FINGER
                } ${rest ? 'font-semibold' : ''}`}
              >
                {label}
                {bump && <span className="absolute bottom-1.5 left-1/2 h-0.5 w-2.5 -translate-x-1/2 rounded-full bg-current opacity-60" />}
              </span>
            ))}
          </div>
        ))}
      </div>

      <ul className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] text-gray-600 dark:text-gray-300">
        {FINGERS.map((finger) => (
          <li key={finger} className="flex items-center gap-1.5">
            <span className={`h-3.5 w-3.5 rounded ${COLORS[finger].rest}`} />
            {t(`header.finger.${finger}`)}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-center text-[13px] leading-5 text-gray-500 dark:text-gray-400">{t('header.finger.rest')}</p>
    </div>
  )
}
