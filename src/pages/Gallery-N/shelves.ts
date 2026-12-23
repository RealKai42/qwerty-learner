import i18n from '@/i18n'
import { getDictionaryName, getShelfText } from '@/i18n/dictionary'
import { dictionaries, idDictionaryMap } from '@/resources/dictionary'
import type { DictionarySet, DictionaryTab } from '@/resources/dictionaryShelves'
import { dictionaryTabs } from '@/resources/dictionaryShelves'
import type { Dictionary } from '@/typings'

/** Dictionaries in a grid of cards, or the volumes of a set. */
export type ShelfBlock = { dictionaries: Dictionary[] } | { set: DictionarySet }
export type ArrangedShelf = { name: string; hint?: string; blocks: ShelfBlock[] }
export type ArrangedTab = Omit<DictionaryTab, 'shelves'> & { shelves: ArrangedShelf[] }
export type ShelfPosition = { tab: number; shelf: number }

type Volume = { set: DictionarySet; index: number }

const positions = new Map<string, ShelfPosition>()
const volumes = new Map<string, Volume>()

function arrangeTabs(): ArrangedTab[] {
  dictionaryTabs.forEach(({ shelves }, tab) =>
    shelves.forEach(({ items }, shelf) =>
      items.forEach((item) => {
        if (typeof item === 'string') {
          positions.set(item, { tab, shelf })
          return
        }
        item.volumes.forEach(([id], index) => {
          positions.set(id, { tab, shelf })
          volumes.set(id, { set: item, index })
        })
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
    shelves: tab.shelves.map(({ name, hint, items }, shelfIndex) => {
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
      return { name, hint, blocks }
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

export function getShelfPosition(dictId: string): ShelfPosition {
  return positions.get(dictId) ?? { tab: 0, shelf: 0 }
}

/** The name with its set, because 三上 or Array says too little outside of it. */
export function getFullName(dictionary: Dictionary): string {
  const volume = volumes.get(dictionary.id)
  if (!volume) return getDictionaryName(dictionary)
  const { set, index } = volume
  const name = `${getShelfText(set.name)} ${getShelfText(set.volumes[index][1])}`
  return set.note && isSecondOfItsName(set) ? i18n.t('gallery.nameWithNote', { name, note: getShelfText(set.note) }) : name
}

/** The Chinese name with its set, for the search. */
export function getSearchName(dictId: string): string | undefined {
  const volume = volumes.get(dictId)
  return volume && `${volume.set.name} ${volume.set.volumes[volume.index][1]}`
}

const allSets = arrangedTabs.flatMap(({ shelves }) =>
  shelves.flatMap(({ blocks }) => blocks.flatMap((block) => ('set' in block ? [block.set] : []))),
)

function isSecondOfItsName(set: DictionarySet): boolean {
  return allSets.find(({ name }) => name === set.name) !== set
}

/** Compares two dictionaries by their order in the gallery. */
export function compareShelfOrder(a: string, b: string): number {
  return (order.get(a) ?? 0) - (order.get(b) ?? 0)
}

export type Neighbor = { dictionary: Dictionary; name: string; kind: NonNullable<DictionarySet['next']> }

/** The volume before or after this one, if the set has an order and none is missing between them. */
export function getNeighbor(dictId: string, step: -1 | 1): Neighbor | undefined {
  const volume = volumes.get(dictId)
  if (!volume?.set.next) return undefined
  const { set, index } = volume
  const neighbor = set.volumes[index + step]
  if (!neighbor || !set.next || set.gapsBefore?.includes(step > 0 ? neighbor[0] : dictId)) return undefined
  return { dictionary: idDictionaryMap[neighbor[0]], name: getShelfText(neighbor[1]), kind: set.next }
}
