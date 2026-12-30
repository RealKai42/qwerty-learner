import { SITE_URL } from '@/components/CopyLink'
import i18n from '@/i18n'

/** The page of all updates, outside of this app. See scripts/changelogPage.js. `place` leads to one of them. */
export const getChangelogUrl = (place?: string) => `${SITE_URL}changelog/${i18n.language === 'en' ? 'en/' : ''}${place ? `#${place}` : ''}`
