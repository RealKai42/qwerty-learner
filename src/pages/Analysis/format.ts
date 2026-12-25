import i18n from '@/i18n'

const getLocale = () => (i18n.language === 'en' ? 'en' : 'zh-CN')

export const formatNumber = (value: number) => value.toLocaleString(getLocale())
export const formatPercent = (share: number, digits = 0) => `${(share * 100).toFixed(digits)}%`
/** From milliseconds. */
export const formatSeconds = (time: number) => i18n.t('analysis.seconds', { value: (time / 1000).toFixed(2) })

/** A day counted from 1970 in the time zone of the user, as a date whose UTC parts are the local ones. */
export const toDate = (day: number) => new Date(day * 86_400_000)

/** Chinese text has a space between a number and the characters around it, here as on the rest of the site: 12 月 25 日. */
const spaceNumbers = (text: string) => text.replace(/(\d)([年月日])/g, '$1 $2').replace(/([年月])(\d)/g, '$1 $2')

export function formatDay(day: number, today: number) {
  const isThisYear = toDate(day).getUTCFullYear() === toDate(today).getUTCFullYear()
  return spaceNumbers(
    toDate(day).toLocaleDateString(getLocale(), {
      year: isThisYear ? undefined : 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }),
  )
}

export const formatMonth = (day: number) => toDate(day).toLocaleDateString(getLocale(), { month: 'short', timeZone: 'UTC' })

/** From seconds, in hours from an hour on. */
export function formatDuration(seconds: number): { value: string; unit: string } {
  const hours = seconds / 3600
  return hours >= 1
    ? { value: hours.toFixed(1), unit: i18n.t('analysis.totals.hours') }
    : { value: `${Math.round(seconds / 60)}`, unit: i18n.t('analysis.totals.minutes') }
}
