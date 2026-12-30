export function isKanji(ch: string) {
  ch = ch[0]
  return (ch >= '\u4e00' && ch <= '\u9fcf') || (ch >= '\uf900' && ch <= '\ufaff') || (ch >= '\u3400' && ch <= '\u4dbf')
}

/** Returns how a Japanese word is written, without the readings of its characters: "女(おんな)の子(こ)" is 女の子. */
export function withoutReadings(notation: string): string {
  return notation.replace(/[(（][\u3040-\u30ff\s・/~～〜]*(?:[)）]|$)/g, '').trim()
}

/**
 * Returns the reading of a notation, such as "スカート" or "金曜日(きんようび)".
 * Only the first of several spellings is read. Returns '' when some part has no reading.
 */
function notationToKana(notation: string | undefined): string {
  const first = (notation ?? '').split('/')[0]
  const reading = first.replace(/[\u4e00-\u9fff\u3400-\u4dbf々〆ヶ]+[(（]([\u3040-\u30ffー]+)[)）]/g, '$1').replace(/[\s・~～〜]/g, '')
  return /^[\u3041-\u3096\u30a1-\u30faー]+$/.test(reading) ? reading : ''
}

/**
 * Drops what romaji cannot tell apart: long vowels, ず/づ, じ/ぢ, and
 * whether "n" ends a syllable, as in きんよう and きにょう.
 */
function looseKana(kana: string): string {
  return kana
    .replace(/づ/g, 'ず')
    .replace(/ぢ/g, 'じ')
    .replace(/[なにぬねの]/g, 'ん')
    .replace(/[ゃゅょ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 1))
    .replace(/[あいうえおー]/g, '')
}

/**
 * Returns the kana to pronounce. Romaji loses information: "sukaato" becomes
 * すかあと, which Youdao rejects, and "kinyoubi" becomes きにょうび. The notation
 * has the real spelling, but some entries carry a wrong reading, as in 対立(たつ).
 * A hiragana reading must therefore agree with the romaji.
 */
export function kanaReading(romaji: string, notation?: string): string {
  const fromRomaji = romajiToHiragana(romaji)
  const reading = notationToKana(notation)
  if (/[ァ-ヺ]/.test(reading)) return reading
  return reading && looseKana(reading) === looseKana(fromRomaji) ? reading : fromRomaji
}

/**
 * source: https://github.com/andree-surya/moji4j
 */
export function romajiToHiragana(romaji: string): string {
  const changeStr: string = romaji.toLowerCase()
  const resultStr: string[] = changeStr.split('')

  for (let i = 0; i < changeStr.length - 1; i++) {
    const currentCharacter = changeStr[i]
    const nextCharacter = changeStr[i + 1]

    const isDoubleConsonant = currentCharacter == nextCharacter && currentCharacter !== 'n'
    const isExceptionalCase = currentCharacter == 't' && nextCharacter == 'c'

    if (isRomanConsonant(currentCharacter) && (isDoubleConsonant || isExceptionalCase)) {
      resultStr[i] = 'っ'
    }
  }

  let result = ''
  let currentOffset = 0
  while (currentOffset < resultStr.length) {
    const maxSubstringLength = Math.min(4, resultStr.length - currentOffset)

    for (let substringLength = maxSubstringLength; substringLength > 0; substringLength--) {
      const substring = resultStr.slice(currentOffset, currentOffset + substringLength)

      const replacementString: string = romajiToHiraganaJson[substring.join('')]

      if (replacementString !== undefined && replacementString !== null) {
        result += replacementString
        currentOffset += substring.length
        break
      }

      if (substringLength == 1) {
        // Apostrophes split ん from the next syllable (min'na). A leading ~
        // marks a suffix (~betsu). Neither is spoken, and Youdao rejects them.
        const mark = substring[0]
        if (mark !== "'" && mark !== '\u2019' && mark !== '~' && mark !== '\uFF5E' && mark !== '\u301C') {
          result += mark
        }

        currentOffset += 1
        break
      }
    }
  }

  return result
}

