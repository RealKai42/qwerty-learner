import { Segmented } from '@/components/ui/segmented'
import type { TextView } from '@/utils/db/study'
import { useTranslation } from 'react-i18next'

/** The same text to read, or to type. */
export default function ViewSwitch({ value, onChange }: { value: TextView; onChange: (view: TextView) => void }) {
  const { t } = useTranslation()
  return (
    <Segmented
      label={t('study.view.label')}
      options={[
        { value: 'read', name: t('study.view.read') },
        { value: 'type', name: t('study.view.type') },
      ]}
      value={value}
      onChange={onChange}
    />
  )
}
