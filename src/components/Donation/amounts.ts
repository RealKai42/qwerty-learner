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
const SPECIAL_FROM = 50

/** What the servers cost, in yuan: about 120 a month. */
export const SERVER_COST_PER_DAY = 4

/** How long an amount pays for the servers, in half days. */
export const toServerDays = (amount: number) => Math.round((amount / SERVER_COST_PER_DAY) * 2) / 2

/** [Alipay, WeChat] */
export const QR_CODES: Record<Amount, [string, string]> = {
  6: [a6, w6],
  12: [a12, w12],
  36: [a36, w36],
  50: [a50, w50],
  66: [a66, w66],
  custom: [alipay, weChat],
}

/** What the Alipay codes above say. A phone cannot scan its own screen, but it can open the link. Change both together. */
export const ALIPAY_LINKS: Record<Amount, string> = {
  6: 'https://qr.alipay.com/fkx11660leiot2zensw8sb2',
  12: 'https://qr.alipay.com/fkx14678mrldbcuukzcjl01',
  36: 'https://qr.alipay.com/fkx18402yvppwpng56jbv9c',
  50: 'https://qr.alipay.com/fkx19476vufz7veyoqfri7f',
  66: 'https://qr.alipay.com/fkx18707sdt8ivya47mkwbf',
  custom: 'https://qr.alipay.com/03613139n5ojtglcbhxapd5',
}

/** The site never learns a custom amount, so it gets the standard picture. Otherwise 1 yuan would get more than 36. */
export const isSpecialAmount = (amount?: Amount) => typeof amount === 'number' && amount >= SPECIAL_FROM
