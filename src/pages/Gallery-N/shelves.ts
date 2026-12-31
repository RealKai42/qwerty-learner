import { getShelfText } from '@/i18n/dictionary'
import { dictionaries, idDictionaryMap } from '@/resources/dictionary'
import type { DictionaryLanguage, DictionarySet, DictionaryTab, StartingPoint } from '@/resources/dictionaryShelves'
import { dictionaryLanguages, dictionaryTabs, dictionaryVolumes, supersededDictionaries } from '@/resources/dictionaryShelves'
import type { Dictionary } from '@/typings'
import { isCustomDictId } from '@/utils/db/custom-dict-db'

/** Dictionaries in a grid of cards, or the volumes of a set. */
export type ShelfBlock = { dictionaries: Dictionary[] } | { set: DictionarySet }
export type ArrangedShelf = { name: string; hint?: string; startWith?: StartingPoint[]; blocks: ShelfBlock[] }
export type ArrangedTab = Omit<DictionaryTab, 'shelves'> & { shelves: ArrangedShelf[] }
export type ShelfPosition = { tab: number; shelf: number }

const positions = new Map<string, ShelfPosition>()

function arrangeTabs(): ArrangedTab[] {
  dictionaryTabs.forEach(({ shelves }, tab) =>
    shelves.forEach(({ items }, shelf) =>
      items.forEach((item) => {
        if (typeof item === 'string') {
          positions.set(item, { tab, shelf })
          return
        }
        item.volumes.forEach(([id]) => positions.set(id, { tab, shelf }))
      }),
    ),
  )

  const unlisted = new Map<string, string[]>()
  dictionaries.forEach((dictionary) => {
    if (positions.has(dictionary.id)) return
    const position = findShelf(dictionary)
    positions.set(dictionary.id, position)
    const key = `${position.tab}-${position.shelf}`
    unlisted.set(key, [...(unlisted.get(key) ?? []), dictionary.id])
  })

  return dictionaryTabs.map((tab, tabIndex) => ({
    ...tab,
    shelves: tab.shelves.map(({ name, hint, startWith, items }, shelfIndex) => {
      const blocks: ShelfBlock[] = []
      ;[...items, ...(unlisted.get(`${tabIndex}-${shelfIndex}`) ?? [])].forEach((item) => {
        if (typeof item !== 'string') {
          blocks.push({ set: item })
          return
        }
        const dictionary = idDictionaryMap[item]
        const last = blocks[blocks.length - 1]
        if (last && 'dictionaries' in last) last.dictionaries.push(dictionary)
        else blocks.push({ dictionaries: [dictionary] })
      })
      return { name, hint, startWith, blocks }
    }),
  }))
}

function findShelf(dictionary: Dictionary): ShelfPosition {
  const candidates = dictionaryTabs.flatMap(({ shelves }, tab) =>
    shelves.map((shelf, index) => ({ ...shelf, position: { tab, shelf: index } })),
  )
  const found = candidates.find(({ accepts }) => accepts?.(dictionary)) ?? candidates.find(({ isDefault }) => isDefault)
  return found?.position ?? { tab: 0, shelf: 0 }
}

export const arrangedTabs = arrangeTabs()

const order = new Map(Array.from(positions.keys()).map((id, index) => [id, index]))

/** What a new user practices. */
const DEFAULT_DICT_ID = 'cet4'

/** The tab of the dictionaries that the user has made. */
export const MY_TAB = arrangedTabs.length

export function getShelfPosition(dictId: string): ShelfPosition {
  if (isCustomDictId(dictId)) return { tab: MY_TAB, shelf: 0 }
  return positions.get(dictId) ?? { tab: 0, shelf: 0 }
}

export type LanguageShelves = DictionaryLanguage & { tabs: number[] }

/** Each language that has dictionaries, with its tabs, in the order of the switch. */
export const languageShelves: LanguageShelves[] = dictionaryLanguages
  .map((language) => ({
    ...language,
    tabs: arrangedTabs.flatMap((tab, index) => (tab.language === language.id ? [index] : [])),
  }))
  .filter(({ tabs }) => tabs.length > 0)

/** The language in the address, such as /gallery?language=de. */
export function getLanguagePosition(language: string | undefined): ShelfPosition | undefined {
  const tab = languageShelves.find(({ id }) => id === language)?.tabs[0]
  if (tab === undefined) return undefined
  return language === 'en' ? getShelfPosition(DEFAULT_DICT_ID) : { tab, shelf: 0 }
}

/** The Chinese name with its set, for the search. */
export function getSearchName(dictId: string): string | undefined {
  const volume = dictionaryVolumes.get(dictId)
  return volume && `${volume.set.name} ${volume.set.volumes[volume.index][1]}`
}

/** Compares two dictionaries by their order in the gallery. */
export function compareShelfOrder(a: string, b: string): number {
  return (order.get(a) ?? 0) - (order.get(b) ?? 0)
}

export type Neighbor = { dictionary: Dictionary; name: string; kind: NonNullable<DictionarySet['next']> }

/** The volume before or after this one, if the set has an order and none is missing between them. */
export function getNeighbor(dictId: string, step: -1 | 1): Neighbor | undefined {
  const volume = dictionaryVolumes.get(dictId)
  if (!volume?.set.next) return undefined
  const { set, index } = volume
  const neighbor = set.volumes[index + step]
  if (!neighbor || !set.next || set.gapsBefore?.includes(step > 0 ? neighbor[0] : dictId)) return undefined
  return { dictionary: idDictionaryMap[neighbor[0]], name: getShelfText(neighbor[1]), kind: set.next }
}

/** Whether to list a dictionary. One with a better twin is only there for those who have practiced it. */
export function isListed(dictId: string, practices: ReadonlyMap<string, unknown>, currentDictId: string): boolean {
  return !(dictId in supersededDictionaries) || practices.has(dictId) || dictId === currentDictId
}
