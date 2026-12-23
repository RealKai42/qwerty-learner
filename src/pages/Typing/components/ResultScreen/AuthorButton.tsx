import kai from '@/assets/kai.jpg'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslation } from 'react-i18next'

export const AuthorButton = () => {
  const { t } = useTranslation()
  return (
    <TooltipProvider delayDuration={100}>
      <Tooltip defaultOpen>
        <TooltipTrigger>
          <Avatar className="h-8 w-8 shadow-lg" onClick={() => window.open('https://kaiyi.cool', '_blank', 'noopener,noreferrer')}>
            <AvatarImage src={kai} alt="Kai Homepage" />
            <AvatarFallback>Kai</AvatarFallback>
          </Avatar>
        </TooltipTrigger>
        <TooltipContent className="cursor-pointer" onClick={() => window.open('https://kaiyi.cool', '_blank', 'noopener,noreferrer')}>
          <p>{t('result.author')}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
