import HintSwitcher from '../../Sentence/components/HintSwitcher'
import ReadAloudButton from '../../Sentence/components/ReadAloudButton'
import SentenceSetting from '../../Sentence/components/SentenceSetting'
import type { Article, Results } from '../article'
import ViewSwitch from '../study/components/ViewSwitch'
import { ArticleNameButton, PartButton } from './ArticleButtons'
import { ShellHeader } from '@/components/PageShell'
import Tooltip from '@/components/Tooltip'
import { SettingSwitch } from '@/components/ui/setting-row'
import { TOOL_BUTTON, TOOL_ICON, TOOL_OFF } from '@/components/ui/styles'
import MoreMenu from '@/pages/Typing/components/MoreMenu'
import { articleConfigAtom } from '@/store/articleAtom'
import type { SentenceMode } from '@/utils/db/sentences'
import type { TextView } from '@/utils/db/study'
import { useAtom } from 'jotai'
import { useTranslation } from 'react-i18next'
import IconPencil from '~icons/tabler/pencil'

type ArticleHeaderProps = {
  article?: Article
  onLeave: () => void
  /** Missing where the user cannot go to another part. */
  part?: { results: Results; index: number; onChange: (index: number) => void }
  /** For an article of the user. */
  view?: { value: TextView; onChange: (view: TextView) => void }
  hint?: { hints: SentenceMode[]; value: SentenceMode; onChange: (mode: SentenceMode) => void }
  onWords?: () => void
  onEdit?: () => void
  /** Missing on the results, which have no sentence. */
  listen?: { isDisabled: boolean; onClick: () => void }
}

/** What the user can do with an article, the same for its reading and its typing. */
export default function ArticleHeader({ article, onLeave, part, view, hint, onWords, onEdit, listen }: ArticleHeaderProps) {
  const { t } = useTranslation()
  const [config, setConfig] = useAtom(articleConfigAtom)
  return (
    <ShellHeader>
      <div className="flex min-w-0 items-center">
        {article && <ArticleNameButton article={article} onLeave={onLeave} />}
        {article && part && article.starts.length > 1 && <PartButton article={article} {...part} />}
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-0.5 lg:gap-1.5">
        {hint && <HintSwitcher {...hint} />}
        {/* The rest of the row is the same for both, so that this stays where it is. */}
        {view && <ViewSwitch {...view} />}
        {onWords && (
          <Tooltip content={t('study.chooseDetail')} placement="bottom">
            <button type="button" className={`${TOOL_BUTTON} ${TOOL_OFF}`} onClick={onWords}>
              {t('study.words.open')}
            </button>
          </Tooltip>
        )}
        {onEdit && (
          <Tooltip content={t('article.edit.title')} placement="bottom">
            <button
              type="button"
              aria-label={t('article.edit.title')}
              className={`${TOOL_BUTTON} ${TOOL_OFF}`}
              onClick={(e) => {
                e.currentTarget.blur()
                onEdit()
              }}
            >
              <IconPencil className={TOOL_ICON} />
            </button>
          </Tooltip>
        )}
        {listen && <ReadAloudButton {...listen} />}
        <SentenceSetting label={t('article.settings.title')}>
          <SettingSwitch
            label={t('article.settings.translation')}
            description={t(article?.text ? 'article.settings.noTranslation' : 'article.settings.translationDetail')}
            checked={config.isTranslationShown}
            onChange={(isTranslationShown) => setConfig((old) => ({ ...old, isTranslationShown }))}
          />
        </SentenceSetting>
        <MoreMenu />
      </div>
    </ShellHeader>
  )
}
