import sticker2 from '@/assets/sticker2.jpg'
import sticker1 from '@/assets/sticker.jpg'
import { useTranslation } from 'react-i18next'
import { Tooltip } from 'react-tooltip'
import 'react-tooltip/dist/react-tooltip.css'
import IconInfo from '~icons/ic/outline-info'
import SolarStickerSmileSquareOutline from '~icons/solar/sticker-smile-square-outline'

export const StickerButton = ({ className }: { className?: string }) => {
  const { t } = useTranslation()
  return (
    <>
      <div
        data-tooltip-id="sticker-btn"
        className={`w-max cursor-pointer rounded border-2 border-dashed border-gray-300 p-1.5 indent-0 text-sm font-bold text-gray-500 transition-all hover:border-indigo-500 hover:text-indigo-500
        dark:text-gray-300
        ${className}`}
      >
        <SolarStickerSmileSquareOutline className="mb-[2px] mr-2 inline-block text-sm " />
        {t('donate.viewStickers')}
      </div>
      <Tooltip
        id="sticker-btn"
        opacity={1}
        className="flex flex-col items-center justify-center gap-2 rounded-lg !bg-gray-100 !p-4 shadow-lg shadow-gray-300 
        dark:!bg-gray-800 dark:text-gray-300 dark:shadow-lg dark:shadow-gray-700"
      >
        <div className="flex gap-2">
          <img src={sticker1} alt="alipay" className=" h-44 rounded shadow-lg shadow-gray-300 dark:shadow-gray-700" />
          <img src={sticker2} alt="alipay" className=" h-44 rounded shadow-lg shadow-gray-300 dark:shadow-gray-700" />
        </div>
        <span className="mt-3 text-xs font-bold text-gray-500">
          <IconInfo className="mb-[3px] mr-1 inline-block" />
          {t('donate.stickerNotice')}
        </span>
      </Tooltip>
    </>
  )
}
