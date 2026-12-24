import { useTranslation } from 'react-i18next'

const FIRST_PART = '为键盘工作者设计的'

/** What this site is, in one line or two. Chinese breaks only after the first part. */
export default function Slogan() {
  const { t } = useTranslation()
  const slogan = t('about.slogan')
  const isSplit = slogan.startsWith(FIRST_PART)
  return (
    <span className="[text-wrap:balance] [word-break:keep-all]">
      {isSplit && FIRST_PART}
      {isSplit && <wbr />}
      {isSplit ? slogan.slice(FIRST_PART.length) : slogan}
    </span>
  )
}
