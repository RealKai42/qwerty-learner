import { FeatureGroup, PANEL_COLOR } from './FeatureCard'
import { useIsPhone } from '@/hooks/useIsPhone'
import { getDictionaryDescription, getDictionaryName } from '@/i18n/dictionary'
import type { GalleryLocationState } from '@/pages/Gallery-N'
import { searchDictionaries } from '@/pages/Gallery-N/searchDictionaries'
import { arrangedTabs, getShelfPosition } from '@/pages/Gallery-N/shelves'
import { dictionaries } from '@/resources/dictionary'
import type { DictionaryTab } from '@/resources/dictionaryShelves'
import { Link } from 'react-router-dom'
import IconSearch from '~icons/tabler/search'

const QUERY = '人教版三年级'

/** The same groups as in the gallery. */
const GROUPS: { name: string; examples: string; tabs: DictionaryTab['icon'][] }[] = [
  { name: '中小学', examples: '人教版、外研版、译林版、冀教版', tabs: ['school'] },
  { name: '四六级和考研', examples: '四级、六级、考研、专四、专八', tabs: ['college'] },
  { name: '雅思和托福', examples: '雅思、托福、GRE、GMAT', tabs: ['abroad'] },
  { name: '日常英语', examples: '新概念、分级阅读、常用词、词根词缀', tabs: ['daily'] },
  { name: '编程', examples: 'JavaScript、Python、Java、Linux', tabs: ['code'] },
  { name: '其他语言', examples: '日语、德语、哈萨克语、印尼语', tabs: ['ja', 'other'] },
]

const countDictionaries = (tabs: DictionaryTab['icon'][]) =>
  dictionaries.filter(({ id }) => tabs.includes(arrangedTabs[getShelfPosition(id).tab].icon)).length

const getFirstDictionary = (tabs: DictionaryTab['icon'][]) =>
  dictionaries.find(({ id }) => {
    const { tab, shelf } = getShelfPosition(id)
    return arrangedTabs[tab].icon === tabs[0] && shelf === 0
  })?.id

/** 「多」 needs a number that is below the real one. */
const roundedCount = Math.floor((dictionaries.length - 1) / 10) * 10
const entryCount = Math.floor(dictionaries.reduce((sum, { length }) => sum + length, 0) / 10_000)

/** The numbers and the result of the search come from the dictionaries, so they stay right when more are added. */
export default function Dictionaries() {
  const isPhone = useIsPhone()
  const results = searchDictionaries(QUERY)
  // A finger tries what looks like a box and like a card, so on a phone they are what they look like.
  const renderLink = (name: string, state: GalleryLocationState) => {
    return isPhone && <Link to="/gallery" state={state} aria-label={name} className="absolute inset-0 rounded-xl" />
  }

  return (
    <FeatureGroup
      title={`${roundedCount} 多本词典，总有你要的`}
      description={`从小学课本到 GRE，加起来 ${entryCount} 万个词条。搜一下，马上开始。`}
    >
      <div className={`rounded-[20px] p-[18px] md:col-span-2 md:p-9 ${PANEL_COLOR}`}>
        <div className="relative mb-[18px] flex min-h-[48px] items-center gap-2.5 rounded-xl border border-indigo-500 bg-white px-3.5 text-base text-gray-900 ring-4 ring-indigo-50 dark:border-indigo-400 dark:bg-gray-800 dark:text-gray-100 dark:ring-indigo-500/20 md:min-h-[52px] md:px-[18px] md:text-lg">
          <IconSearch className="h-[1.2em] w-[1.2em] shrink-0 text-gray-500 dark:text-gray-400" />
          {QUERY}
          <span className="ml-auto whitespace-nowrap text-[15px] text-gray-500 dark:text-gray-400">{results.length} 本词典</span>
          {renderLink(`搜索 ${QUERY}`, { searchText: QUERY })}
        </div>
        <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-3">
          {results.slice(0, 6).map((dictionary) => (
            <li
              key={dictionary.id}
              className="relative rounded-xl border border-gray-200 bg-white px-3 py-3 text-[13px] text-gray-500 first:border-indigo-500 first:ring-1 first:ring-indigo-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:first:border-indigo-400 md:px-4 md:py-3.5 max-md:[&:nth-child(n+5)]:hidden"
            >
              <p className="line-clamp-2 break-keep text-sm font-medium text-gray-900 dark:text-gray-100 min-[420px]:text-[15px] md:text-base">
                {getDictionaryName(dictionary)}
              </p>
              <p className="truncate">{getDictionaryDescription(dictionary)}</p>
              <p className="mt-3">{dictionary.length} 词</p>
              {renderLink(getDictionaryName(dictionary), { searchText: QUERY, openedDictId: dictionary.id })}
            </li>
          ))}
        </ul>
      </div>
      <ul className="divide-y divide-gray-200 px-1 dark:divide-gray-700 md:col-span-2 md:grid md:grid-cols-3 md:gap-7 md:divide-y-0 md:px-2 md:pt-3 lg:grid-cols-6">
        {GROUPS.map(({ name, examples, tabs }) => (
          <li key={name} className="relative grid grid-cols-[minmax(84px,auto)_1fr] items-baseline py-3.5 md:block md:py-0">
            <p className="text-xl font-bold tracking-tight text-gray-900 dark:text-gray-100 md:text-[26px]">{countDictionaries(tabs)} 本</p>
            <div>
              <h3 className="text-[17px] font-semibold text-gray-900 dark:text-gray-100 md:mt-0.5">{name}</h3>
              <p className="text-[15px] leading-relaxed text-gray-500 dark:text-gray-400">{examples}</p>
            </div>
            {renderLink(name, { shelfOf: getFirstDictionary(tabs) })}
          </li>
        ))}
      </ul>
    </FeatureGroup>
  )
}
