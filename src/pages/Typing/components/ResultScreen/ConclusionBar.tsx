import classNames from 'classnames'
import type { TFunction } from 'i18next'
import type { ElementType, SVGAttributes } from 'react'
import { useTranslation } from 'react-i18next'
import IconExclamationTriangle from '~icons/heroicons/exclamation-triangle-solid'
import IconHandThumbUp from '~icons/heroicons/hand-thumb-up-solid'
import IconHeart from '~icons/heroicons/heart-solid'

type IconMapper = {
  icon: ElementType<SVGAttributes<SVGSVGElement>>
  className: string
  text: (t: TFunction, mistakeCount: number) => string
}

const ICON_MAPPER: IconMapper[] = [
  {
    icon: IconHeart,
    className: 'text-indigo-600',
    text: (t, mistakeCount) => (mistakeCount > 0 ? t('result.onlyWrong', { total: mistakeCount }) : t('result.allCorrect')),
  },
  {
    icon: IconHandThumbUp,
    className: 'text-indigo-600',
    text: (t) => t('result.someMistakes'),
  },
  {
    icon: IconExclamationTriangle,
    className: 'text-indigo-600',
    text: (t) => t('result.manyMistakes'),
  },
]

const ConclusionBar = ({ mistakeLevel, mistakeCount }: ConclusionBarProps) => {
  const { t } = useTranslation()
  const { icon: Icon, className, text } = ICON_MAPPER[mistakeLevel]

  return (
    <div className="flex h-10 flex-row items-center">
      <Icon className={classNames(className, 'h-5 w-5')} />
      <span className="ml-2 inline-block align-middle text-sm font-medium leading-10 text-gray-700 sm:text-sm md:text-base">
        {text(t, mistakeCount)}
      </span>
    </div>
  )
}

export type ConclusionBarProps = {
  mistakeLevel: number
  mistakeCount: number
}

export default ConclusionBar
