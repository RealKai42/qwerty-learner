import DictionaryDial from './DictionaryDial'
import type { SwitchSound } from './KeySwitch'
import KeySwitch from './KeySwitch'
import OpenOnComputer from './OpenOnComputer'
import ReviewMetadata from './ReviewMetadata'
import SiteHeader from './SiteHeader'
import TryKeyboard from './TryKeyboard'
import styles from './mobile.module.css'
import practiceDark from '@/assets/mobile/practice-dark.webp'
import practiceLight from '@/assets/mobile/practice-light.webp'
import resultDark from '@/assets/mobile/result-dark.webp'
import resultLight from '@/assets/mobile/result-light.webp'
import { useRef, useState } from 'react'

const HOME_URL = 'https://qwerty.kaiyi.cool/'
const REPOSITORY_URL = 'https://github.com/RealKai42/qwerty-learner'
const VSCODE_URL = 'https://marketplace.visualstudio.com/items?itemName=Kaiyi.qwerty-learner'

const SWITCH_SOUNDS: SwitchSound[] = [
  { name: '青轴', detail: 'Cherry MX Blue', filename: 'Cherry MX Blues.mp3', color: '#2f7fd6' },
  { name: '茶轴', detail: 'Cherry MX Brown', filename: 'Cherry MX Browns.mp3', color: '#8a5a3c' },
  { name: '红轴', detail: 'Gateron Red Ink', filename: 'Gateron Red Inks.mp3', color: '#d23b3b' },
  { name: '奶油轴', detail: 'NovelKeys Cream', filename: 'NovelKeys Creams.mp3', color: '#eadfc4' },
  { name: '静电容', detail: 'Topre', filename: 'Topre.mp3', color: '#8f8aa3' },
]

const SCREENSHOTS = [
  {
    light: practiceLight,
    dark: practiceDark,
    title: 'Qwerty Learner 在电脑上的练习页面',
    detail: '有音标，有发音，速度和正确率一直在眼前。',
  },
  {
    light: resultLight,
    dark: resultDark,
    title: 'Qwerty Learner 练完一章后的成绩',
    detail: '每章都有成绩，错词自动进错题本。',
  },
]

const PRESS = [
  {
    name: '小众软件',
    date: '2024-01-01',
    quote: '目的不纯的在线打字练习工具',
    url: 'https://www.appinn.com/qwerty-learner/',
  },
  { name: '免費資源網', date: '2024-02-05', quote: '兼具易用性和便利性，值得推薦', url: 'https://free.com.tw/qwerty-learner/' },
  { name: '就是教不落', date: '2024-01-18', quote: '相當的實用而且方便', url: 'https://steachs.com/archives/64817' },
  {
    name: '少数派 Matrix 首页推荐文章',
    date: '2021-07-02',
    quote: '除了 TypingClub，还有这几款打字网站值得推荐',
    url: 'https://sspai.com/post/67535',
  },
]

const COMMENTS = [
  { quote: '打起来有点上瘾是怎么回事？', source: 'GitHub，2021 年', url: `${REPOSITORY_URL}/issues/42` },
  { quote: '有点像小时候练打汉字的软件，很不错', source: 'V2EX，2021 年', url: 'https://www.v2ex.com/t/752050' },
  { quote: '非常惊人的背诵和肌肉记忆效率', source: 'GitHub，2023 年', url: `${REPOSITORY_URL}/issues/42` },
]

const NUMBERS = [
  { value: '10 万+', label: '月活跃用户' },
  { value: '2.4 万', label: 'GitHub Star' },
  { value: '5 万', label: 'VS Code 插件安装' },
  { value: '160+', label: '贡献者' },
]

const HONORS = ['GitHub 全球趋势榜上榜', 'Gitee 最有价值开源项目（GVP）', 'GitCode G-Star 计划毕业项目', 'V2EX 全站热搜']

function ExternalLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  )
}

