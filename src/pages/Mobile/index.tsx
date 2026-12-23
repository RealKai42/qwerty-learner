import OpenOnComputer from './OpenOnComputer'
import ReviewMetadata from './ReviewMetadata'
import logo from '@/assets/logo.svg'
import dictationImg from '@/assets/mobile/dictation.webp'
import galleryImg from '@/assets/mobile/gallery.webp'
import practiceImg from '@/assets/mobile/practice.webp'
import resultImg from '@/assets/mobile/result.webp'
import { CopyLinkButton } from '@/components/CopyLink'
import { OUTLINE_BUTTON } from '@/components/ui/styles'
import { useIsTouchDevice } from '@/hooks/useNeedsKeyboard'
import type { ReactNode } from 'react'
import IconBolt from '~icons/tabler/bolt'
import IconBrandGithub from '~icons/tabler/brand-github'
import IconBrandVscode from '~icons/tabler/brand-vscode'
import IconChartBar from '~icons/tabler/chart-bar'
import IconCircleCheck from '~icons/tabler/circle-check'
import IconDevices from '~icons/tabler/devices'
import IconVolume from '~icons/tabler/volume'
import IconWriting from '~icons/tabler/writing'

const HOME_URL = 'https://qwerty.kaiyi.cool/'

const TAGS = ['英语单词记忆训练', '国际音标发音练习', 'CET 四六级词库', '程序员专用词汇', '免费在线学习', '完全开源']

const SCREENSHOTS = [
  { title: '边打字边背单词', img: practiceImg, alt: 'Qwerty Learner 英语打字练习软件主界面 - 在线英语单词记忆训练' },
  { title: '默写巩固', img: dictationImg, alt: 'Qwerty Learner 默写模式 - 隐藏单词后凭记忆输入' },
  { title: '每章都有成绩', img: resultImg, alt: 'Qwerty Learner 章节结算 - 正确率、用时、WPM 和打错的单词' },
  { title: '丰富的词库', img: galleryImg, alt: 'Qwerty Learner 免费英语学习软件词库 - CET 四六级、考研、雅思托福、程序员英语' },
]

const FEATURES = [
  {
    Icon: IconVolume,
    title: '音标显示与发音功能',
    description: '方便用户在记忆单词时，同时记忆读音与音标。支持标准美式发音，帮助用户建立正确的语音记忆，提高听力和口语能力。',
  },
  {
    Icon: IconWriting,
    title: '默写模式',
    description: '在用户完成一个章节的练习后，可以选择默写本章，方便用户巩固本章学习的单词。通过默写练习强化记忆效果。',
  },
  {
    Icon: IconChartBar,
    title: '精准数据统计',
    description: '量化用户输入的速度和输入的正确率，让用户有感知的了解自己技能的提升。支持 WPM 统计、准确率分析和进度跟踪。',
  },
  {
    Icon: IconBolt,
    title: '英语肌肉记忆训练',
    description: '专为键盘工作者设计，将英语单词记忆与键盘输入的肌肉记忆锻炼相结合，在背诵单词的同时巩固打字技能。',
  },
  {
    Icon: IconCircleCheck,
    title: '错误纠正',
    description: '为了避免造成错误的肌肉记忆，如果用户单词输入错误则需要重新输入单词，确保用户维持正确的肌肉记忆和拼写习惯。',
  },
  {
    Icon: IconDevices,
    title: '网页版和 VSCode 插件',
    description: '支持网页版和 VSCode 插件版本，还提供了便捷的快速部署方案，满足不同用户的使用需求。',
  },
]

const DICTIONARIES = [
  {
    title: '考试必备词库',
    items: [
      'CET-4 大学英语四级',
      'CET-6 大学英语六级',
      'TOEFL 托福考试词汇',
      'IELTS 雅思考试词汇',
      'GRE 研究生入学考试',
      'GMAT 商学院入学考试',
      'SAT 学术能力评估测试',
    ],
  },
  {
    title: '学术专业词库',
    items: ['考研英语核心词汇', '专业四级英语 TEM-4', '专业八级英语 TEM-8', '高考英语必备词汇', '中考英语重点词汇', '人教版英语 3-9 年级'],
  },
  {
    title: '商务与多语言',
    items: ['商务英语核心词汇', 'BEC 商务英语考试', '王陆雅思王听力语料库', '日语常见词 N1-N5', '哈萨克语基础3000词'],
  },
]

