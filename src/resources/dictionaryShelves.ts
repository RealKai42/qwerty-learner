import type { Dictionary } from '@/typings'

/**
 * Where each dictionary stands in the gallery: first the language, then what people learn it for.
 *
 * To place a new dictionary, add its id to the `items` of a shelf, or to the `volumes` of a set.
 * A dictionary that is not listed goes to the end of the first shelf that `accepts` it, or of the default one, so none is ever hidden.
 * `yarn check:dicts` reports an id that does not exist or is listed twice.
 *
 * The names are Chinese. Their English texts are under `shelves` in src/locales/en/dictionaries.json, with {n} for a number.
 */
export type DictionaryTab = {
  language: DictionaryLanguage['id']
  name: string
  /** Only for a language with more than one tab. */
  icon?: 'school' | 'college' | 'abroad' | 'daily' | 'code'
  shelves: Shelf[]
  /** Shows the shelves below each other, for a few small ones. */
  isOnePage?: boolean
  /** Where a beginner of this language starts, above the shelves. */
  startWith?: StartingPoint[]
}

/** A dictionary to begin with. The note says for whom it is, or what comes after it. */
export type StartingPoint = {
  id: string
  note: string
  /** The others for the same exam, where a shelf has several exams. Without them, it is the whole shelf. */
  sameExam?: string[]
}

export type DictionaryLanguage = {
  id: 'en' | 'ja' | 'ko' | 'de' | 'fr' | 'es' | 'ru' | 'pt' | 'it' | 'id' | 'other'
  name: string
  /** For a key of a phone, which has no room for four characters. */
  shortName?: string
  /** A letter that people know the language by, for the switch above the shelves. */
  letter?: string
}

/**
 * The languages in the switch above the shelves, in its order. To add one, give it a tab with `isOnePage` below, and the same
 * shelves as the others: 入门, 教材, 考试, 常用词和用法, 生活和工作. One without a tab is not shown. On a phone, those after
 * the sixth are behind 更多.
 * The names also need their English texts, and the language an entry in dictionaryAliases.ts, or the search does not know it.
 */
export const dictionaryLanguages: DictionaryLanguage[] = [
  { id: 'en', name: '英语', letter: 'A' },
  { id: 'ja', name: '日语', letter: 'あ' },
  { id: 'ko', name: '韩语', letter: '한' },
  { id: 'de', name: '德语', letter: 'Ä' },
  { id: 'fr', name: '法语', letter: 'Ç' },
  { id: 'es', name: '西班牙语', shortName: '西语', letter: 'Ñ' },
  { id: 'ru', name: '俄语', letter: 'Я' },
  { id: 'pt', name: '葡萄牙语', shortName: '葡语', letter: 'Ã' },
  { id: 'it', name: '意大利语', shortName: '意语', letter: 'È' },
  { id: 'id', name: '印尼语', letter: 'Id' },
  { id: 'other', name: '其他' },
]

export type Shelf = {
  name: string
  hint?: string
  /** What to begin with, for those who have not practiced anything of this shelf. The note is on the card of the dictionary. */
  startWith?: StartingPoint[]
  items: (string | DictionarySet)[]
  accepts?: (dictionary: ShelfDictionary) => boolean
  /** Takes the dictionaries that no shelf accepts. */
  isDefault?: boolean
}

/** Books that belong together, such as the volumes of a textbook. */
export type DictionarySet = {
  name: string
  note?: string
  /** What the one after a finished volume is called. Without it, the volumes have no order to follow. */
  next?: 'volume' | 'day' | 'level'
  /** Volumes that do not follow the one before them, because one between is missing. */
  gapsBefore?: string[]
  volumes: [id: string, name: string][]
}

type ShelfDictionary = Pick<Dictionary, 'name' | 'description' | 'category' | 'tags' | 'languageCategory'>

const TEXTBOOK_HINT = '课本从 2024 年秋季起陆续换新。拿不准是哪一版，就点开和课本对一对开头几个词。'

const textOf = ({ name, description }: ShelfDictionary) => `${name} ${description}`
const hasTag =
  (...tags: string[]) =>
  (dictionary: ShelfDictionary) =>
    dictionary.tags.some((tag) => tags.includes(tag))
const textbook = (text: RegExp) => (dictionary: ShelfDictionary) => dictionary.category === '青少年英语' && text.test(textOf(dictionary))

