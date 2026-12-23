import alipay from '@/assets/alipay.jpg'
import a6 from '@/assets/qrCord/a6.png'
import a12 from '@/assets/qrCord/a12.png'
import a36 from '@/assets/qrCord/a36.png'
import a50 from '@/assets/qrCord/a50.png'
import a66 from '@/assets/qrCord/a66.png'
import w6 from '@/assets/qrCord/w6.png'
import w12 from '@/assets/qrCord/w12.png'
import w36 from '@/assets/qrCord/w36.png'
import w50 from '@/assets/qrCord/w50.png'
import w66 from '@/assets/qrCord/w66.png'
import weChat from '@/assets/weChat.jpg'

/** The payer types the amount for 'custom'. */
export type Amount = 6 | 12 | 36 | 50 | 66 | 'custom'

export const AMOUNTS: Amount[] = [6, 12, 36, 50, 66, 'custom']

export const DEFAULT_AMOUNT: Amount = 12
/** For the moments that take months to reach. */
export const MILESTONE_AMOUNT: Amount = 50
const GOLD_FROM = 50

/** [Alipay, WeChat] */
export const QR_CODES: Record<Amount, [string, string]> = {
  6: [a6, w6],
  12: [a12, w12],
  36: [a36, w36],
  50: [a50, w50],
  66: [a66, w66],
  custom: [alipay, weChat],
}

/** The keycap is only decoration. An unknown amount gets the golden one, because nobody has to prove a payment. */
export const isGoldAmount = (amount?: Amount) => amount === 'custom' || (amount !== undefined && amount >= GOLD_FROM)