function isRomanConsonant(character: string): boolean {
  return character >= 'a' && character <= 'z' && !isRomanVowel(character)
}

function isRomanVowel(character: string): boolean {
  return character == 'a' || character == 'i' || character == 'u' || character == 'e' || character == 'o'
}

/**
 * 黑本式(Hepburn)到训令式(Kunrei-shiki)的音节映射。
 * 日语词库中的罗马字默认采用黑本式拼写(如 shi/tsu/chi/fu/ji),
 * 而日本义务教育官方使用训令式(对应为 si/tu/ti/hu/zi),
 * 该映射用于在训令式输入模式下转换目标拼写。
 */
const hepburnToKunreiShikiSyllables: RomajiToHiragana = {
  shi: 'si',
  sha: 'sya',
  shu: 'syu',
  she: 'sye',
  sho: 'syo',
  chi: 'ti',
  cha: 'tya',
  chu: 'tyu',
  che: 'tye',
  cho: 'tyo',
  tsu: 'tu',
  fu: 'hu',
  ji: 'zi',
  ja: 'zya',
  ju: 'zyu',
  je: 'zye',
  jo: 'zyo',
}

// The first two entries are the preferred Hepburn and Kunrei displays.
// Remaining entries are keyboard aliases, shared by display and input matching.
const romajiSpellingGroups: string[][] = [
  ...Object.entries(hepburnToKunreiShikiSyllables).map(([hepburn, kunrei]) => {
    const variants = [hepburn, kunrei]
    if (/^ch[aueo]$/.test(hepburn)) variants.push('cy' + hepburn.slice(-1))
    if (/^j[aueo]$/.test(hepburn)) variants.push('jy' + hepburn.slice(-1))
    return variants
  }),
  ['cyi', 'tyi'],
  ['jyi', 'zyi'],
]

/**
 * 将黑本式罗马字转换为训令式罗马字。
 * 使用最长音节匹配,未命中的字符保持原样(如长音符 "ou"、助词 "wo" 等不受影响)。
 */
export function hepburnToKunreiShiki(romaji: string): string {
  return formatRomajiDisplay(romaji, true)
}

/** Convert the preferred hint spelling without restricting accepted input. */
export function formatRomajiDisplay(romaji: string, kunrei: boolean): string {
  const replacements = new Map<string, string>()
  for (const variants of romajiSpellingGroups) {
    const hepburn = variants[0]
    const preferred = variants[kunrei ? 1 : 0]
    for (const variant of variants) {
      replacements.set(variant, preferred)
      replacements.set(variant[0] + variant, preferred[0] + preferred)
    }
    if (hepburn.startsWith('ch')) replacements.set('t' + hepburn, preferred[0] + preferred)
  }
  const pattern = new RegExp(
    Array.from(replacements.keys())
      .sort((a, b) => b.length - a.length)
      .join('|'),
    'gi',
  )
  return romaji.replace(pattern, (original) => {
    const replacement = replacements.get(original.toLowerCase()) ?? original
    if (original === original.toUpperCase()) return replacement.toUpperCase()
    if (original[0] === original[0].toUpperCase()) return replacement[0].toUpperCase() + replacement.slice(1)
    return replacement
  })
}

const toHiragana = (kana: string) => kana.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))

const SHORT_KANA: Record<string, string> = { てぃ: 'ち', でぃ: 'ぢ', うぃ: 'ゐ', うぇ: 'ゑ', うぉ: 'を' }

/** The n that are ん although a vowel or y follows, as in kinyoubi, and how many kana come before a place in the romaji. */
function markNasals(romaji: string, kana: string) {
  const nasals: number[] = []
  const kanaBefore = (end: number) => {
    const starts = [0, ...nasals.filter((offset) => offset < end).map((offset) => offset + 1)]
    return starts.reduce((total, start, index) => total + romajiToHiragana(romaji.slice(start, starts[index + 1] ?? end)).length, 0)
  }
  for (let i = 0; i < romaji.length; i += 1) if (/^n[aeiouy]/.test(romaji.slice(i)) && kana[kanaBefore(i)] === 'ん') nasals.push(i)
  return { nasals, kanaBefore }
}