export const dictionaryTabs: DictionaryTab[] = [
  {
    language: 'en',
    name: '中小学',
    icon: 'school',
    shelves: [
      {
        name: '小学',
        accepts: textbook(/[一二三四五六]年级(?!起点)|小学/),
        hint: TEXTBOOK_HINT,
        items: [
          'kebiao-2022-primary',
          'dolch-sight-words',
          {
            name: '人教版 新教材',
            note: '三年级起点',
            next: 'volume',
            // 五下 is not out yet.
            gapsBefore: ['pep-2024-liu1'],
            volumes: [
              ['pep-2024-san1', '三上'],
              ['pep-2024-san2', '三下'],
              ['pep-2024-si1', '四上'],
              ['pep-2024-si2', '四下'],
              ['pep-2024-wu1', '五上'],
              ['pep-2024-liu1', '六上'],
            ],
          },
          {
            name: '外研版 新教材',
            note: '三年级起点，孙有中主编',
            next: 'volume',
            gapsBefore: ['fltrp-2024-liu1'],
            volumes: [
              ['fltrp-2024-san1', '三上'],
              ['fltrp-2024-san2', '三下'],
              ['fltrp-2024-si1', '四上'],
              ['fltrp-2024-si2', '四下'],
              ['fltrp-2024-wu1', '五上'],
              ['fltrp-2024-liu1', '六上'],
            ],
          },
          {
            name: '译林版 新教材',
            note: '三年级起点',
            next: 'volume',
            gapsBefore: ['yilin-2024-liu1'],
            volumes: [
              ['yilin-2024-san1', '三上'],
              ['yilin-2024-san2', '三下'],
              ['yilin-2024-si1', '四上'],
              ['yilin-2024-si2', '四下'],
              ['yilin-2024-wu1', '五上'],
              ['yilin-2024-liu1', '六上'],
            ],
          },
          {
            name: '沪教版 新教材',
            note: '三年级起点',
            next: 'volume',
            gapsBefore: ['hujiao-2024-liu1'],
            volumes: [
              ['hujiao-2024-san1', '三上'],
              ['hujiao-2024-san2', '三下'],
              ['hujiao-2024-si1', '四上'],
              ['hujiao-2024-si2', '四下'],
              ['hujiao-2024-wu1', '五上'],
              ['hujiao-2024-liu1', '六上'],
            ],
          },
          {
            name: '北师大版 新教材',
            note: '三年级起点',
            next: 'volume',
            gapsBefore: ['bnu-2024-liu1'],
            volumes: [
              ['bnu-2024-san1', '三上'],
              ['bnu-2024-san2', '三下'],
              ['bnu-2024-si1', '四上'],
              ['bnu-2024-si2', '四下'],
              ['bnu-2024-wu1', '五上'],
              ['bnu-2024-liu1', '六上'],
            ],
          },
          {
            name: '冀教版 新教材',
            note: '三年级起点',
            next: 'volume',
            gapsBefore: ['jijiao-2024-liu1'],
            volumes: [
              ['jijiao-2024-san1', '三上'],
              ['jijiao-2024-san2', '三下'],
              ['jijiao-2024-si1', '四上'],
              ['jijiao-2024-si2', '四下'],
              ['jijiao-2024-wu1', '五上'],
              ['jijiao-2024-liu1', '六上'],
            ],
          },
          {
            name: '湘少版 新教材',
            note: '三年级起点',
            next: 'volume',
            gapsBefore: ['xiangshao-2024-liu1'],
            volumes: [
              ['xiangshao-2024-san1', '三上'],
              ['xiangshao-2024-san2', '三下'],
              ['xiangshao-2024-si1', '四上'],
              ['xiangshao-2024-si2', '四下'],
              ['xiangshao-2024-wu1', '五上'],
              ['xiangshao-2024-liu1', '六上'],
            ],
          },
          {
            name: '闽教版 新教材',
            note: '三年级起点',
            next: 'volume',
            gapsBefore: ['minjiao-2024-liu1'],
            volumes: [
              ['minjiao-2024-san1', '三上'],
              ['minjiao-2024-san2', '三下'],
              ['minjiao-2024-si1', '四上'],
              ['minjiao-2024-si2', '四下'],
              ['minjiao-2024-wu1', '五上'],
              ['minjiao-2024-liu1', '六上'],
            ],
          },
          {
            name: '人教精通版 新教材',
            note: '三年级起点',
            next: 'volume',
            gapsBefore: ['jingtong-2024-liu1'],
            volumes: [
              ['jingtong-2024-san1', '三上'],
              ['jingtong-2024-san2', '三下'],
              ['jingtong-2024-si1', '四上'],
              ['jingtong-2024-si2', '四下'],
              ['jingtong-2024-wu1', '五上'],
              ['jingtong-2024-liu1', '六上'],
            ],
          },
          {
            name: '北京版 新教材',
            note: '三年级起点',
            next: 'volume',
            gapsBefore: ['beijing-2024-liu1'],
            volumes: [
              ['beijing-2024-san1', '三上'],
              ['beijing-2024-san2', '三下'],
              ['beijing-2024-si1', '四上'],
              ['beijing-2024-si2', '四下'],
              ['beijing-2024-wu1', '五上'],
              ['beijing-2024-liu1', '六上'],
            ],
          },
          {
            name: '教科版（广州） 新教材',
            note: '三年级起点',
            next: 'volume',
            gapsBefore: ['guangzhou-2024-liu1'],
            volumes: [
              ['guangzhou-2024-san1', '三上'],
              ['guangzhou-2024-san2', '三下'],
              ['guangzhou-2024-si1', '四上'],
              ['guangzhou-2024-si2', '四下'],
              ['guangzhou-2024-wu1', '五上'],
              ['guangzhou-2024-liu1', '六上'],
            ],
          },
          {
            name: '陕旅版 新教材',
            note: '三年级起点',
            next: 'volume',
            gapsBefore: ['shanlv-2024-liu1'],
            volumes: [
              ['shanlv-2024-san1', '三上'],
              ['shanlv-2024-san2', '三下'],
              ['shanlv-2024-si1', '四上'],
              ['shanlv-2024-si2', '四下'],
              ['shanlv-2024-wu1', '五上'],
              ['shanlv-2024-liu1', '六上'],
            ],
          },
          {
            name: '川教版 新教材',
            note: '三年级起点',
            next: 'volume',
            gapsBefore: ['chuanjiao-2024-liu1'],
            volumes: [
              ['chuanjiao-2024-san1', '三上'],
              ['chuanjiao-2024-san2', '三下'],
              ['chuanjiao-2024-si1', '四上'],
              ['chuanjiao-2024-si2', '四下'],
              ['chuanjiao-2024-wu1', '五上'],
              ['chuanjiao-2024-liu1', '六上'],
            ],
          },
          {
            name: '科普版 新教材',
            note: '三年级起点',
            next: 'volume',
            gapsBefore: ['kepu-2024-liu1'],
            volumes: [
              ['kepu-2024-san1', '三上'],
              ['kepu-2024-san2', '三下'],
              ['kepu-2024-si1', '四上'],
              ['kepu-2024-si2', '四下'],
              ['kepu-2024-wu1', '五上'],
              ['kepu-2024-liu1', '六上'],
            ],
          },
          {
            name: '湘鲁版 新教材',
            note: '三年级起点',
            next: 'volume',
            gapsBefore: ['xianglu-2024-liu1'],
            volumes: [
              ['xianglu-2024-san1', '三上'],
              ['xianglu-2024-san2', '三下'],
              ['xianglu-2024-si1', '四上'],
              ['xianglu-2024-si2', '四下'],
              ['xianglu-2024-wu1', '五上'],
              ['xianglu-2024-liu1', '六上'],
            ],
          },
          {
            name: '鲁科版 新教材',
            note: '五四学制',
            next: 'volume',
            volumes: [
              ['luke-wusi-2024-san1', '三上'],
              ['luke-wusi-2024-san2', '三下'],
              ['luke-wusi-2024-si1', '四上'],
              ['luke-wusi-2024-si2', '四下'],
              ['luke-wusi-2024-wu1', '五上'],
            ],
          },
          {
            name: '重大版 新教材',
            note: '三年级起点',
            next: 'volume',
            gapsBefore: ['chongda-2024-liu1'],
            volumes: [
              ['chongda-2024-san1', '三上'],
              ['chongda-2024-san2', '三下'],
              ['chongda-2024-si1', '四上'],
              ['chongda-2024-si2', '四下'],
              ['chongda-2024-wu1', '五上'],
              ['chongda-2024-liu1', '六上'],
            ],
          },
          {
            name: '辽师大版 新教材',
            note: '三年级起点',
            next: 'volume',
            gapsBefore: ['liaoshida-2024-liu1'],
            volumes: [
              ['liaoshida-2024-san1', '三上'],
              ['liaoshida-2024-san2', '三下'],
              ['liaoshida-2024-si1', '四上'],
              ['liaoshida-2024-si2', '四下'],
              ['liaoshida-2024-wu1', '五上'],
              ['liaoshida-2024-liu1', '六上'],
            ],
          },
          {
            name: '接力版 新教材',
            note: '三年级起点',
            next: 'volume',
            gapsBefore: ['jieli-2024-liu1'],
            volumes: [
              ['jieli-2024-san1', '三上'],
              ['jieli-2024-san2', '三下'],
              ['jieli-2024-si1', '四上'],
              ['jieli-2024-si2', '四下'],
              ['jieli-2024-wu1', '五上'],
              ['jieli-2024-liu1', '六上'],
            ],
          },
          {
            name: '粤教沪外教版 新教材',
            note: '三年级起点',
            next: 'volume',
            gapsBefore: ['yuehuwai-2024-liu1'],
            volumes: [
              ['yuehuwai-2024-san1', '三上'],
              ['yuehuwai-2024-san2', '三下'],
              ['yuehuwai-2024-si1', '四上'],
              ['yuehuwai-2024-si2', '四下'],
              ['yuehuwai-2024-wu1', '五上'],
              ['yuehuwai-2024-liu1', '六上'],
            ],
          },
          { name: '译林版 旧版', volumes: [['Yilin4_2', '四下']] },
          {
            name: '人教版 旧版',
            note: '三年级起点',
            next: 'volume',
            volumes: [
              ['san1', '三上'],
              ['san2', '三下'],
              ['si1', '四上'],
              ['si2', '四下'],
              ['wu1', '五上'],
              ['wu2', '五下'],
              ['liu1', '六上'],
              ['liu2', '六下'],
            ],
          },
          {
            name: '人教版 旧版',
            note: '一年级起点',
            next: 'volume',
            volumes: [
              ['pep-sl-yi1', '一上'],
              ['pep-sl-yi2', '一下'],
              ['pep-sl-er1', '二上'],
              ['pep-sl-er2', '二下'],
              ['pep-sl-san1', '三上'],
              ['pep-sl-san2', '三下'],
              ['pep-sl-si1', '四上'],
              ['pep-sl-si2', '四下'],
              ['pep-sl-wu1', '五上'],
              ['pep-sl-wu2', '五下'],
              ['pep-sl-liu1', '六上'],
              ['pep-sl-liu2', '六下'],
            ],
          },
          {
            name: '外研版 旧版',
            note: '三年级起点',
            next: 'volume',
            volumes: [
              ['waiyan3-1', '三上'],
              ['waiyan3-2', '三下'],
              ['waiyan4-1', '四上'],
              ['waiyan4-2', '四下'],
              ['waiyan5-1', '五上'],
              ['waiyan5-2', '五下'],
              ['waiyan6-1', '六上'],
              ['waiyan6-2', '六下'],
            ],
          },
          {
            name: '外研版 旧版',
            note: '一年级起点',
            next: 'volume',
            volumes: [
              ['waiyan9', '一上'],
              ['waiyan10', '一下'],
              ['waiyan11', '二上'],
              ['waiyan12', '二下'],
              ['waiyan13', '三上'],
              ['waiyan14', '三下'],
              ['waiyan15', '四上'],
              ['waiyan16', '四下'],
              ['waiyan17', '五上'],
              ['waiyan18', '五下'],
              ['waiyan19', '六上'],
              ['waiyan20', '六下'],
            ],
          },
          {
            name: '冀教版 旧版',
            note: '三年级起点',
            next: 'volume',
            volumes: [
              ['jijiao1', '三上'],
              ['jijiao2', '三下'],
              ['jijiao3', '四上'],
              ['jijiao4', '四下'],
              ['jijiao5', '五上'],
              ['jijiao6', '五下'],
              ['jijiao7', '六上'],
              ['jijiao8', '六下'],
            ],
          },
          'Cambridge_JOIN_IN',
        ],
      },
      {
        name: '初中',
        accepts: textbook(/[七八九]年级|初中|中考/),
        hint: TEXTBOOK_HINT,
        items: [
          'kebiao-2022-junior',
          {
            name: '人教版 新教材',
            next: 'volume',
            volumes: [
              ['pep-2024-qi1', '七上'],
              ['pep-2024-qi2', '七下'],
              ['pep-2024-ba1', '八上'],
              ['pep-2024-ba2', '八下'],
              ['pep-2024-jiu1', '九上'],
            ],
          },
          {
            name: '外研版 新教材',
            next: 'volume',
            volumes: [
              ['fltrp-2024-qi1', '七上'],
              ['fltrp-2024-qi2', '七下'],
              ['fltrp-2024-ba1', '八上'],
              ['fltrp-2024-ba2', '八下'],
              ['fltrp-2024-jiu1', '九上'],
            ],
          },
          {
            name: '译林版 新教材',
            next: 'volume',
            volumes: [
              ['yilin-2024-qi1', '七上'],
              ['yilin-2024-qi2', '七下'],
              ['yilin-2024-ba1', '八上'],
              ['yilin-2024-ba2', '八下'],
              ['yilin-2024-jiu1', '九上'],
            ],
          },
          {
            name: '沪教版 新教材',
            next: 'volume',
            volumes: [
              ['hujiao-2024-qi1', '七上'],
              ['hujiao-2024-qi2', '七下'],
              ['hujiao-2024-ba1', '八上'],
              ['hujiao-2024-ba2', '八下'],
              ['hujiao-2024-jiu1', '九上'],
            ],
          },
          {
            name: '仁爱版 新教材',
            note: '科学普及出版社',
            next: 'volume',
            volumes: [
              ['renai-2024-qi1', '七上'],
              ['renai-2024-qi2', '七下'],
              ['renai-2024-ba1', '八上'],
              ['renai-2024-ba2', '八下'],
              ['renai-2024-jiu1', '九上'],
            ],
          },
          {
            name: '冀教版 新教材',
            next: 'volume',
            volumes: [
              ['jijiao-2024-qi1', '七上'],
              ['jijiao-2024-qi2', '七下'],
              ['jijiao-2024-ba1', '八上'],
              ['jijiao-2024-ba2', '八下'],
              ['jijiao-2024-jiu1', '九上'],
            ],
          },
          {
            name: '北师大版 新教材',
            next: 'volume',
            volumes: [
              ['bnu-2024-qi1', '七上'],
              ['bnu-2024-qi2', '七下'],
              ['bnu-2024-ba1', '八上'],
              ['bnu-2024-ba2', '八下'],
              ['bnu-2024-jiu1', '九上'],
            ],
          },
          {
            name: '沪外教版 新教材',
            next: 'volume',
            volumes: [
              ['huwai-2024-qi1', '七上'],
              ['huwai-2024-qi2', '七下'],
            ],
          },
          {
            name: '鲁教版 新教材',
            note: '五四学制',
            next: 'volume',
            volumes: [
              ['lujiao-2024-liu1', '六上'],
              ['lujiao-2024-liu2', '六下'],
              ['lujiao-2024-qi1', '七上'],
            ],
          },
          {
            name: '上海 新教材',
            note: '五四学制',
            next: 'volume',
            volumes: [
              ['shanghai-2024-liu1', '六上'],
              ['shanghai-6-2word', '六下'],
              ['shanghai-2024-qi1', '七上'],
              ['shanghai-2024-qi2', '七下'],
            ],
          },
          {
            name: '人教版 旧版',
            next: 'volume',
            volumes: [
              ['qi1', '七上'],
              ['qi2', '七下'],
              ['ba1', '八上'],
              ['ba2', '八下'],
              ['jiu', '九年级'],
            ],
          },
          {
            name: '外研版 旧版',
            next: 'volume',
            volumes: [
              ['waiyan1', '七上'],
              ['waiyan2', '七下'],
              ['waiyan3', '八上'],
              ['waiyan4', '八下'],
              ['waiyan5', '九上'],
              ['waiyan6', '九下'],
            ],
          },
          {
            name: '冀教版 旧版',
            next: 'volume',
            volumes: [
              ['jijiao9', '七上'],
              ['jijiao10', '七下'],
              ['jijiao11', '八上'],
              ['jijiao12', '八下'],
              ['jijiao13', '九年级'],
            ],
          },
          'zhongkaohexin',
          'junior-phrases',
          'SHjuniormiddleOxford',
          'BJJuniorHigh',
          'new-waiyan1',
          'new-waiyan2',
        ],
      },
      {
        name: '高中',
        accepts: textbook(/高中|高考/),
        items: [
          'gaokao3500',
          'senior-words-shuffled',
          'gaokaozhentihexin',
          'gaokao-yuedu-gaopin',
          'zhongzhi-2020',
          'senior-phrases',
          'writing-topic-words',
          'gaokao-story-writing',
          'gaokao-practical-writing',
          {
            name: '人教版 新教材',
            next: 'volume',
            volumes: [
              ['pep-2019-bixiu1', '必修 1'],
              ['pep-2019-bixiu2', '必修 2'],
              ['pep-2019-bixiu3', '必修 3'],
              ['pep-2019-xuanbi1', '选必 1'],
              ['pep-2019-xuanbi2', '选必 2'],
              ['pep-2019-xuanbi3', '选必 3'],
              ['pep-2019-xuanbi4', '选必 4'],
            ],
          },
          {
            name: '译林版 新教材',
            next: 'volume',
            volumes: [
              ['Yilin1', '必修 1'],
              ['Yilin2', '必修 2'],
              ['Yilin3', '必修 3'],
              ['yilin-xuanbi1', '选必 1'],
              ['yilin-xuanbi2', '选必 2'],
              ['yilin-xuanbi3', '选必 3'],
              ['yilin-xuanbi4', '选必 4'],
            ],
          },
          {
            name: '外研版 新教材',
            next: 'volume',
            volumes: [
              ['waiyan7', '必修 1'],
              ['fltrp-2019-bixiu2', '必修 2'],
              ['fltrp-2019-bixiu3', '必修 3'],
              ['fltrp-2019-xuanbi1', '选必 1'],
              ['fltrp-2019-xuanbi2', '选必 2'],
              ['fltrp-2019-xuanbi3', '选必 3'],
              ['fltrp-2019-xuanbi4', '选必 4'],
            ],
          },
          {
            name: '北师大版 新教材',
            next: 'volume',
            volumes: [
              ['bnu-2019-bixiu1', '必修 1'],
              ['bnu-2019-bixiu2', '必修 2'],
              ['bnu-2019-bixiu3', '必修 3'],
              ['bnu-2019-xuanbi1', '选必 1'],
              ['bnu-2019-xuanbi2', '选必 2'],
              ['bnu-2019-xuanbi3', '选必 3'],
              ['bnu-2019-xuanbi4', '选必 4'],
            ],
          },
          {
            name: '上教版 新教材',
            next: 'volume',
            volumes: [
              ['shangjiao-2020-bixiu1', '必修 1'],
              ['shangjiao-2020-bixiu2', '必修 2'],
              ['shangjiao-2020-bixiu3', '必修 3'],
              ['shangjiao-2020-xuanbi1', '选必 1'],
              ['shangjiao-2020-xuanbi2', '选必 2'],
              ['shangjiao-2020-xuanbi3', '选必 3'],
              ['shangjiao-2020-xuanbi4', '选必 4'],
            ],
          },
          {
            name: '沪外教版 新教材',
            next: 'volume',
            volumes: [
              ['huwai-2020-bixiu1', '必修 1'],
              ['huwai-2020-bixiu2', '必修 2'],
              ['huwai-2020-bixiu3', '必修 3'],
              ['huwai-2020-xuanbi1', '选必 1'],
              ['huwai-2020-xuanbi2', '选必 2'],
              ['huwai-2020-xuanbi3', '选必 3'],
              ['huwai-2020-xuanbi4', '选必 4'],
            ],
          },
          {
            name: '人教版 旧版',
            next: 'volume',
            volumes: [
              ['renjiaogaozhong1', '必修 1'],
              ['renjiaogaozhong2', '必修 2'],
              ['renjiaogaozhong3', '必修 3'],
              ['renjiaogaozhong4', '必修 4'],
              ['renjiaogaozhong5', '必修 5'],
              ['renjiaogaozhong6', '选修 6'],
              ['renjiaogaozhong7', '选修 7'],
              ['renjiaogaozhong8', '选修 8'],
              ['renjiaogaozhong9', '选修 9'],
              ['renjiaogaozhong10', '选修 10'],
              ['renjiaogaozhong11', '选修 11'],
            ],
          },
          {
            name: '北师大版 旧版',
            next: 'volume',
            volumes: [
              ['beishi1', '必修 1'],
              ['beishi2', '必修 2'],
              ['beishi3', '必修 3'],
              ['beishi4', '必修 4'],
              ['beishi5', '必修 5'],
              ['beishi6', '选修 6'],
              ['beishi7', '选修 7'],
              ['beishi8', '选修 8'],
              ['beishi9', '选修 9'],
              ['beishi10', '选修 10'],
              ['beishi11', '选修 11'],
            ],
          },
          // It lacks 91 words that fltrp-2019-bixiu2 has.
          'waiyan8',
        ],
      },
    ],
  },
  {
    language: 'en',
    name: '四六级 · 考研',
    icon: 'college',
    shelves: [
      {
        name: '四六级',
        startWith: [
          {
            id: 'cet4',
            note: '四级从这本开始',
            sameExam: ['cet4-outline', 'cet4-common', 'cet4-word-families', 'xinghuoqiaoji_4', 'cet4-sub'],
          },
          {
            id: 'cet6',
            note: '六级从这本开始',
            sameExam: ['cet6-outline', 'cet6-common', 'cet6-high-freq', 'xinghuoqiaoji_6', 'cet6-sub'],
          },
        ],
        accepts: hasTag('大学英语'),
        items: [
          'cet4',
          'cet4-outline',
          'cet4-common',
          'cet4-word-families',
          'cet6',
          'cet6-outline',
          'cet6-common',
          'cet6-high-freq',
          'xinghuoqiaoji_4',
          'xinghuoqiaoji_6',
          'cet4-sub',
          'cet6-sub',
          'cet-phrases',
          'cet-translation-china',
        ],
      },
      {
        name: '考研',
        startWith: [{ id: 'kaoyan', note: '从这本开始' }],
        accepts: hasTag('考研'),
        items: [
          'kaoyan',
          'kaoyan_2024',
          'kaoyan-outline',
          'kaoyan-common',
          'kaoyan-exam-words',
          'kaoyan-phrases',
          'cet-kaoyan-writing',
          'kaoyan-interview',
          'linguistics-literature',
          'kaoyan-rare-senses',
          '926',
          'dancimimi_1',
          'dancimimi_2',
          'English_II',
          {
            name: '考研 hongbaoshu',
            volumes: [
              ['hongbaoshu-2026', '2026'],
              ['2025KaoYanHongBaoShu', '2025'],
              ['2024HongBao T1', '2024 上'],
              ['2024HongBao T2', '2024 下'],
            ],
          },
          {
            name: '考研 shanguo',
            volumes: [
              ['kaoyanshanguo2025', '2025'],
              ['kaoyanshanguo_2023', '2023'],
            ],
          },
          'tongdeng-xueli',
          'doctoral-words',
        ],
      },
      { name: '专四专八', items: ['level4', 'tem4-outline', 'level8', 'tem8-words'] },
      {
        name: '专升本 · 自考',
        accepts: (dict) => hasTag('自考英语二')(dict) || /专升本|专插本|自考|学位/.test(textOf(dict)),
        items: [
          '3000_ClassRoom_English_Words',
          'adult self-study examination',
          'adult-bachelor-english',
          'zhuan-cha-ben-ying-yu',
          'zhuan-sheng-ben-xue-shi',
          'self-taught-english1',
          'self-study_English1',
          'self-study_English2',
          'self-study_English3',
        ],
      },
      { name: '公共英语', items: ['pets1', 'pets2', 'pets3-2023', 'pets3', 'pets4', 'pets5'] },
      { name: '其他考试', items: ['neccs-c', 'english-ab', 'english-teacher-certificate', 'politics-news-translation'] },
      {
        name: '大学教材',
        accepts: hasTag('大学教材'),
        items: [
          {
            name: '新视野 读写教程',
            note: '第四版',
            next: 'volume',
            volumes: [
              ['nhce4-1', '第一册'],
              ['nhce4-2', '第二册'],
              ['nhce4-3', '第三册'],
              ['nhce4-4', '第四册'],
            ],
          },
          {
            name: '新视野 读写教程',
            note: '第三版',
            next: 'volume',
            volumes: [
              ['nhce3-1', '第一册'],
              ['nhce3-2', '第二册'],
              ['nhce3-3', '第三册'],
              ['nhce3-4', '第四册'],
            ],
          },
          {
            name: '大学进阶英语 综合教程',
            note: '全新版',
            next: 'volume',
            volumes: [
              ['nce-adv-1', '第一册'],
              ['nce-adv-2', '第二册'],
              ['nce-adv-3', '第三册'],
              ['nce-adv-4', '第四册'],
            ],
          },
          {
            name: '新标准 综合教程',
            note: '第三版',
            next: 'volume',
            volumes: [
              ['nsce3-1', '第一册'],
              ['nsce3-2', '第二册'],
              ['nsce3-3', '第三册'],
              ['nsce3-4', '第四册'],
            ],
          },
          {
            name: '新标准 综合教程',
            note: '第二版',
            next: 'volume',
            volumes: [
              ['nsce2-1', '第一册'],
              ['nsce2-2', '第二册'],
              ['nsce2-3', '第三册'],
              ['nsce2-4', '第四册'],
            ],
          },
          {
            name: '新世纪 综合教程',
            note: '英语专业，第二版',
            next: 'volume',
            volumes: [
              ['nce-major2-1', '第一册'],
              ['nce-major2-2', '第二册'],
              ['nce-major2-3', '第三册'],
              ['nce-major2-4', '第四册'],
              ['nce-major2-5', '第五册'],
              ['nce-major2-6', '第六册'],
            ],
          },
          {
            name: '英语专业 高级英语',
            note: '第四版',
            next: 'volume',
            volumes: [
              ['advanced-english4-1', '第一册'],
              ['advanced-english4-2', '第二册'],
            ],
          },
          {
            name: '英语专业 高级英语',
            note: '第三版',
            next: 'volume',
            volumes: [
              ['advanced-english3-1', '第一册'],
              ['advanced-english3-2', '第二册'],
            ],
          },
          {
            name: '全新版大学英语',
            note: '综合教程，第二版',
            next: 'volume',
            volumes: [
              ['nce2-1', '第一册'],
              ['nce2-2', '第二册'],
              ['nce2-3', '第三册'],
              ['nce2-4', '第四册'],
              ['nce2-5', '第五册'],
              ['nce2-6', '第六册'],
            ],
          },
          {
            name: '大学英语 精读',
            note: '第三版',
            next: 'volume',
            volumes: [
              ['ce-intensive3-1', '第一册'],
              ['ce-intensive3-2', '第二册'],
              ['ce-intensive3-3', '第三册'],
              ['ce-intensive3-4', '第四册'],
              ['ce-intensive3-5', '第五册'],
              ['ce-intensive3-6', '第六册'],
            ],
          },
          {
            name: '新编大学英语',
            note: '第二版',
            next: 'volume',
            volumes: [
              ['new-ce2-1', '第一册'],
              ['new-ce2-2', '第二册'],
              ['new-ce2-3', '第三册'],
              ['new-ce2-4', '第四册'],
            ],
          },
          {
            name: '新世纪大学英语',
            note: '综合教程，第二版',
            next: 'volume',
            volumes: [
              ['ncce2-1', '第一册'],
              ['ncce2-2', '第二册'],
              ['ncce2-3', '第三册'],
              ['ncce2-4', '第四册'],
            ],
          },
          {
            name: '21 世纪大学英语',
            note: '综合教程，S 版',
            next: 'volume',
            volumes: [
              ['ce21-s-1', '第一册'],
              ['ce21-s-2', '第二册'],
              ['ce21-s-3', '第三册'],
              ['ce21-s-4', '第四册'],
            ],
          },
          {
            name: '新目标大学英语',
            note: '综合教程',
            next: 'volume',
            volumes: [
              ['new-target-ce-1', '第一册'],
              ['new-target-ce-2', '第二册'],
              ['new-target-ce-3', '第三册'],
              ['new-target-ce-4', '第四册'],
            ],
          },
          {
            name: '大学体验英语',
            note: '综合教程，第四版',
            next: 'volume',
            volumes: [
              ['experiencing-english4-1', '上册'],
              ['experiencing-english4-2', '下册'],
            ],
          },
        ],
      },
    ],
  },
  {
    language: 'en',
    name: '雅思 · 托福',
    icon: 'abroad',
    shelves: [
      {
        name: '雅思',
        startWith: [{ id: 'ielts', note: '从这本开始' }],
        accepts: hasTag('IELTS'),
        items: [
          'ielts',
          'IELTSVocabularyBible',
          'ielts-leonwang-22',
          'awl',
          'ielts-reading-words',
          'ielts-writing-topics',
          'ielts-speaking-topics',
          'ielts-listening-answers',
          'IELTS_tinglichangjing',
          'liuxialai-ielts-listening-highfreq',
          'ielts_disorder',
          'ielts_order',
          'heqiong',
          'DuckCircle_IELTS',
          'ielts-reading-test-points',
          'ielts-reading-topics',
          'IELTS-807',
          'IELTS9988wangyong',
          'IELTSKingLu807',
          'IELTSXDF7000',
          'ielts-phrases',
          {
            name: '雅思 real 词汇',
            note: '按考过的次数分',
            volumes: [
              ['ielts-real-high', '高频'],
              ['ielts-real-5', '5 次'],
              ['ielts-real-4', '4 次'],
              ['ielts-real-3', '3 次'],
              ['ielts-real-2', '2 次'],
              ['ielts-real-1', '1 次'],
            ],
          },
          {
            name: '雅思 wang 听力语料库',
            volumes: [
              ['ieltsWang3', '第 3 章'],
              ['ieltsWang4', '第 4 章'],
              ['ieltsWang5', '第 5 章'],
              ['ieltsWang11', '第 11 章'],
            ],
          },
          {
            name: '雅思听力词汇 18 天',
            next: 'day',
            volumes: [
              ['IELTS-listening-18-days-1', '第 1 天'],
              ['IELTS-listening-18-days-2', '第 2 天'],
              ['IELTS-listening-18-days-3', '第 3 天'],
              ['IELTS-listening-18-days-4', '第 4 天'],
              ['IELTS-listening-18-days-5', '第 5 天'],
              ['IELTS-listening-18-days-6', '第 6 天'],
              ['IELTS-listening-18-days-7', '第 7 天'],
              ['IELTS-listening-18-days-8', '第 8 天'],
              ['IELTS-listening-18-days-9', '第 9 天'],
              ['IELTS-listening-18-days-10', '第 10 天'],
              ['IELTS-listening-18-days-11', '第 11 天'],
              ['IELTS-listening-18-days-12', '第 12 天'],
              ['IELTS-listening-18-days-13', '第 13 天'],
              ['IELTS-listening-18-days-14', '第 14 天'],
              ['IELTS-listening-18-days-15', '第 15 天'],
              ['IELTS-listening-18-days-16', '第 16 天'],
              ['IELTS-listening-18-days-17', '第 17 天'],
              ['IELTS-listening-18-days-18', '第 18 天'],
            ],
          },
          {
            name: 'xdf 雅思中级直通车',
            note: '听力',
            next: 'day',
            volumes: [
              ['IELTS-listening-NeworientalDirect-Task1', '第 1 天'],
              ['IELTS-listening-NeworientalDirect-Task2', '第 2 天'],
              ['IELTS-listening-NeworientalDirect-Task3', '第 3 天'],
              ['IELTS-listening-NeworientalDirect-Task4', '第 4 天'],
              ['IELTS-listening-NeworientalDirect-Task5', '第 5 天'],
              ['IELTS-listening-NeworientalDirect-Task6', '第 6 天'],
              ['IELTS-listening-NeworientalDirect-Task7', '第 7 天'],
              ['IELTS-listening-NeworientalDirect-Task8', '第 8 天'],
              ['IELTS-listening-NeworientalDirect-Task9', '第 9 天'],
              ['IELTS-listening-NeworientalDirect-Task10', '第 10 天'],
              ['IELTS-listening-NeworientalDirect-Task11', '第 11 天'],
              ['IELTS-listening-NeworientalDirect-Task12', '第 12 天'],
              ['IELTS-listening-NeworientalDirect-Task13', '第 13 天'],
              ['IELTS-listening-NeworientalDirect-Task14', '第 14 天'],
              ['IELTS-listening-NeworientalDirect-Task15', '第 15 天'],
              ['IELTS-listening-NeworientalDirect-Task16', '第 16 天'],
              ['IELTS-listening-NeworientalDirect-Task17', '第 17 天'],
              ['IELTS-listening-NeworientalDirect-Task18', '第 18 天'],
              ['IELTS-listening-NeworientalDirect-Task19', '第 19 天'],
            ],
          },
        ],
      },
      {
        name: '托福',
        startWith: [{ id: 'toefl', note: '从这本开始' }],
        accepts: hasTag('TOEFL'),
        items: ['toefl', 'TOEFL_ZhangHongYan', 'toeflad', 'toefl-order', 'toefl-writing', 'Categorized_TOEFL_Vocabulary_by_Zhanghongyan'],
      },
      {
        name: 'GRE · GMAT',
        accepts: hasTag('GRE', 'GMAT'),
        items: ['gre', 'ZaiYaoNiMing_GRE3000', 'gre3000', 'gmat', 'gre1500', 'GRE-computer-based-test', 'GRE_equivalent', 'GRE_ciyileiji'],
      },
      { name: 'SAT · ACT', accepts: hasTag('SAT'), items: ['sat-1700-2025-day-grouped', 'sat', 'SATen', 'act-words'] },
      {
        name: 'PTE',
        accepts: hasTag('PTE'),
        items: [
          'PTE_Basic_apeuni',
          'PTE_Advanced_apeuni.json',
          'PTE_junior',
          'PTE_senior',
          'WFD',
          'PTE_FIB_R_junior',
          'PTE_FIB_R_senior',
          'PTE_WFD',
          'PTE_FIB_L',
          'PTE_Read_apeuni.json',
          'PTE_Listening_apeuni.json',
          'Common-Phrases-PTE-Unofficial',
        ],
      },
      {
        name: '剑桥少儿 · KET · PET · FCE',
        accepts: hasTag('剑桥少儿', 'KET', 'PET', 'FCE', 'CEFR'),
        items: [
          {
            name: '剑桥少儿英语',
            next: 'level',
            volumes: [
              ['yle-starters', '一级 Starters'],
              ['yle-movers', '二级 Movers'],
              ['yle-flyers', '三级 Flyers'],
            ],
          },
          'ket',
          'pet-2024',
          'fce-words',
          'Common-Phrases-FCE-Unofficial',
          {
            name: 'CEFR 词汇',
            next: 'level',
            volumes: [
              ['cefr-c1', 'C1'],
              ['cefr-c2', 'C2'],
            ],
          },
        ],
      },
      {
        name: '国际课程',
        accepts: hasTag('国际课程'),
        items: [
          'intl-mathematics',
          'intl-physics',
          'intl-chemistry',
          'intl-biology',
          'intl-economics',
          'intl-business',
          'intl-computer-science',
          'intl-geography',
          'ap-psychology',
        ],
      },
      {
        name: '商务 · 托业',
        accepts: hasTag('BEC', 'TOEIC'),
        items: ['bec3', 'bec2', 'bec-preliminary', 'bec-vantage', 'bec-higher', 'TOEIC', 'toeic-3500'],
      },
      {
        name: '多邻国',
        items: [
          {
            name: '多邻国分级词汇',
            volumes: [
              ['Duolingo_Vocabulary_B1', 'B1'],
              ['Duolingo_Vocabulary_B2', 'B2'],
              ['Duolingo_Vocabulary_C1', 'C1'],
            ],
          },
        ],
      },
    ],
  },
  {
    language: 'en',
    name: '日常英语',
    icon: 'daily',
    shelves: [
      {
        name: '常用词',
        isDefault: true,
        items: [
          'common5000',
          'zero_to_talk',
          'english-2818',
          'basic-english-850',
          'Oxford3000',
          'Oxford5000',
          'coca_20000',
          'longman_communication_3000_words',
          'Macmillan7000',
          'voa',
          'roger',
          'tingshuokaoshi',
          {
            name: '超频单词',
            next: 'level',
            volumes: [
              ['frequently_used_words01', 'Level 1'],
              ['frequently_used_words02', 'Level 2'],
              ['frequently_used_words03', 'Level 3'],
            ],
          },
          {
            name: 'Top words',
            note: '按词性分的高频词',
            volumes: [
              ['top_2000_English_Words', '全部'],
              ['top_1500_nouns_Words', '名词'],
              ['top_1000_verb_Words', '动词'],
              ['top_500_Adj_Words', '形容词'],
              ['top_250_Adv_Words', '副词'],
              ['top_60_Pronouns', '代词'],
              ['top_50_Prepositions', '介词'],
            ],
          },
          // English words, for those who know German.
          'en2german',
        ],
      },
      {
        name: '新概念',
        accepts: hasTag('新概念英语'),
        items: [
          {
            name: '新概念英语 新版',
            next: 'volume',
            volumes: [
              ['nce-new-1', '第一册'],
              ['nce-new-2', '第二册'],
              ['nce-new-3', '第三册'],
              ['nce-new-4', '第四册'],
            ],
          },
          {
            name: '新概念英语',
            next: 'volume',
            volumes: [
              ['nce1', '第一册'],
              ['nce2', '第二册'],
              ['nce3', '第三册'],
              ['nce4', '第四册'],
            ],
          },
          {
            name: '新概念英语 青少版',
            next: 'volume',
            volumes: [
              ['nce-junior-starter-a', '入门级 A'],
              ['nce-junior-starter-b', '入门级 B'],
              ['nce-junior-1a', '1A'],
              ['nce-junior-1b', '1B'],
              ['nce-junior-2a', '2A'],
              ['nce-junior-2b', '2B'],
              ['nce-junior-3a', '3A'],
              ['nce-junior-3b', '3B'],
              ['nce-junior-4a', '4A'],
              ['nce-junior-4b', '4B'],
              ['nce-junior-5a', '5A'],
              ['nce-junior-5b', '5B'],
            ],
          },
        ],
      },
      {
        name: '分级阅读',
        accepts: hasTag('RAZ', 'EF'),
        items: [
          {
            name: 'RAZ 分级阅读',
            next: 'level',
            gapsBefore: ['raz-all'],
            volumes: [
              ['raz-AA', 'AA'],
              ['raz-A', 'A'],
              ['raz-B', 'B'],
              ['raz-C', 'C'],
              ['raz-D', 'D'],
              ['raz-E', 'E'],
              ['raz-F', 'F'],
              ['raz-G', 'G'],
              ['raz-H', 'H'],
              ['raz-I', 'I'],
              ['raz-J', 'J'],
              ['raz-K', 'K'],
              ['raz-L', 'L'],
              ['raz-M', 'M'],
              ['raz-N', 'N'],
              ['raz-O', 'O'],
              ['raz-P', 'P'],
              ['raz-Q', 'Q'],
              ['raz-R', 'R'],
              ['raz-S', 'S'],
              ['raz-T', 'T'],
              ['raz-U', 'U'],
              ['raz-V', 'V'],
              ['raz-W', 'W'],
              ['raz-X', 'X'],
              ['raz-Y', 'Y'],
              ['raz-Z', 'Z'],
              ['raz-Z1', 'Z1'],
              ['raz-Z2', 'Z2'],
              ['raz-all', '全部'],
            ],
          },
          {
            name: 'EF 等级',
            next: 'level',
            volumes: [
              ['eflevel1', '1'],
              ['eflevel2', '2'],
              ['eflevel3', '3'],
              ['eflevel4', '4'],
              ['eflevel5', '5'],
              ['eflevel6', '6'],
              ['eflevel7', '7'],
              ['eflevel8', '8'],
              ['eflevel9', '9'],
              ['eflevel10', '10'],
              ['eflevel11', '11'],
              ['eflevel12', '12'],
              ['eflevel13', '13'],
              ['eflevel14', '14'],
              ['eflevel15', '15'],
              ['eflevel16', '16'],
            ],
          },
          '4000_Essential_English_Words1',
          '4000_Essential_English_Words2',
          'ReadingExplorer3',
        ],
      },
      {
        name: '生活 · 场景',
        items: [
          'travel-survival-english',
          'countries-capitals-cities',
          'home-daily-life',
          'food-cooking-menu',
          'beauty-shopping',
          'internet-slang',
          'study-abroad-campus-life',
          'health-clinic-fitness',
          'parenting-childcare',
          'job-interview-career',
          'office-daily-english',
          'sports-outdoor-gaming-english',
          'game-farm-life',
          'game-block-building',
        ],
      },
      {
        name: '动词变化 · 拼写 · 短语 · 句型',
        items: ['irregular-verbs', 'commonly-misspelled-words', 'phrasal-verbs-core', 'golden-collocations', 'global-media-idioms'],
      },
      {
        name: '词根词缀',
        items: ['word-roots-families', 'confusable-words-pairs', 'word roots1', 'suffix word', 'Merriam_Webster_sVocabularyBuilder'],
      },
      {
        name: '专业词汇',
        accepts: (dict) => hasTag('专业英语')(dict) || dict.category === '专业词汇',
        items: [
          'academic-paper-writing',
          'finance-accounting-core',
          'accounting-audit',
          'product-design-growth',
          'legal-contracts-compliance',
          'legal-english',
          'cross-border-ecommerce',
          'foreign-trade-logistics',
          'hotel-restaurant-service',
          'hardware-semiconductor-ev',
          'mechanical-automotive',
          'electrical-automation',
          'construction-site',
          'biotech-pharma-clinical',
          'psychology-cognitive-science',
          'math-physics-stem-english',
          'film-music-art-photography',
          'climate-clean-energy-esg',
          'itVocabulary',
          'archVocabulary',
          'Geophysics1988',
          'biomedical-terms',
          'medical-english',
          'nursing-english',
          'aviation',
          'maritime-english',
        ],
      },
    ],
  },
  {
    language: 'en',
    name: '编程',
    icon: 'code',
    shelves: [
      {
        name: '编程',
        accepts: (dict) => dict.languageCategory === 'code',
        items: [
          'coder',
          'ai-llm-agent',
          'modern-fullstack-cloud',
          'modern-dev-cli',
          'typescript-react-api',
          'python-data-ai-api',
          'algorithm-dsa-english',
          'modern-css-html-dom',
          'java-spring-backend-api',
          'go-modern-backend-api',
          'rust-modern-systems-api',
          'cpp-modern-stl-api',
          'modern-sql-databases',
          'security-devsecops-arch',
          'linuxCommand',
          'oi-xcpc',
          {
            name: 'JavaScript',
            volumes: [
              ['jsArray', 'Array'],
              ['jsString', 'String'],
              ['jsObject', 'Object'],
              ['jsNumber', 'Number'],
              ['jsMath', 'Math'],
              ['jsDate', 'Date'],
              ['jsMapSet', 'Map & Set'],
              ['jsPromise', 'Promise'],
              ['jsGlobal', 'Global'],
            ],
          },
          {
            name: 'Python',
            volumes: [
              ['python-builtin', 'Built-in'],
              ['python-string', 'string'],
              ['python-set', 'set'],
              ['python-array', 'array'],
              ['python-math', 'math'],
              ['python-date', 'date'],
              ['python-file', 'file'],
              ['python-class', 'class'],
              ['python-system', 'system'],
            ],
          },
          {
            name: 'Java',
            volumes: [
              ['javaString', 'String'],
              ['javaStringBuffer', 'StringBuffer'],
              ['javaCharacter', 'Character'],
              ['javeArrayList', 'ArrayList'],
              ['javaLinkedList', 'LinkedList'],
              ['javaHashmap', 'HashMap'],
            ],
          },
          {
            name: 'Rust',
            volumes: [
              ['rustKeyword', '关键字'],
              ['rustString', 'String'],
              ['rustVector', 'Vector'],
              ['rustHashMap', 'HashMap'],
            ],
          },
          {
            name: 'C#',
            volumes: [
              ['csharpKeywords', '关键字'],
              ['csharpString', 'String'],
              ['csharpList', 'List'],
            ],
          },
          {
            name: 'Go',
            volumes: [
              ['go_keyword', '关键字'],
              ['go_builtin', '内建函数'],
            ],
          },
          {
            name: 'SQL',
            volumes: [
              ['sql-lower-case', '小写'],
              ['sql-upper-case', '大写'],
            ],
          },
          {
            name: '少儿编程',
            volumes: [
              ['childCode', 'Python'],
              ['childCode002', 'Turtle'],
              ['childCode003', 'C++'],
              ['childCode004', 'Arduino'],
            ],
          },
          'ai-machine-learning',
          'ai-ai-for-science',
          'SoundSfxKey2',
          'SoundSfxKey',
        ],
      },
    ],
  },
  {
    language: 'ja',
    name: '日语',
    isOnePage: true,
    startWith: [{ id: 'japanese-hiragana', note: '先把平假名、片假名打熟，再练 N5' }],
    shelves: [
      {
        name: '入门',
        items: [
          {
            name: '五十音',
            volumes: [
              ['japanese-hiragana', '平假名'],
              ['japanese-katakana', '片假名'],
            ],
          },
        ],
      },
      {
        name: '教材',
        items: [
          {
            name: '标准日本语',
            volumes: [
              ['biaori-chuji-1', '初级上'],
              ['biaori-chuji-2', '初级下'],
              ['biaori-zhongji-1', '中级上'],
              ['biaori-zhongji-2', '中级下'],
            ],
          },
          {
            name: '大家的日语',
            volumes: [
              ['minna-no-nihongo-1', '初级 1'],
              ['minna-no-nihongo-2', '初级 2'],
            ],
          },
          {
            name: '高考日语',
            volumes: [
              ['gaokao-japanese-1', '基础词'],
              ['gaokao-japanese-2', '高中词'],
            ],
          },
        ],
      },
      {
        name: '考试',
        items: [
          {
            name: '日语单词',
            note: '中文释义',
            next: 'level',
            volumes: [
              ['japanese002-zh', 'N5'],
              ['japanese003-zh', 'N4'],
              ['japanese004-zh', 'N3'],
              ['japanese005-zh', 'N2'],
              ['japanese006-zh', 'N1'],
            ],
          },
          {
            name: '日语单词',
            note: '英文释义',
            next: 'level',
            volumes: [
              ['japanese002', 'N5'],
              ['japanese003', 'N4'],
              ['japanese004', 'N3'],
              ['japanese005', 'N2'],
              ['japanese006', 'N1'],
            ],
          },
          {
            name: '日语留考',
            volumes: [
              ['ja-eju-science', '数学和理科'],
              ['ja-eju-japan-world', '综合科目'],
            ],
          },
          {
            name: '日语高频单词',
            next: 'level',
            volumes: [
              ['japanese0010', 'N4 N5'],
              ['japanese009', 'N3'],
              ['japanese008', 'N2'],
              ['japanese007', 'N1'],
            ],
          },
        ],
      },
      {
        name: '常用词和用法',
        accepts: (dict) => dict.languageCategory === 'ja',
        items: [
          'japanese001-zh',
          'japanese001',
          'ja-numbers-counters',
          'ja-special-readings',
          'ja-transitive-pairs',
          'ja-false-friends',
          'ja-loanwords',
          'ja-jlpt-grammar-connectors',
          'ja-compound-verbs-idioms',
          'ja-yojijukugo',
          'ja-onomatopoeia-300',
        ],
      },
      {
        name: '生活和工作',
        items: [
          'ja-travel-survival',
          'ja-living-in-japan',
          'ja-part-time-job',
          'ja-it-workplace',
          'ja-news',
          'ja-anime-daily-spoken',
          'ja-anime-novels',
        ],
      },
    ],
  },
  {
    language: 'ko',
    name: '韩语',
    isOnePage: true,
    startWith: [{ id: 'yonsei-korean-1', note: '零基础，从打招呼和自我介绍学起' }],
    shelves: [
      {
        name: '教材',
        accepts: (dict) => dict.languageCategory === 'ko',
        items: [
          {
            name: '延世韩国语',
            next: 'volume',
            volumes: [
              ['yonsei-korean-1', '1'],
              ['yonsei-korean-2', '2'],
              ['yonsei-korean-3', '3'],
              ['yonsei-korean-4', '4'],
              ['yonsei-korean-5', '5'],
              ['yonsei-korean-6', '6'],
            ],
          },
        ],
      },
      { name: '考试', items: ['topik-1', 'topik-2', 'topik-3'] },
      { name: '生活', items: ['korean-campus', 'korean-food', 'korean-shopping', 'korean-doctor', 'korean-drama'] },
      { name: '学习和工作', items: ['korean-academic', 'korean-work'] },
      { name: '词汇和变化', items: ['korean-idioms', 'korean-loanwords', 'korean-hanja-words', 'korean-irregular'] },
    ],
  },
  {
    language: 'de',
    name: '德语',
    isOnePage: true,
    startWith: [{ id: 'goethe-a1', note: '零基础，从打招呼和自我介绍学起' }],
    shelves: [
      {
        name: '教材',
        items: [
          {
            name: '新一代大学德语',
            next: 'volume',
            volumes: [
              ['NewGenerationCollegeGerman1', '1'],
              ['NewGenerationCollegeGerman2', '2'],
            ],
          },
          'german-gaozhong',
        ],
      },
      { name: '考试', items: ['goethe-a1', 'goethe-a2', 'goethe-b1', 'german-b2', 'german-academic', 'german-studienkolleg'] },
      {
        name: '常用词和用法',
        accepts: (dict) => dict.languageCategory === 'de',
        items: [
          'german2en',
          'german-irregular-verbs',
          'german-verb-prepositions',
          'german-adjective-noun-prepositions',
          'german-noun-verb-phrases',
          'german-verb-families',
          'german-idioms',
        ],
      },
      {
        name: '生活和工作',
        items: [
          'german-office-visits',
          'german-doctor',
          'german-food',
          'german-driving',
          'german-work',
          'german-nursing',
          'german-engineering',
          'german-business',
        ],
      },
    ],
  },
  {
    language: 'fr',
    name: '法语',
    isOnePage: true,
    startWith: [{ id: 'french-gaozhong', note: '零基础，从家人和常用动词学起' }],
    shelves: [
      { name: '教材', items: ['french-gaozhong'] },
      {
        name: '常用词和用法',
        accepts: (dict) => dict.languageCategory === 'fr',
        items: [
          'french-common',
          {
            name: '法语进阶词',
            next: 'volume',
            volumes: [
              ['french-advanced-1', '上册'],
              ['french-advanced-2', '下册'],
            ],
          },
          'french-conjugation',
          'french-verb-prepositions',
          'french-connectors',
          'french-expressions',
          'french-colloquial',
          'french-false-friends',
          'french-genders',
        ],
      },
      {
        name: '生活和工作',
        items: [
          'french-travel',
          'french-food',
          'french-settling',
          'french-health',
          'french-work',
          'french-canada',
          'french-university',
          'french-home',
          'french-news',
        ],
      },
    ],
  },
  {
    language: 'es',
    name: '西班牙语',
    isOnePage: true,
    startWith: [{ id: 'spanish-gaozhong', note: '零基础，从家人和身边的人学起' }],
    shelves: [
      { name: '教材', items: ['spanish-gaozhong'] },
      {
        name: '常用词和用法',
        accepts: (dict) => dict.languageCategory === 'es',
        items: [
          'spanish-common',
          {
            name: '西班牙语进阶词',
            next: 'volume',
            volumes: [
              ['spanish-advanced-1', '上册'],
              ['spanish-advanced-2', '下册'],
            ],
          },
          'spanish-conjugation',
          'spanish-verb-prepositions',
          'spanish-connectors',
          'spanish-expressions',
          'spanish-colloquial',
          'spanish-false-friends',
          'spanish-genders',
          'spanish-latin-america',
        ],
      },
      {
        name: '生活和工作',
        items: [
          'spanish-travel',
          'spanish-food',
          'spanish-settling',
          'spanish-health',
          'spanish-business',
          'spanish-university',
          'spanish-home',
          'spanish-news',
        ],
      },
    ],
  },
  {
    language: 'ru',
    name: '俄语',
    isOnePage: true,
    startWith: [{ id: 'russian-chuzhong', note: '零基础，初中课本的词' }],
    shelves: [
      {
        name: '教材',
        accepts: (dict) => dict.languageCategory === 'ru',
        items: ['russian-chuzhong', 'russian-gaozhong', 'russian-daxue-3'],
      },
      { name: '考试', items: ['russian-a1', 'russian-a2', 'russian-b1'] },
      { name: '常用词和用法', items: ['russian-verbs-aspect', 'russian-cases', 'russian-forms', 'russian-upper', 'russian-idioms'] },
      {
        name: '生活和工作',
        items: [
          'russian-travel',
          'russian-life',
          'russian-medical',
          'russian-study',
          'russian-prep-science',
          'russian-business',
          'russian-engineering',
          'russian-news',
          'russian-culture',
        ],
      },
    ],
  },
  {
    language: 'pt',
    name: '葡萄牙语',
    isOnePage: true,
    startWith: [{ id: 'portuguese-basic', note: '零基础，最常用的词' }],
    shelves: [
      { name: '入门', accepts: (dict) => dict.languageCategory === 'pt', items: ['portuguese-basic'] },
      { name: '考试', items: ['portuguese-a2', 'portuguese-b1', 'portuguese-b2', 'portuguese-c1'] },
      {
        name: '常用词和用法',
        items: [
          'portuguese-brazil',
          'portuguese-verb-forms',
          'portuguese-verb-prepositions',
          'portuguese-confusing-words',
          'portuguese-idioms',
          'portuguese-news',
        ],
      },
      {
        name: '生活和工作',
        items: [
          'portuguese-travel',
          'portuguese-paperwork',
          'portuguese-health',
          'portuguese-trade-brazil',
          'portuguese-shop',
          'portuguese-construction',
          'portuguese-power-cars-brazil',
          'portuguese-office',
          'portuguese-law-macau',
        ],
      },
    ],
  },
  {
    language: 'it',
    name: '意大利语',
    isOnePage: true,
    startWith: [{ id: 'italian-basic', note: '零基础，最常用的词' }],
    shelves: [
      { name: '入门', accepts: (dict) => dict.languageCategory === 'it', items: ['italian-basic'] },
      { name: '考试', items: ['italian-a2', 'italian-b1', 'italian-b2', 'italian-driving'] },
      { name: '常用词和用法', items: ['italian-verb-forms', 'italian-news', 'italian-spoken'] },
      {
        name: '生活和工作',
        items: [
          'italian-paperwork',
          'italian-home',
          'italian-health',
          'italian-restaurant',
          'italian-shop',
          'italian-fashion',
          'italian-trade',
          'italian-university',
          'italian-travel',
          'italian-art',
          'italian-music-terms',
          'italian-opera',
        ],
      },
    ],
  },
  {
    language: 'id',
    name: '印尼语',
    isOnePage: true,
    startWith: [{ id: 'indonesian-basic', note: '零基础，最常用的词' }],
    shelves: [
      { name: '入门', items: ['indonesian-basic'] },
      {
        name: '常用词和用法',
        accepts: (dict) => dict.languageCategory === 'id',
        items: [
          'indonesian-a2',
          'indonesian-b1',
          'indonesian-b2',
          'indonesian-affixes',
          'indonesian-colloquial',
          'indonesian-idioms',
          'indonesian-news',
          'indonesian_highFrequency_3043',
        ],
      },
      {
        name: '生活和工作',
        items: [
          'indonesian-travel',
          'indonesian-food',
          'indonesian-paperwork',
          'indonesian-health',
          'indonesian-customs',
          'indonesian-factory',
          'indonesian-safety',
          'indonesian-smelter',
          'indonesian-construction',
          'indonesian-business',
          'indonesian-hr-tax',
          'indonesian-trade',
        ],
      },
    ],
  },
  {
    language: 'other',
    name: '其他语言',
    isOnePage: true,
    shelves: [
      {
        name: '哈萨克语',
        accepts: (dict) => dict.languageCategory === 'kk',
        items: ['kazakh_basic_3000_arabic_hapin', 'kazakh_basic_3000_cyrillic_hapin'],
      },
    ],
  },
]

