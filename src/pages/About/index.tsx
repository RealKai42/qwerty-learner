import Awards from './Awards'
import Dictionaries from './Dictionaries'
import { FeatureCard, FeatureGroup, LEAD, PANEL_COLOR, PHRASES, SECTION_TITLE, SMALL_TITLE } from './FeatureCard'
import PracticeDemo from './PracticeDemo'
import ReviewMetadata from './ReviewMetadata'
import StartPractice from './StartPractice'
import { SupportButton, SupportDialog, SupportLink } from './Support'
import { AboutFooter, AboutHeader } from './frame'
import {
  DictationPicture,
  HeatmapPicture,
  KnownWordPicture,
  ListenPicture,
  MistakesPicture,
  ResultPicture,
  RetypePicture,
  ReviewPicture,
} from './pictures'
import { useLeaveWithEscape } from './useLeaveWithEscape'
import logo from '@/assets/logo.svg'
import IconShuffle from '~icons/tabler/arrows-shuffle'
import IconBookmark from '~icons/tabler/bookmark'
import IconBrandVscode from '~icons/tabler/brand-vscode'
import IconDownload from '~icons/tabler/download'
import IconHandFinger from '~icons/tabler/hand-finger'
import IconMoon from '~icons/tabler/moon'
import IconMusic from '~icons/tabler/music'
import IconRepeat from '~icons/tabler/repeat'

const READERS = [
  { title: '准备考试的人', description: '四六级、考研、雅思、托福、GRE，词典都在里面。' },
  { title: '每天用英文工作的人', description: '写邮件、写文档，不再打到一半想不起怎么拼。' },
  { title: '写代码的人', description: '变量名、常用 API，越打越顺手。' },
  { title: '上学的孩子', description: '跟着课本练，一册一本，顺便学会打字。' },
]

const MORE_FEATURES = [
  { Icon: IconBookmark, title: '生词本', description: '遇到想记的词，点一下收藏，之后单独练。' },
  { Icon: IconMusic, title: '14 种键盘声', description: '青轴、茶轴、黑轴，挑一个喜欢的。' },
  { Icon: IconRepeat, title: '单词循环', description: '难记的词，一次多打几遍再往下走。' },
  { Icon: IconHandFinger, title: '指法图示', description: '哪根手指按哪个键，照着图就能学。' },
  { Icon: IconShuffle, title: '打乱顺序', description: '不靠前后顺序猜，记得更牢。' },
  { Icon: IconMoon, title: '深色模式', description: '晚上练习，眼睛也舒服。' },
  { Icon: IconDownload, title: '备份和导入', description: '换电脑时，练习记录可以一起带走。' },
  { Icon: IconBrandVscode, title: 'VS Code 插件', description: '写代码的间隙，也能背几个。' },
]

const NUMBERS = [
  { value: '2.4 万', label: 'GitHub Star' },
  { value: '5 万+', label: 'VS Code 插件安装' },
  { value: '160+', label: '贡献者' },
]

/** Each quote is copied from its source. People who are not a publication stay without a name. */
const QUOTES = [
  // https://github.com/RealKai42/qwerty-learner/issues/634
  { text: '我宣布这是我用过的最好的背单词软件', source: 'GitHub 用户' },
  // https://www.v2ex.com/t/752050?p=2
  { text: '特意前来感谢。之前练习打字就想能不能顺便把单词背了。', source: 'V2EX 用户' },
  { text: '用来把背单词和练打字完美结合的一个开源神器', source: 'B 站「开源项目盘点」' },
  { text: '好用有趣的打字记单词的在线网站。', source: '《HelloGitHub》月刊' },
  // https://github.com/RealKai42/qwerty-learner/issues/851
  { text: '这可以说是我用过最好的软件之一', source: 'GitHub 用户' },
  { text: '一个通过单词的打字输入加强记忆的在线工具，可以选择词库。', source: '阮一峰《科技爱好者周刊》' },
  { text: '刚刚试了一下，敲击键盘的音效非常好，感觉很爽', source: 'V2EX 用户' },
  { text: '如果你也是以英语为主要工作语言的非英语母语者，那么 QWERTY Learner 或许正是为你量身打造！', source: '少数派' },
  // https://github.com/RealKai42/qwerty-learner/issues/42
  { text: '打起来有点上瘾是怎么回事？', source: 'GitHub 用户' },
]

const PROMISES = [
  { title: '所有功能免费', description: '没有会员，也没有要付费才能用的词典。' },
  { title: '代码全部公开', description: '160 多位贡献者一起写代码、补词典、改错字。' },
  { title: '记录在你手里', description: '练习记录存在你自己的浏览器里，随时可以导出。' },
]