/**
 * Other keys for a part of the romaji, by where the part starts. They are what a Japanese input method takes: the minus key for
 * the ー of カレー, di and du for ぢ and づ, and nn for the ん of きんようび. Romaji alone does not tell them from かれえ, じ, ず
 * and きにょうび, so the kana have to.
 */
function readInputMethodKeys(target: string, notation: string | undefined): Map<number, { length: number; keys: string[] }> {
  const others = new Map<number, { length: number; keys: string[] }>()
  const text = target.toLowerCase()
  const kana = toHiragana(notationToKana(notation))
  // The romaji for ティ and ウェ in the dictionaries is ti and we, which are one kana each on their own.
  const short = kana.replace(/てぃ|でぃ|うぃ|うぇ|うぉ/g, (pair) => SHORT_KANA[pair])
  const reading = [kana, short]
    .map((spelling) => ({ spelling, ...markNasals(text, spelling) }))
    .find(({ spelling, kanaBefore }) => kanaBefore(text.length) === spelling.length)
  const kanaAt = (offset: number) => reading?.spelling[reading.kanaBefore(offset)]
  reading?.nasals.forEach((offset) => others.set(offset, { length: 1, keys: ['nn', "n'"] }))
  for (let i = 0; i < text.length; i += 1) {
    const before = text[i - 1]
    if (text[i] === '-' && before && isRomanVowel(before)) others.set(i, { length: 1, keys: [before] })
    else if (isRomanVowel(text[i]) && before && isRomanVowel(before) && kanaAt(i) === 'ー') others.set(i, { length: 1, keys: ['-'] })
    else if (text.startsWith('zu', i) && kanaAt(i) === 'づ') others.set(i, { length: 2, keys: ['du', 'dzu'] })
    else if (/^[jz]/.test(text.slice(i)) && kanaAt(i) === 'ぢ') {
      const syllable = /^(?:j|jy|zy)([aueo])|^(?:ji|zi)/.exec(text.slice(i))
      if (syllable) others.set(i, { length: syllable[0].length, keys: [syllable[1] ? `dy${syllable[1]}` : 'di'] })
    }
  }
  return others
}

/** Return a valid spelling continuing the input, or null for an invalid prefix.
 * Match each syllable independently so Hepburn and Kunrei can be mixed.
 * With the notation of the word, the keys of a Japanese input method count too.
 */