/** The introduction for phones, where practice is not available yet. */
export default function MobilePage() {
  const mainButton = useRef<HTMLDivElement>(null)
  const [sound, setSound] = useState(SWITCH_SOUNDS[1].filename)

  return (
    <div className={styles.page} itemScope itemType="https://schema.org/SoftwareApplication">
      <meta itemProp="name" content="Qwerty Learner" />
      <meta itemProp="applicationCategory" content="EducationalApplication" />
      <meta itemProp="operatingSystem" content="Web" />
      <div itemProp="offers" itemScope itemType="https://schema.org/Offer">
        <meta itemProp="price" content="0" />
        <meta itemProp="priceCurrency" content="CNY" />
        <meta itemProp="url" content={HOME_URL} />
      </div>
      <ReviewMetadata />

      <SiteHeader mainButton={mainButton} />

      <main>
        <div className={styles.hero}>
          <h1>
            把单词，
            <br />
            打进手指里
          </h1>
          <p className={styles.lead} itemProp="description">
            一边练打字，一边背单词。
            <br />
            电脑浏览器打开就能用，免费、开源。
          </p>
          <TryKeyboard sound={sound} />
          <div ref={mainButton}>
            <OpenOnComputer />
          </div>
        </div>

        <section className={styles.sound}>
          <h2>每一下，都有回响</h2>
          <p className={styles.lead}>内置 14 种键盘音。挑一个轴，按一下。</p>
          <KeySwitch sounds={SWITCH_SOUNDS} selected={sound} onSelect={setSound} />
        </section>

        <section className={styles.section}>
          <h2>手指只记对的拼法</h2>
          <dl className={styles.rules}>
            <div>
              <dt>打错，重来</dt>
              <dd>打错一个字母，整个词从头打。错的手感留不下来。</dd>
              <dd className={styles.strip} aria-hidden>
                <i>mus</i>
                <b>k</b>
                <s>le</s>
              </dd>
            </div>
            <div>
              <dt>藏起来，再打一遍</dt>
              <dd>练完一章可以默写：只看释义，凭记忆把词打出来。</dd>
              <dd className={styles.strip} aria-hidden>
                <i>mem</i>
                <s>_ _ _</s>
              </dd>
            </div>
          </dl>
        </section>

        <section className={styles.desktop}>
          <h2>在电脑上，是这样</h2>
          <p className={styles.lead}>不用注册。打开网页，按任意键就开始。</p>
          {SCREENSHOTS.map(({ light, dark, title, detail }) => (
            <figure key={title}>
              <img src={light} className={styles.onlyLight} width={1200} height={800} loading="lazy" alt={title} />
              <img src={dark} className={styles.onlyDark} width={1200} height={800} loading="lazy" alt={title} />
              <figcaption>{detail}</figcaption>
            </figure>
          ))}
        </section>

        <section className={styles.section}>
          <h2>390 多本词典</h2>
          <p className={styles.lead}>从小学课本到 GRE，还有日语、德语和编程 API。左右拨一拨。</p>
          <DictionaryDial />
        </section>

        <section className={styles.section}>
          <h2>别人怎么说</h2>
          <p className={styles.lead}>4.8 分，来自 2,156 个评分。</p>
          <figure className={styles.quote}>
            <blockquote cite="https://www.kocpc.com.tw/archives/666319">
              極簡的介面與流暢的打字體驗，把枯燥的背單字過程變得像是在玩打字機遊戲。
            </blockquote>
            <figcaption>
              <ExternalLink href="https://www.kocpc.com.tw/archives/666319">電腦王阿達，2026-08-24</ExternalLink>
            </figcaption>
          </figure>
          <ul className={styles.press}>
            {PRESS.map(({ name, date, quote, url }) => (
              <li key={name}>
                <ExternalLink href={url}>
                  <span>{quote}</span>
                  <small>
                    {name}，{date}
                  </small>
                </ExternalLink>
              </li>
            ))}
          </ul>
          <ul className={styles.comments}>
            {COMMENTS.map(({ quote, source, url }) => (
              <li key={quote}>
                <ExternalLink href={url}>
                  <span>“{quote}”</span>
                  <small>{source}</small>
                </ExternalLink>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.section}>
          <h2>从 2021 年开源到现在</h2>
          <dl className={styles.numbers}>
            {NUMBERS.map(({ value, label }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <ul className={styles.honors}>
            {HONORS.map((honor) => (
              <li key={honor}>{honor}</li>
            ))}
          </ul>
        </section>

        <section className={styles.start}>
          <h2>到电脑上，用十根手指</h2>
          <ol>
            <li>复制链接</li>
            <li>发给自己，比如微信的文件传输助手</li>
            <li>在电脑上点开，按任意键开始</li>
          </ol>
          <OpenOnComputer />
          <nav className={styles.links}>
            <ExternalLink href={VSCODE_URL}>VS Code 插件</ExternalLink>
            <ExternalLink href={REPOSITORY_URL}>GitHub</ExternalLink>
          </nav>
          <ExternalLink href="https://beian.miit.gov.cn/" className={styles.record}>
            鲁ICP备2022030649号
          </ExternalLink>
        </section>
      </main>
    </div>
  )
}
