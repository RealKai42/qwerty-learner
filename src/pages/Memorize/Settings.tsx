import Sheet from '@/components/phone/Sheet'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { SettingChoice, SettingGroup, SettingSwitch } from '@/components/ui/setting-row'
import { ICON_BUTTON } from '@/components/ui/styles'
import { useIsPhone } from '@/hooks/useIsPhone'
import AccentRow from '@/pages/Typing/components/PronunciationSwitcher/AccentRow'
import { currentDictInfoAtom, pronunciationConfigAtom } from '@/store'
import type { MemorizeGoal, MemorizeSource } from '@/store/memorizeAtom'
import { NEW_WORD_COUNTS, memorizeConfigAtom } from '@/store/memorizeAtom'
import { useAtom, useAtomValue } from 'jotai'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconSettings from '~icons/tabler/adjustments-horizontal'

/** How many new words a day, how well to know them, and where they come from. */
export default function Settings() {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const [isOpen, setIsOpen] = useState(false)
  const title = t('memorize.settings.title')
  return (
    <>
      <button
        type="button"
        aria-label={title}
        className={ICON_BUTTON}
        onClick={(event) => {
          // Space and Enter still belong to the cards.
          if (event.detail > 0) event.currentTarget.blur()
          setIsOpen(true)
        }}
      >
        <IconSettings className="h-5 w-5" />
      </button>
      {isPhone ? (
        <Sheet isOpen={isOpen} onClose={() => setIsOpen(false)} title={title}>
          <Choices />
        </Sheet>
      ) : (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogContent aria-describedby={undefined} className="max-w-md px-6 pt-5 pb-4">
            <DialogTitle className="pb-2 text-lg font-medium text-foreground">{title}</DialogTitle>
            <Choices />
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}

function Choices() {
  const { t } = useTranslation()
  const [{ newPerDay, goal, source }, setConfig] = useAtom(memorizeConfigAtom)
  const [{ isOpen: isSoundOn }, setPronunciationConfig] = useAtom(pronunciationConfigAtom)
  const { language } = useAtomValue(currentDictInfoAtom)
  return (
    <SettingGroup>
      <SettingChoice
        label={t('memorize.settings.newPerDay')}
        description={t(`memorize.settings.load${newPerDay}`)}
        options={NEW_WORD_COUNTS.map((count) => ({ value: String(count), name: String(count) }))}
        value={String(newPerDay)}
        onChange={(value) => setConfig({ newPerDay: NEW_WORD_COUNTS.find((count) => String(count) === value) })}
      />
      <SettingChoice<MemorizeGoal>
        label={t('memorize.settings.goal')}
        description={t(`memorize.settings.${goal}Detail`)}
        options={[
          { value: 'know', name: t('memorize.settings.know') },
          { value: 'spell', name: t('memorize.settings.spell') },
        ]}
        value={goal}
        onChange={(goal) => setConfig({ goal })}
      />
      <SettingChoice<MemorizeSource>
        label={t('memorize.settings.source')}
        description={t('memorize.settings.sourceDetail')}
        options={[
          { value: 'dict', name: t('memorize.settings.dict') },
          { value: 'wordBook', name: t('memorize.settings.wordBook') },
        ]}
        value={source}
        onChange={(source) => setConfig({ source })}
      />
      <SettingSwitch
        label={t('memorize.settings.sound')}
        description={t('memorize.settings.soundDetail')}
        checked={isSoundOn}
        onChange={(isOpen) => setPronunciationConfig((old) => ({ ...old, isOpen }))}
      />
      {/* The accents are the ones of the current dictionary. */}
      {isSoundOn && language === 'en' && <AccentRow />}
    </SettingGroup>
  )
}