const QUESTIONS = [
  { question: '需要注册吗？', answer: '不用。打开网页，按任意键就能开始。' },
  { question: '手机上能用吗？', answer: '练习需要键盘，请在电脑上打开。平板接上键盘也可以。手机接上键盘后，把屏幕横过来就能练习。' },
  { question: '打字很慢，能用吗？', answer: '能。没有时间限制，慢慢打对就好。不熟悉键盘，可以打开指法图示。' },
  { question: '换电脑了，记录怎么办？', answer: '在设置里导出数据，到新电脑上导入就行。导入会覆盖新电脑上原有的记录。' },
  { question: '没有我要的词典怎么办？', answer: '可以到 GitHub 上告诉我们，也可以自己贡献一本。' },
  {
    question: '真的免费吗？',
    answer: (
      <>
        是的，所有功能都免费，代码也是开源的。如果它帮到了你，欢迎<SupportLink>支持我们</SupportLink>，一起分担服务器和日常维护。
      </>
    ),
  },
]

const WRAPPER = 'mx-auto max-w-[1080px] px-5 md:px-6'
const DETAIL = 'mt-1 [text-wrap:pretty] text-[15px] leading-relaxed text-gray-600 dark:text-gray-300 md:text-base md:leading-relaxed'

/** What the site is and what it does. Phones land here, and the footer of the practice page links to it. */
export default function AboutPage() {
  useLeaveWithEscape()

  return (
    <div className="w-full select-text overflow-x-clip bg-white text-gray-900 dark:bg-gray-900 dark:text-gray-100">
      <ReviewMetadata />
      <AboutHeader className={WRAPPER} />

      <main>
        <div className={WRAPPER}>
          <section className="pt-9 text-center md:pt-[76px]">
            <h1 className={`text-[min(12vw,50px)] font-bold leading-[1.15] tracking-tight md:text-[52px] lg:text-[64px] ${PHRASES}`}>
              一边打字，一边背单词
            </h1>
            <p
              className={`mb-6 mt-3 text-[17px] text-gray-600 [text-wrap:balance] dark:text-gray-300 md:mb-8 md:mt-[18px] md:text-xl ${PHRASES}`}
            >
              为键盘工作者设计的
              <wbr />
              背单词网站。免费，开源，打开就能用。
            </p>
            <StartPractice />
            <PracticeDemo />
          </section>

          <Awards />

          <section className="pt-[84px] md:pt-[120px]">
            <h2 className={`text-center ${SECTION_TITLE}`}>适合谁用</h2>
            <ul className="mt-7 grid grid-cols-2 gap-x-5 gap-y-6 md:mt-10 md:gap-9 lg:grid-cols-4">
              {READERS.map(({ title, description }) => (
                <li key={title}>
                  <h3 className={SMALL_TITLE}>{title}</h3>
                  <p className={DETAIL}>{description}</p>
                </li>
              ))}
            </ul>
          </section>

          <FeatureGroup title="打一遍，记一遍" description="看着单词，一个字母一个字母地打出来。拼写、发音和意思，一起记住。">
            <FeatureCard isWide title="打错了，就从头再打" description="错一个字母，整个词重来。手指记住的，都是对的拼法。">
              <RetypePicture />
            </FeatureCard>
            <FeatureCard title="一边打，一边听" description="每个词都会读给你听。美音、英音随你选，还可以调快慢。">
              <ListenPicture />
            </FeatureCard>
            <FeatureCard title="藏起单词，再默写一遍" description="只看中文，把单词打出来。真记住了，还是只是眼熟，一试就知道。">
              <DictationPicture />
            </FeatureCard>
          </FeatureGroup>

          <FeatureGroup title="学过的，不让你忘" description="不用自己安排，每天打开，该复习的词已经在等你。">
            <FeatureCard
              isWide
              title="快忘的时候，它又来了"
              description="学过的词隔 1 天、2 天、4 天再出现，越记得牢，隔得越久。每次最多 20 个，几分钟就能复习完。"
            >
              <ReviewPicture />
            </FeatureCard>
            <FeatureCard title="打错的词，自动记下来" description="错了几次，写得清清楚楚。可以单独再练，也可以导出成表格。">
              <MistakesPicture />
            </FeatureCard>
            <FeatureCard title="认识的词，直接跳过" description="点一下对勾标为熟词，所有词典都不再出现，时间留给不会的词。">
              <KnownWordPicture />
            </FeatureCard>
          </FeatureGroup>

          <Dictionaries />

          <FeatureGroup title="每一章，都看得见进步" description="一章 20 个词，几分钟打完，马上知道自己打得怎么样。">
            <FeatureCard title="练完就有结果" description="正确率、用时、速度，还有这一章打错的词。">
              <ResultPicture />
            </FeatureCard>
            <FeatureCard title="每一天的努力，都留着" description="哪天练了多少、速度快了没有、哪个键总按错，都能查到。">
              <HeatmapPicture />
            </FeatureCard>
          </FeatureGroup>

          <section className="pt-[92px] md:pt-[136px]">
            <h2 className={`text-center ${SECTION_TITLE}`}>还有这些，用着更顺手</h2>
            <ul className="mt-8 grid grid-cols-2 gap-x-5 gap-y-7 md:mt-[52px] md:gap-x-9 md:gap-y-11 lg:grid-cols-4">
              {MORE_FEATURES.map(({ Icon, title, description }) => (
                <li key={title}>
                  <Icon className="h-[27px] w-[27px] text-indigo-500 dark:text-indigo-400" aria-hidden />
                  <h3 className={`mt-2 md:mt-3 ${SMALL_TITLE}`}>{title}</h3>
                  <p className={DETAIL}>{description}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className={`mt-[92px] py-[72px] md:mt-[136px] md:py-[104px] ${PANEL_COLOR}`}>
          <div className={WRAPPER}>
            <h2 className={`text-center ${SECTION_TITLE}`}>每月 10 万多人在用</h2>
            <dl className="mb-8 mt-6 flex justify-around text-center md:mb-14 md:mt-9 md:justify-center md:gap-[88px]">
              {NUMBERS.map(({ value, label }) => (
                <div key={label} className="flex flex-col-reverse justify-end">
                  <dt className="text-[13px] text-gray-500 dark:text-gray-400 md:text-base">{label}</dt>
                  <dd className="text-[26px] font-bold leading-tight tracking-tight md:text-[42px]">{value}</dd>
                </div>
              ))}
            </dl>
            <ul className="md:columns-2 md:gap-4 lg:columns-3">
              {QUOTES.map(({ text, source }) => (
                <li
                  key={text}
                  className="mb-3 break-inside-avoid rounded-[14px] border border-gray-200 bg-white px-[22px] py-5 dark:border-gray-700 dark:bg-gray-800 md:mb-4 max-md:[&:nth-child(n+6)]:hidden"
                >
                  <figure>
                    <blockquote className="text-[17px] leading-relaxed">{text}</blockquote>
                    <figcaption className="mt-2 text-sm text-gray-500 dark:text-gray-400">{source}</figcaption>
                  </figure>
                </li>
              ))}
            </ul>
            <p className={`mt-7 text-center text-[15px] text-gray-500 [text-wrap:balance] dark:text-gray-400 md:text-base ${PHRASES}`}>
              V2EX 全站热搜，少数派首页推荐，GitCode G-Star 毕业项目
            </p>
          </div>
        </section>

        <div className={WRAPPER}>
          <section className="pt-[84px] text-center md:pt-32">
            <h2 className={SECTION_TITLE}>免费，开源</h2>
            <p className={LEAD}>
              一个业余时间做起来的
              <wbr />
              开源项目，靠大家一起维护到今天。
            </p>
            <ul className="mt-7 grid gap-3 text-left md:mt-11 md:grid-cols-3 md:gap-5 md:text-center">
              {PROMISES.map(({ title, description }) => (
                <li key={title} className={`rounded-[18px] px-[22px] py-5 md:px-6 md:py-7 ${PANEL_COLOR}`}>
                  <h3 className={SMALL_TITLE}>{title}</h3>
                  <p className={DETAIL}>{description}</p>
                </li>
              ))}
            </ul>
            <p className={`mt-8 text-[15px] text-gray-600 [text-wrap:balance] dark:text-gray-300 md:mt-11 md:text-base ${PHRASES}`}>
              没有广告，也没有会员收入，服务器的费用由开发者自己付。
            </p>
            <SupportButton />
          </section>

          <section className="pt-[84px] md:pt-32">
            <h2 className={`text-center ${SECTION_TITLE}`}>常见问题</h2>
            <dl className="mt-7 grid gap-6 md:mt-12 md:grid-cols-2 md:gap-x-[72px] md:gap-y-9">
              {QUESTIONS.map(({ question, answer }) => (
                <div key={question}>
                  <dt className={SMALL_TITLE}>{question}</dt>
                  <dd className={DETAIL}>{answer}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="pb-[72px] pt-20 text-center md:pb-[110px] md:pt-[120px]">
            <img src={logo} className="mx-auto mb-3.5 w-[76px] md:w-[92px]" alt="" />
            <h2 className="text-[31px] font-bold leading-tight tracking-tight md:text-[44px]">现在就打几个词</h2>
            <p className={`mb-6 ${LEAD}`}>不用注册，不用下载。</p>
            <StartPractice />
          </section>
        </div>
      </main>

      <AboutFooter className={WRAPPER} />
      <SupportDialog />
    </div>
  )
}
