/**
 * What people call an exam, a book or a publisher, for the search in the gallery.
 *
 * To add a name, put it in `words` and say which dictionaries it means:
 * - ids: these dictionaries, which are also listed first, in this order
 * - tags, categories: every dictionary with one of them
 * - text: every dictionary whose Chinese name or description matches
 *
 * Case, spaces and punctuation do not matter, and 三 is the same as 3. Names, descriptions
 * and tags are searched anyway, so only add what they do not say.
 * `yarn check:dicts` reports an entry that matches no dictionary.
 */
export type DictionaryAlias = {
  words: string[]
  ids?: string[]
  tags?: string[]
  categories?: string[]
  text?: RegExp
}

const GRADES = '一二三四五六七八九'.split('')

export const dictionaryAliases: DictionaryAlias[] = [
  // 国内考试
  {
    words: ['四级', '英语四级', '大学英语四级', 'siji'],
    ids: ['cet4', 'cet4-outline', 'cet4-word-families', 'cet4-sub', 'xinghuoqiaoji_4', 'cet-phrases'],
  },
  {
    words: ['六级', '英语六级', '大学英语六级', 'liuji'],
    ids: ['cet6', 'cet6-outline', 'cet6-high-freq', 'cet6-sub', 'xinghuoqiaoji_6', 'cet-phrases'],
  },
  {
    words: ['四六级', 'CET'],
    ids: [
      'cet4',
      'cet6',
      'cet4-outline',
      'cet4-word-families',
      'cet6-outline',
      'cet6-high-freq',
      'cet4-sub',
      'cet6-sub',
      'xinghuoqiaoji_4',
      'xinghuoqiaoji_6',
    ],
  },
  { words: ['星火', '星火英语'], ids: ['xinghuoqiaoji_4', 'xinghuoqiaoji_6'] },
  { words: ['专四', '专业四级', '英专四级', 'TEM4'], ids: ['level4', 'tem4-outline'] },
  { words: ['专八', '专业八级', '英专八级', 'TEM8'], ids: ['level8', 'tem8-words'] },
  { words: ['考研', '研究生考试', 'kaoyan'], tags: ['考研'] },
  { words: ['红宝书', '考研红宝书', 'hongbaoshu'], ids: ['hongbaoshu-2026', '2025KaoYanHongBaoShu', '2024HongBao T1', '2024HongBao T2'] },
  { words: ['英语一', '考研英语一'], ids: ['kaoyan-outline', 'dancimimi_1', 'self-taught-english1'] },
  { words: ['英语二', '考研英语二'], ids: ['English_II', 'dancimimi_2'] },
  { words: ['考研闪过', '闪过'], ids: ['kaoyanshanguo2025', 'kaoyanshanguo_2023'] },
  { words: ['自考', '自学考试'], tags: ['自考英语二'] },
  { words: ['熟词生义', '一词多义', '僻义'], ids: ['kaoyan-rare-senses'] },
  { words: ['恋词', '恋练有词', '考研5500', '考研真题'], ids: ['kaoyan-exam-words'] },
  { words: ['公共英语', 'PETS'], ids: ['pets1', 'pets2', 'pets3-2023', 'pets3', 'pets4', 'pets5'] },
  { words: ['公共英语一级', 'PETS1'], ids: ['pets1'] },
  { words: ['公共英语二级', 'PETS2'], ids: ['pets2'] },
  { words: ['公共英语三级', 'PETS3'], ids: ['pets3-2023', 'pets3'] },
  { words: ['公共英语四级', 'PETS4'], ids: ['pets4'] },
  { words: ['公共英语五级', 'PETS5'], ids: ['pets5'] },
  { words: ['同等学力', '申硕'], ids: ['tongdeng-xueli'] },
  { words: ['考博', '博士英语'], ids: ['doctoral-words'] },
  { words: ['词组', '短语', '固定搭配'], ids: ['cet-phrases', 'kaoyan-phrases', 'ielts-phrases', 'senior-phrases', 'junior-phrases'] },
  { words: ['AB级', 'A级', 'B级', '应用能力考试', '高职英语', 'PRETCO'], ids: ['english-ab'] },
  { words: ['大英赛', '英语竞赛', 'NECCS'], ids: ['neccs-c'] },
  { words: ['学位英语', '成人英语', '成人学位', '成考英语'], ids: ['adult-bachelor-english', 'zhuan-sheng-ben-xue-shi'] },
  { words: ['英语专业', '英专'], ids: ['level4', 'tem4-outline', 'level8', 'tem8-words'], text: /英语专业/ },
  { words: ['高考', 'gaokao'], ids: ['gaokao3500', 'gaokaozhentihexin', 'gaokao-yuedu-gaopin'] },
  { words: ['中考', 'zhongkao'], ids: ['zhongkaohexin'] },

  // 留学和国际考试
  { words: ['雅思', 'IELTS', 'yasi'], ids: ['ielts'], tags: ['IELTS'] },
  { words: ['学术英语', '学术词汇', 'Academic Word List', 'AWL'], ids: ['awl'] },
  { words: ['雅思王', '王陆', '王陆语料库', '雅思王听力'], ids: ['ielts-reading-words'], text: /雅思wang|wanglu/i },
  { words: ['新东方'], text: /xdf/i },
  { words: ['何琼'], ids: ['heqiong'] },
  { words: ['刘洪波'], ids: ['ielts-leonwang-22', 'IELTSVocabularyBible', 'ielts-reading-test-points', 'ielts-reading-topics'] },
  { words: ['538', '雅思538', '考点词真经', '阅读考点词'], ids: ['ielts-reading-topics', 'ielts-reading-test-points'] },
  { words: ['刘晓艳', '刘晓燕'], ids: ['cet4-word-families'] },
  { words: ['托福', 'TOEFL', 'tuofu'], ids: ['toefl'], tags: ['TOEFL'] },
  { words: ['张红岩'], ids: ['TOEFL_ZhangHongYan', 'Categorized_TOEFL_Vocabulary_by_Zhanghongyan'] },
  { words: ['托业', 'tuoye'], tags: ['TOEIC'] },
  { words: ['美国高考'], tags: ['SAT'] },
  { words: ['医学', '医学英语', '医护', '医学考博'], ids: ['medical-english', 'biomedical-terms'] },
  { words: ['商务英语', '剑桥商务英语'], tags: ['BEC'] },
  { words: ['猩际'], text: /xingji/ },
  { words: ['剑桥英语', '剑桥五级'], ids: ['ket', 'pet-2024', 'fce-words', 'Common-Phrases-FCE-Unofficial'] },
  { words: ['Ogden', '基础英语'], ids: ['basic-english-850'] },
  { words: ['多邻国', 'Duolingo'], text: /多邻国/ },
  { words: ['朗文'], ids: ['longman_communication_3000_words'] },
  { words: ['韦小绿', '韦氏'], ids: ['Merriam_Webster_sVocabularyBuilder'] },

  // 教材
  { words: ['新概念', 'NCE', 'xingainian'], tags: ['新概念英语'] },
  { words: ['青少版', '青少年版', '新概念青少版', '新概念青少年版'], text: /新概念青少版/ },
  { words: ['大学英语', '大学英语教材', '大一英语', '大二英语'], tags: ['大学教材'] },
  { words: ['新视野', '新视野大学英语', 'nhce'], text: /新视野/ },
  { words: ['进阶英语', '全新版大学进阶英语'], text: /进阶英语/ },
  { words: ['新标准大学英语', '新标准'], text: /新标准大学英语/ },
  { words: ['新世纪'], text: /新世纪/ },
  { words: ['综合教程'], text: /综合教程/ },
  { words: ['二十一世纪', '二十一世纪大学英语'], text: /21 世纪大学英语/ },
  { words: ['浙大', '浙大版'], text: /新编大学英语/ },
  { words: ['高级英语', '高英'], text: /高级英语/ },
  { words: ['人教版', '人教社', 'PEP', 'renjiaoban'], tags: ['人教版'] },
  { words: ['外研版', '外研社', 'waiyanban'], tags: ['外研版'] },
  { words: ['译林版', '苏教版', '牛津译林', 'yilinban'], tags: ['译林版'] },
  { words: ['北师大版', '北京师范大学'], tags: ['北师大'] },
  { words: ['冀教版', '河北教育', 'jijiaoban'], tags: ['冀教版'] },
  { words: ['沪教版', '沪教牛津', '上海牛津'], ids: ['SHjuniormiddleOxford', 'shanghai-6-2word'], tags: ['沪教版'] },
  { words: ['英孚'], tags: ['EF'] },
  // 冀教版的「三年级起点」说的是从几年级开始学，不是这本书的年级
  { words: ['小学'], text: /[一二三四五六]年级(?!起点)|小学/ },
  { words: ['初中'], text: /[七八九]年级|初中/ },
  { words: ['初一'], text: /七年级/ },
  { words: ['初二'], text: /八年级/ },
  { words: ['初三'], text: /九年级/ },
  { words: ['高一'], text: /高中必修[123](?!\d)/ },
  { words: ['高二'], text: /高中(必修[45]|选修[678])$|选择性必修/ },
  { words: ['选必'], text: /高中选择性必修/ },
  { words: ['新课标', '新版教材'], text: /新教材/ },
  { words: ['高三'], ids: ['gaokao3500', 'gaokaozhentihexin', 'gaokao-yuedu-gaopin'], text: /高中选修(9|10|11)$/ },
  // 「三上」「九下」，九年级有的只有全一册
  ...GRADES.flatMap((grade) => [
    { words: [`${grade}上`], text: new RegExp(`${grade}年级(上|全册)`) },
    { words: [`${grade}下`], text: new RegExp(`${grade}年级(下|全册)`) },
  ]),

  // 词性和构词
  { words: ['名词'], ids: ['top_1500_nouns_Words'] },
  { words: ['动词'], ids: ['top_1000_verb_Words'] },
  { words: ['形容词'], ids: ['top_500_Adj_Words'] },
  { words: ['副词'], ids: ['top_250_Adv_Words'] },
  { words: ['代词'], ids: ['top_60_Pronouns'] },
  { words: ['介词'], ids: ['top_50_Prepositions'] },
  { words: ['词根', '词根词缀'], ids: ['word roots1', 'suffix word', 'Merriam_Webster_sVocabularyBuilder'] },
  { words: ['词缀', '后缀'], ids: ['suffix word'] },

  // 编程
  { words: ['编程', '程序员', '写代码', 'biancheng'], ids: ['coder'], categories: ['代码练习'] },
  { words: ['JS', '前端'], tags: ['JavaScript'] },
  { words: ['Go 语言'], tags: ['golang'] },
  { words: ['数据库'], tags: ['SQL'] },
  { words: ['信奥', '信息学竞赛', '算法竞赛'], ids: ['oi-xcpc'] },

  // 其他语言
  { words: ['日语', '日文', 'JLPT', '日语能力考', 'riyu'], categories: ['日语学习'] },
  ...['一', '二', '三', '四', '五'].map((level, index) => ({
    words: [`日语${level}级`, `日语 N${index + 1}`],
    text: new RegExp(`N${index + 1}`),
  })),
  { words: ['五十音', '假名', '50 音', '五十音图'], tags: ['五十音'] },
  { words: ['德语', '德文', 'deyu'], categories: ['德语学习'] },
  { words: ['印尼语', '印度尼西亚语'], categories: ['印尼语'] },
]