const CODER_DICTIONARIES = [
  { title: '编程技术词汇', description: '算法与数据结构、软件架构与设计模式、项目管理与协作工具、云计算与 DevOps 术语' },
  { title: 'JavaScript API', description: 'Array、Object、Promise 等核心 API' },
  { title: 'Node.js API', description: 'fs、http 等服务端 API' },
  { title: 'Java API', description: 'Collection、Stream 等企业级 API' },
  { title: 'Linux 命令', description: '常用命令行指令和系统管理' },
]

const HONORS = [
  { title: 'GitHub 全球趋势榜第一名', description: '获得全球开发者最高关注和认可' },
  { title: 'Gitee 最有价值开源项目 (GVP)', description: '国内顶级开源项目认证' },
  { title: 'GitCode G-Star 计划毕业项目', description: '开源摘星计划优秀项目' },
  { title: 'V2EX 全站热搜项目', description: '技术社区高度关注和讨论' },
  { title: '少数派首页推荐', description: '优质应用推荐平台认可' },
  { title: 'Gitee 全站推荐项目', description: '国内领先代码托管平台推荐' },
]

const NUMBERS = [
  { value: '20000+', label: 'GitHub Stars' },
  { value: '100000+', label: '月活跃用户' },
  { value: '100+', label: '社区贡献者' },
]

const CARD = 'rounded-xl border border-gray-200 dark:border-gray-700'
const CARD_TITLE = 'font-semibold text-gray-900 dark:text-gray-100'
const CARD_TEXT = 'text-sm leading-relaxed text-gray-600 dark:text-gray-300'

function Accent({ children }: { children: ReactNode }) {
  return <span className="text-indigo-500 dark:text-indigo-400">{children}</span>
}

type SectionProps = { title: ReactNode; description?: string; schema: string; children: ReactNode }

function Section({ title, description, schema, children }: SectionProps) {
  return (
    <section className="px-5 pt-16" itemScope itemType={`https://schema.org/${schema}`}>
      <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">{title}</h2>
      {description && <p className="mt-2 leading-relaxed text-gray-600 dark:text-gray-300">{description}</p>}
      {children}
    </section>
  )
}

