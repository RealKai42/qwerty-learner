import Tooltip from '@/components/Tooltip'
import { changeInterfaceLanguage } from '@/i18n'
import { useTranslation } from 'react-i18next'

export default function LanguageSwitcher() {
  const { i18n } = useTranslation()
  // The button is written in the language it switches to, so people who cannot read the current one can find it.
  const next =
    i18n.language === 'en'
      ? ({ id: 'zh', short: '中', label: '切换为中文' } as const)
      : ({ id: 'en', short: 'EN', label: 'Switch to English' } as const)

  return (
    <Tooltip className="h-7 w-7" content={next.label}>
      <button
        className="flex h-7 w-7 items-center justify-center rounded text-sm font-bold text-indigo-500 transition-colors duration-300 ease-in-out hover:bg-indigo-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        type="button"
        onClick={(e) => {
          changeInterfaceLanguage(next.id)
          e.currentTarget.blur()
        }}
        aria-label={next.label}
      >
        {next.short}
      </button>
    </Tooltip>
  )
}
