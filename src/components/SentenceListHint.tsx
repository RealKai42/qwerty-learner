import { FOCUS_RING, TEXT_LINK } from '@/components/ui/styles'
import { sentenceDictIdAtom } from '@/store/sentenceAtom'
import { useSetAtom } from 'jotai'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import IconChevronRight from '~icons/tabler/chevron-right'

/** Tells someone who types a list of sentences word by word that the sentences are the place for it, and leads there. */
export default function SentenceListHint({ dictId, isPhone = false }: { dictId: string; isPhone?: boolean }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const setSentenceDict = useSetAtom(sentenceDictIdAtom)

  const open = () => {
    setSentenceDict(dictId)
    navigate('/sentences')
  }

  return (
    <button
      type="button"
      onClick={open}
      className={
        isPhone
          ? `flex h-11 items-center gap-1 rounded-full bg-brand-soft pr-3 pl-4 text-[15px] font-medium whitespace-nowrap text-brand active:bg-brand-soft-hover ${FOCUS_RING}`
          : `flex items-center gap-1 text-sm text-muted-foreground ${TEXT_LINK}`
      }
    >
      {t(isPhone ? 'sentence.listHintOnPhone' : 'sentence.listHint')}
      <IconChevronRight className="h-4 w-4 shrink-0" aria-hidden />
    </button>
  )
}