/** The introduction for phones, where practice is not available yet. */
export default function MobilePage() {
  const isTouchDevice = useIsTouchDevice()

  return (
    <div className="w-full bg-white dark:bg-gray-900">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-2.5 border-b border-gray-100 bg-white/80 px-5 backdrop-blur-xl dark:border-gray-800 dark:bg-gray-900/80">
        <img src={logo} className="h-7 w-7" alt="Qwerty Learner Logo" />
        <span className="font-semibold text-gray-900 dark:text-gray-100">Qwerty Learner</span>
        {isTouchDevice && (
          <div className="ml-auto">
            <CopyLinkButton compact />
          </div>
        )}
      </header>

      <main>
        <section className="px-5 pt-10" itemScope itemType="https://schema.org/SoftwareApplication">
          <h1
            className="text-center text-[min(2.25rem,9vw)] font-bold leading-tight tracking-tight text-gray-900 dark:text-gray-100"
            itemProp="name"
          >
            为<Accent>键盘工作者</Accent>
            <br />
            设计的<Accent>英语学习软件</Accent>
          </h1>
          <p className="mt-4 text-center text-gray-600 [text-wrap:balance] dark:text-gray-300" itemProp="description">
            结合打字练习与单词记忆，让英语学习变得高效而有趣
          </p>
          <div className="mt-8">
            <OpenOnComputer />
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {TAGS.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-gray-100 px-2.5 py-1 text-sm text-gray-700 dark:bg-gray-800 dark:text-gray-200"
                itemProp="featureList"
              >
                {tag}
              </span>
            ))}
          </div>
        </section>

        {/* The next picture shows at the edge, which says that the row scrolls. */}
        <ul
          tabIndex={0}
          aria-label="界面截图"
          className="mt-12 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {SCREENSHOTS.map(({ title, img, alt }) => (
            <li key={title} className="w-[86%] shrink-0 snap-start">
              <img src={img} alt={alt} width={960} height={720} className={`h-auto w-full ${CARD}`} />
              <p className="mt-2.5 text-center text-sm text-gray-600 dark:text-gray-300">{title}</p>
            </li>
          ))}
        </ul>

        <Section
          schema="Product"
          title={
            <>
              核心功能，<Accent>专业设计</Accent>
            </>
          }
          description="适合程序员、学生、上班族等所有键盘工作者快速提升英语打字速度和英语单词记忆能力"
        >
          <meta itemProp="name" content="Qwerty Learner" />
          <meta itemProp="description" content="为键盘工作者设计的英语学习软件，结合打字练习与单词记忆" />
          <meta itemProp="brand" content="Qwerty Learner" />
          <div itemProp="offers" itemScope itemType="https://schema.org/Offer">
            <meta itemProp="price" content="0" />
            <meta itemProp="priceCurrency" content="USD" />
            <meta itemProp="availability" content="https://schema.org/InStock" />
            <meta itemProp="url" content={HOME_URL} />
          </div>
          <ReviewMetadata />
          <ul className="mt-8 flex flex-col gap-7">
            {FEATURES.map(({ Icon, title, description }) => (
              <li key={title} className="flex gap-4">
                <Icon className="mt-0.5 h-6 w-6 shrink-0 text-indigo-500 dark:text-indigo-400" aria-hidden />
                <div>
                  <h3 className={CARD_TITLE}>{title}</h3>
                  <p className={`mt-1 ${CARD_TEXT}`}>{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section
          schema="EducationalOrganization"
          title={
            <>
              丰富词库，<Accent>应有尽有</Accent>
            </>
          }
          description="涵盖 CET-4/6 四六级英语考试、雅思托福 GRE 考研英语、商务英语 BEC 考试以及专为程序员定制的 JavaScript/Java/Python 技术词库"
        >
          <div className="mt-8 flex flex-col gap-4">
            {DICTIONARIES.map(({ title, items }) => (
              <div key={title} className={`${CARD} p-5`}>
                <h3 className={CARD_TITLE}>{title}</h3>
                <ul className={`mt-3 flex flex-col gap-1.5 ${CARD_TEXT}`}>
                  {items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className={`mt-6 ${CARD_TEXT}`}>
            词库由活跃的开源社区持续贡献和维护，如果您需要特定的词库，欢迎在{' '}
            <a
              href="https://github.com/RealKai42/qwerty-learner/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-600 underline underline-offset-4 dark:text-indigo-300"
            >
              GitHub 提出 Issue
            </a>
          </p>
        </Section>

        <Section
          schema="SoftwareSourceCode"
          title={
            <>
              专为<Accent>程序员</Accent>量身定制
            </>
          }
          description="内置程序员工作常用技术英语单词词库，同时支持多种编程语言 API 练习，帮助程序员提升阅读文档的能力，快速熟悉常用编程接口"
        >
          <dl className={`mt-8 divide-y divide-gray-200 dark:divide-gray-700 ${CARD}`}>
            {CODER_DICTIONARIES.map(({ title, description }) => (
              <div key={title} className="px-5 py-4">
                <dt className={CARD_TITLE}>{title}</dt>
                <dd className={`mt-1 ${CARD_TEXT}`}>{description}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section
          schema="Organization"
          title={
            <>
              备受<Accent>认可</Accent>的优质项目
            </>
          }
        >
          <ul className={`mt-8 divide-y divide-gray-200 dark:divide-gray-700 ${CARD}`}>
            {HONORS.map(({ title, description }) => (
              <li key={title} className="px-5 py-4">
                <h3 className={CARD_TITLE}>{title}</h3>
                <p className={`mt-1 ${CARD_TEXT}`}>{description}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-8 grid grid-cols-3 gap-2 text-center">
            {NUMBERS.map(({ value, label }) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="mt-1 text-xs text-gray-600 dark:text-gray-300">{label}</dt>
                <dd className="text-xl font-bold text-indigo-600 dark:text-indigo-400">{value}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <section className="px-5 pb-16 pt-16 text-center">
          <h2 className="mb-6 text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
            让每一次打字<Accent>都成为进步</Accent>
          </h2>
          <OpenOnComputer />
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a
              href="https://marketplace.visualstudio.com/items?itemName=Kaiyi.qwerty-learner"
              target="_blank"
              rel="noopener noreferrer"
              className={`gap-2 ${OUTLINE_BUTTON} !h-11`}
            >
              <IconBrandVscode className="h-5 w-5" aria-hidden />
              VSCode 插件
            </a>
            <a
              href="https://github.com/RealKai42/qwerty-learner"
              target="_blank"
              rel="noopener noreferrer"
              className={`gap-2 ${OUTLINE_BUTTON} !h-11`}
            >
              <IconBrandGithub className="h-5 w-5" aria-hidden />
              GitHub
            </a>
          </div>
        </section>
      </main>
    </div>
  )
}