export function matchRomajiInput(target: string, input: string, ignoreCase = true, notation?: string): string | null {
  const others = readInputMethodKeys(target, notation)
  const groups = romajiSpellingGroups.flatMap((spellings) => {
    const hepburn = spellings[0]
    const doubled = spellings.map((spelling) => spelling[0] + spelling)
    if (hepburn.startsWith('ch')) doubled.push('t' + hepburn)
    return [spellings, doubled]
  })
  const normalize = (value: string) => (ignoreCase ? value.toLowerCase() : value)
  const tokens: string[][] = []
  let offset = 0
  while (offset < target.length) {
    // A standalone n before a consonant (or at word end) is ん.
    // Consume an existing nn as one nasal only when it cannot be n + na/ni/etc.
    const rest = target.slice(offset).toLowerCase()
    // Treat the dictionary's n' as one nasal, including before na/ni/etc.
    // Before vowels or y, keep a separator or nn to avoid changing the kana.
    if (rest.startsWith("n'")) {
      const original = target.slice(offset, offset + 2)
      const n = original[0]
      const variants = [original, n + n]
      if (!/^[aeiouy]/.test(rest.slice(2))) variants.push(n)
      tokens.push(variants)
      offset += 2
      continue
    }
    const nasalLength = /^nn(?=$|[^aeiouyn'])/.test(rest) ? 2 : /^n(?=$|[^aeiouy'])/.test(rest) ? 1 : 0
    if (nasalLength) {
      const original = target.slice(offset, offset + nasalLength)
      const variants = original === original.toUpperCase() ? ['N', 'NN'] : ['n', 'nn']
      tokens.push([original, ...variants.filter((variant) => variant !== original)])
      offset += nasalLength
      continue
    }
    const other = others.get(offset)
    const group = groups
      .flatMap((variants) => variants.map((variant) => ({ variants, variant })))
      .filter(({ variant }) => target.slice(offset, offset + variant.length).toLowerCase() === variant)
      .sort((a, b) => b.variant.length - a.variant.length)[0]
    if (group) {
      const original = target.slice(offset, offset + group.variant.length)
      const variants = group.variants.map((variant) => {
        if (original === original.toUpperCase()) return variant.toUpperCase()
        if (original[0] === original[0].toUpperCase()) return variant[0].toUpperCase() + variant.slice(1)
        return variant
      })
      const extra = other?.length === group.variant.length ? other.keys : []
      tokens.push([original, ...variants.filter((variant) => variant !== original), ...extra])
      offset += group.variant.length
    } else if (other) {
      tokens.push([target.slice(offset, offset + other.length), ...other.keys])
      offset += other.length
    } else {
      tokens.push([target[offset++]])
    }
  }

  const failed = new Set<string>()
  const visit = (index: number, consumed: number): string | null => {
    if (index === tokens.length) return consumed === input.length ? '' : null
    const key = `${index}:${consumed}`
    if (failed.has(key)) return null
    const remaining = normalize(input.slice(consumed))
    for (const variant of tokens[index]) {
      const candidate = normalize(variant)
      if (candidate.startsWith(remaining)) {
        return (
          variant +
          tokens
            .slice(index + 1)
            .map((token) => token[0])
            .join('')
        )
      }
      if (remaining.startsWith(candidate)) {
        const suffix = visit(index + 1, consumed + variant.length)
        if (suffix !== null) return variant + suffix
      }
    }
    failed.add(key)
    return null
  }
  return visit(0, 0)
}