/** The set of each volume, and its position there. */
export const dictionaryVolumes = new Map<string, { set: DictionarySet; index: number }>()
const setNames = new Set<string>()
/** Sets that share their name with an earlier one, so that only their note tells them apart. */
export const setsWithUsedName = new Set<DictionarySet>()

dictionaryTabs.forEach(({ shelves }) =>
  shelves.forEach(({ items }) =>
    items.forEach((item) => {
      if (typeof item === 'string') return
      if (setNames.has(item.name)) setsWithUsedName.add(item)
      setNames.add(item.name)
      item.volumes.forEach(([id], index) => dictionaryVolumes.set(id, { set: item, index }))
    }),
  ),
)

/**
 * Dictionaries that have nearly the same words as a better one, which is named after each of them.
 * The gallery shows them only to those who have practiced them.
 */
export const supersededDictionaries: Record<string, string> = {
  // These have no parts of speech, or repeat the forms of each word in the definition.
  gre3000: 'ZaiYaoNiMing_GRE3000',
  PTE_junior: 'PTE_Basic_apeuni',
  PTE_senior: 'PTE_Advanced_apeuni.json',
  // All of its words are in the other one, which has 72 more.
  bec2: 'bec3',
  // They lack many words of the book, and have words that are not in it.
  'new-waiyan1': 'fltrp-2024-qi1',
  'new-waiyan2': 'fltrp-2024-qi2',
}
