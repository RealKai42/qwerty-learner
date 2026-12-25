import dayjs from 'dayjs'

export type ShareDays = {
  /** Days in a row up to today. */
  streak: number
  /** All days with practice. */
  total: number
  /** Whether there was practice on each of the last 28 days. Today is the last. */
  recentDays: boolean[]
  /** Of today. Monday is 0. */
  weekday: number
}

const RECENT_DAYS = 28
/** A few days in a row are no streak yet. Below this, the picture counts all days of practice instead. */
export const MIN_STREAK = 3

/** `days` are the days with practice, as `YYYY-MM-DD`. The picture is made after practice, so today always counts. */
export function toShareDays(days: Iterable<string>, today: string): ShareDays {
  const practiced = new Set(days).add(today)
  const now = dayjs(today)
  let streak = 0
  for (let day = now; practiced.has(day.format('YYYY-MM-DD')); day = day.subtract(1, 'day')) streak += 1
  const recentDays = Array.from({ length: RECENT_DAYS }, (_, index) =>
    practiced.has(now.subtract(RECENT_DAYS - 1 - index, 'day').format('YYYY-MM-DD')),
  )
  return { streak, total: practiced.size, recentDays, weekday: (now.day() + 6) % 7 }
}

/** Minutes and seconds, with the hours before them once there are some. */
export function formatTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds))
  const pad = (part: number) => String(part).padStart(2, '0')
  const [hours, minutes] = [Math.floor(whole / 3600), Math.floor((whole % 3600) / 60)]
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(whole % 60)}` : `${pad(minutes)}:${pad(whole % 60)}`
}

const MAX_NAME_LENGTH = 60

/** A name that says what the picture is of, without the characters that a file name cannot have. */
export function getFileName(day: string, name: string, part?: string): string {
  const title = [name, part]
    .filter(Boolean)
    .join(' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return `Qwerty Learner ${day} ${Array.from(title).slice(0, MAX_NAME_LENGTH).join('')}`.trim() + '.png'
}
