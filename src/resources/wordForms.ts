const IRREGULAR = new Map(
  (
    'came come|took take|taken take|said say|saw see|seen see|found find|thought think|began begin|begun begin|caught catch|gave give|given give|' +
    'went go|gone go|ran run|told tell|brought bring|met meet|knew know|known know|blew blow|blown blow|shone shine|heard hear|kept keep|made make|' +
    'was be|were be|is be|are be|been be|had have|has have|did do|does do|done do|could can|might may|would will|lay lie|worn wear|wore wear|beaten beat|' +
    'stood stand|understood understand|fought fight|bound bind|left leave|bent bend|wrote write|written write|spoke speak|spoken speak|broke break|' +
    'broken break|chose choose|chosen choose|drove drive|driven drive|rose rise|risen rise|flew fly|flown fly|grew grow|grown grow|threw throw|' +
    'thrown throw|drew draw|drawn draw|sang sing|sung sing|swam swim|sat sit|slept sleep|felt feel|held hold|led lead|lost lose|paid pay|sent send|' +
    'spent spend|built build|sold sell|taught teach|bought buy|sought seek|tore tear|torn tear|stole steal|stolen steal|forgot forget|' +
    'forgotten forget|became become|fell fall|fallen fall|ate eat|eaten eat|hid hide|hidden hide|bit bite|struck strike|stuck stick|swept sweep|' +
    'wept weep|crept creep|dealt deal|meant mean|dug dig|hung hang|laid lay|shook shake|shaken shake|woke wake|won win|' +
    'men man|women woman|children child|feet foot|teeth tooth|mice mouse|lives life|wives wife|knives knife|wolves wolf|leaves leaf|' +
    'better good|best good|worse bad|worst bad|dead die'
  )
    .split('|')
    .map((pair) => pair.split(' ') as [string, string]),
)

const ENDINGS: [RegExp, ...string[]][] = [
  [/'s$/, ''],
  [/s$/, ''],
  [/es$/, ''],
  [/ies$/, 'y'],
  [/ed$/, '', 'e'],
  [/ied$/, 'y'],
  [/ing$/, '', 'e'],
  [/(.)\1(ed|ing|er|est)$/, '$1'],
  [/er$/, '', 'e'],
  [/est$/, '', 'e'],
  [/ier$/, 'y'],
  [/iest$/, 'y'],
  [/ly$/, ''],
  [/ily$/, 'y'],
]

/** The word, and what it can be a form of, most likely first. */
export const getForms = (word: string) => [
  word,
  ...[IRREGULAR.get(word) ?? []].flat(),
  ...ENDINGS.flatMap(([ending, ...others]) => (ending.test(word) ? others.map((other) => word.replace(ending, other)) : [])),
]