interface RomajiToHiragana {
  [key: string]: string
}
const romajiToHiraganaJson: RomajiToHiragana = {
  a: 'あ',
  i: 'い',
  u: 'う',
  e: 'え',
  o: 'お',
  '-': 'ー',
  xa: 'ぁ',
  xi: 'ぃ',
  xu: 'ぅ',
  xe: 'ぇ',
  xo: 'ぉ',
  ka: 'か',
  ki: 'き',
  ku: 'く',
  ke: 'け',
  ko: 'こ',
  ca: 'か',
  cu: 'く',
  co: 'こ',
  ga: 'が',
  gi: 'ぎ',
  gu: 'ぐ',
  ge: 'げ',
  go: 'ご',
  sa: 'さ',
  si: 'し',
  su: 'す',
  se: 'せ',
  so: 'そ',
  za: 'ざ',
  zi: 'じ',
  zu: 'ず',
  ze: 'ぜ',
  zo: 'ぞ',
  ja: 'じゃ',
  ji: 'じ',
  ju: 'じゅ',
  je: 'じぇ',
  jo: 'じょ',
  ta: 'た',
  ti: 'ち',
  tu: 'つ',
  te: 'て',
  to: 'と',
  da: 'だ',
  di: 'ぢ',
  du: 'づ',
  de: 'で',
  do: 'ど',
  na: 'な',
  ni: 'に',
  nu: 'ぬ',
  ne: 'ね',
  no: 'の',
  ha: 'は',
  hi: 'ひ',
  hu: 'ふ',
  he: 'へ',
  ho: 'ほ',
  ba: 'ば',
  bi: 'び',
  bu: 'ぶ',
  be: 'べ',
  bo: 'ぼ',
  pa: 'ぱ',
  pi: 'ぴ',
  pu: 'ぷ',
  pe: 'ぺ',
  po: 'ぽ',
  va: 'ヴぁ',
  vi: 'ヴぃ',
  vu: 'ヴ',
  ve: 'ヴぇ',
  vo: 'ヴぉ',
  fa: 'ふぁ',
  fi: 'ふぃ',
  fu: 'ふ',
  fe: 'ふぇ',
  fo: 'ふぉ',
  ma: 'ま',
  mi: 'み',
  mu: 'む',
  me: 'め',
  mo: 'も',
  ya: 'や',
  yi: 'い',
  yu: 'ゆ',
  ye: 'いぇ',
  yo: 'よ',
  ra: 'ら',
  ri: 'り',
  ru: 'る',
  re: 'れ',
  ro: 'ろ',
  la: 'ら',
  li: 'り',
  lu: 'る',
  le: 'れ',
  lo: 'ろ',
  wa: 'わ',
  wi: 'ゐ',
  wu: 'う',
  we: 'ゑ',
  wo: 'を',
  tsu: 'つ',
  xka: 'ヵ',
  xke: 'ヶ',
  xwa: 'ゎ',
  xtsu: 'っ',
  xya: 'ゃ',
  xyu: 'ゅ',
  xyo: 'ょ',
  kya: 'きゃ',
  kyi: 'きぃ',
  kyu: 'きゅ',
  kye: 'きぇ',
  kyo: 'きょ',
  gya: 'ぎゃ',
  gyi: 'ぎぃ',
  gyu: 'ぎゅ',
  gye: 'ぎぇ',
  gyo: 'ぎょ',
  sya: 'しゃ',
  syi: 'しぃ',
  syu: 'しゅ',
  sye: 'しぇ',
  syo: 'しょ',
  sha: 'しゃ',
  shi: 'し',
  shu: 'しゅ',
  she: 'しぇ',
  sho: 'しょ',
  zya: 'じゃ',
  zyi: 'じぃ',
  zyu: 'じゅ',
  zye: 'じぇ',
  zyo: 'じょ',
  jya: 'じゃ',
  jyi: 'じぃ',
  jyu: 'じゅ',
  jye: 'じぇ',
  jyo: 'じょ',
  tya: 'ちゃ',
  tyi: 'ちぃ',
  tyu: 'ちゅ',
  tye: 'ちぇ',
  tyo: 'ちょ',
  cya: 'ちゃ',
  cyi: 'ちぃ',
  cyu: 'ちゅ',
  cye: 'ちぇ',
  cyo: 'ちょ',
  cha: 'ちゃ',
  chi: 'ち',
  chu: 'ちゅ',
  che: 'ちぇ',
  cho: 'ちょ',
  tha: 'てゃ',
  thi: 'てぃ',
  thu: 'てゅ',
  the: 'てぇ',
  tho: 'てょ',
  dya: 'ぢゃ',
  dyi: 'ぢぃ',
  dyu: 'ぢゅ',
  dye: 'ぢぇ',
  dyo: 'ぢょ',
  dha: 'でゃ',
  dhi: 'でぃ',
  dhu: 'でゅ',
  dhe: 'でぇ',
  dho: 'でょ',
  nya: 'にゃ',
  nyi: 'にぃ',
  nyu: 'にゅ',
  nye: 'にぇ',
  nyo: 'にょ',
  hya: 'ひゃ',
  hyi: 'ひぃ',
  hyu: 'ひゅ',
  hye: 'ひぇ',
  hyo: 'ひょ',
  bya: 'びゃ',
  byi: 'びぃ',
  byu: 'びゅ',
  bye: 'びぇ',
  byo: 'びょ',
  pya: 'ぴゃ',
  pyi: 'ぴぃ',
  pyu: 'ぴゅ',
  pye: 'ぴぇ',
  pyo: 'ぴょ',
  mya: 'みゃ',
  myi: 'みぃ',
  myu: 'みゅ',
  mye: 'みぇ',
  myo: 'みょ',
  rya: 'りゃ',
  ryi: 'りぃ',
  ryu: 'りゅ',
  rye: 'りぇ',
  ryo: 'りょ',
  lya: 'りゃ',
  lyi: 'りぃ',
  lyu: 'りゅ',
  lye: 'りぇ',
  lyo: 'りょ',
  n: 'ん',
  m: 'ん',
  "n'": 'ん',
  dzu: 'づ',
}
