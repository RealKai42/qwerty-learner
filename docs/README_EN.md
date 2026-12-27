<div align="center">
  <img src="../src/assets/logo.svg" width="84" alt="Qwerty Learner Logo" />
  <h1>Qwerty Learner</h1>
  <p>Vocabulary learning and English muscle memory training software designed for keyboard workers</p>
  <p>Free, open-source, no sign-up required — works right in your browser on desktop and mobile</p>
  <p>
    <a href="../README.md">简体中文</a> ·
    <strong>English</strong> ·
    <a href="./README_JP.md">日本語</a>
  </p>
  <p>
    <a href="../LICENSE"><img src="https://img.shields.io/github/license/RealKai42/qwerty-learner" alt="License" /></a>
    <a href="./CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" alt="PRs Welcome" /></a>
    <img src="https://img.shields.io/badge/Powered%20by-React%20%2B%20Vite-blue" alt="Powered by React + Vite" />
    <a href="https://github.com/RealKai42/qwerty-learner/stargazers"><img src="https://img.shields.io/github/stars/RealKai42/qwerty-learner" alt="GitHub Stars" /></a>
    <a href="https://github.com/RealKai42/qwerty-learner/network/members"><img src="https://img.shields.io/github/forks/RealKai42/qwerty-learner" alt="GitHub Forks" /></a>
  </p>
  <p>
    <a href="https://trendshift.io/repositories/3239" target="_blank" rel="noreferrer">
      <img src="https://trendshift.io/api/badge/repositories/3239" alt="RealKai42/qwerty-learner | Trendshift" width="250" height="55" />
    </a>
  </p>
</div>

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./Screenshot-dark.png" />
    <img src="./Screenshot.png" alt="Qwerty Learner Desktop Practice" width="100%" />
  </picture>
</div>

## 📸 Online Access

- **Primary Site**: <https://qwerty.kaiyi.cool/> (responsive for desktop and mobile)
- **GitHub Pages**: <https://realkai42.github.io/qwerty-learner/>
- **VS Code Extension**: [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=Kaiyi.qwerty-learner) · [GitHub](https://github.com/RealKai42/qwerty-learner-vscode) (50,000+ installs — practice anytime inside your editor)
- **Mirror Repositories**: [GitCode](https://gitcode.com/RealKai42/qwerty-learner/overview) · [Gitee](https://gitee.com/KaiyiWing/qwerty-learner)

## ✨ Design Philosophy

Qwerty Learner is built for non-native English speakers who work or study on a keyboard every day. Years of typing in a native language build strong [muscle memory](https://en.wikipedia.org/wiki/Muscle_memory), while English typing often lags behind and causes hesitation mid-word.

By combining **vocabulary memorization** with **typing muscle memory training**, Qwerty Learner lets you reinforce spelling, pronunciation, and finger placement simultaneously. To prevent reinforcing incorrect muscle memory, a typo resets the current word by default (configurable in Settings).

Today, it connects **words → sentences → full articles** with spaced-repetition reviews, serving exam learners, everyday English professionals, computer-based test takers, and software developers alike.

## 🛠 Key Features

### Word Practice & Memory Loop

- **Pronunciation, IPA & Examples**: US/UK and multi-language audio with adjustable playback speed; over 90% of English entries and core Japanese dictionaries include bilingual example sentences, parts of speech, and on-demand collocations & memory tips.
- **Flexible Dictation Modes**: Choose from hiding all letters, hiding vowels, hiding consonants, or random hiding; optionally practice only missed words at the end of a chapter.
- **Daily Spaced Repetition**: Automatically schedules words due for review at expanding intervals (1, 2, 4, 7+ days) so you retain what you type.
- **Error Book, Word Book & Known Words**: Track mistakes (with Excel export and direct re-practice), bookmark personal study words, mark already-known words to skip across all dictionaries, and keep independent progress per dictionary.

### 600+ Built-in Dictionaries & Custom Import

Browse dictionaries organized on purpose-based shelves with smart search and sequential textbook progression — or import your own word list locally by pasting text or dragging in `.xlsx`, `.xls`, `.csv`, `.tsv`, `.txt`, or `.md` files.

| Category                 | Coverage (600+ Dictionaries, 640,000+ Entries)                                                                                                     |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **K-12 Textbooks**       | Major Chinese primary, middle, and high school textbook editions (new & classic), Zhongkao / Gaokao core vocabularies                              |
| **College & Grad Exams** | CET-4 / CET-6, Kaoyan, TEM-4 / TEM-8, PETS, college English textbook series                                                                        |
| **International Exams**  | IELTS, TOEFL, GRE, GMAT, SAT / ACT, PTE, KET / PET / FCE, CEFR C1/C2, BEC / TOEIC, Duolingo                                                        |
| **Everyday & Domain**    | High-frequency word lists (COCA, Oxford 3000/5000, NGSL), New Concept English, RAZ / EF leveled readers, word roots, medical / aviation / IT terms |
| **Coding & APIs**        | Developer vocabulary, Linux commands, OI / XCPC, JavaScript, Python, Java, Rust, C#, Go, SQL APIs & keywords, AI vocabulary                        |
| **Other Languages**      | Japanese (Kana, JLPT N1–N5, Hepburn & Kunrei romaji), German, Kazakh ([Hapin](https://ha-pin.js.org)), Indonesian                                  |

<div align="center">
  <img src="./gallery.png" alt="Qwerty Learner Dictionary Gallery" width="100%" />
</div>

### Sentences & Full Articles

- **Sentence Practice**: Draws example sentences from your active dictionary in 10-sentence sets across three stages — copy, cloze (fill-in-the-blank), and next-day recall from translation — with whole-sentence or word-by-word speech.
- **Article Practice**: Includes **300+ curated public-domain and open-licensed articles** (fables, classic excerpts, speeches, poetry, technical guides, and more) with search, smart recommendations based on words you have practiced, and a **paste-your-own-article** editor.

<div align="center">
  <img src="./articles.png" alt="Qwerty Learner Article Practice" width="100%" />
</div>

### Analytics & Sharing

Visualize every practiced word by retention stage, review sentence and article totals, track consistency on a daily heatmap, inspect speed trends and error-prone keys/fingers, generate clean share cards for chapters and statistics, and revisit your year in review around New Year.

<div align="center">
  <img src="./analysis.png" alt="Qwerty Learner Statistics" width="100%" />
</div>

### Mobile Experience, Local Backup & Polish

- **Full Mobile Version**: Built-in touch-friendly practice keyboard for words, sentences, and articles on phones (and external-keyboard support on tablets).
- **Local-First & Safe Backups**: Zero accounts — all records stay in your browser's IndexedDB. Connect a local folder for **automatic backups** (recoverable even if browser storage is cleared), and merge or undo backups across devices.
- **Customization**: English & Chinese UI, Dark Mode, 14 mechanical keyboard sound profiles, word loop, shuffle, standard finger-position guide, custom hotkeys, and adjustable font sizes.

<div align="center">
  <img src="./mobile.png" alt="Qwerty Learner Mobile Showcase" width="100%" />
</div>

## 🏆 Honors

- #1 Most-Starred Open-Source Typing Practice Project on GitHub (24,000+ Stars)
- #1 on GitHub Global Trending
- Gitee Most Valuable Open-Source Project ([GVP](https://gitee.com/gvp))
- Gitee Featured Project
- GitCode Open-Source Star Program Graduate ([G-Star](https://gitcode.com/g-star))
- V2EX Daily Trending
- [Featured on sspai](https://sspai.com/post/67535)
- Featured in Ruan Yifeng's _Technology Enthusiast Weekly_
- Featured in _HelloGitHub_ Monthly
- 50,000+ VS Code Marketplace Installs

## 🚀 Running & Deploying

### Deploy with Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FRealKai42%2Fqwerty-learner)

Set `Output Directory` to `build` under `Vercel Build & Development Settings`, then click **Deploy**.

### Docker

```sh
git clone https://github.com/RealKai42/qwerty-learner.git
cd qwerty-learner
docker compose up -d
```

Open `http://localhost:8990/` (Nginx listens on port `5173` inside the container; customize the port mapping in [docker-compose.yaml](../docker-compose.yaml)).

### Local Development

Built with React 18, TypeScript, Vite, and Tailwind CSS. Requires **Node.js 20+**, **Git**, and **Yarn**.

```sh
git clone https://github.com/RealKai42/qwerty-learner.git
cd qwerty-learner
yarn install
yarn dev
```

Visit `http://localhost:5173/`.

Useful checks and test commands:

```sh
yarn check:dicts   # Validate dictionaries, shelves, articles, and examples
yarn type-check    # TypeScript type checking
yarn lint:src      # ESLint check
yarn test:unit     # Run unit tests
yarn build         # Build for production (outputs to build/)
```

<details>
<summary>One-click environment check & install scripts (Windows / macOS)</summary>

- Environment check: [scripts/pre-check.ps1](../scripts/pre-check.ps1) (Windows) / [scripts/pre-check.sh](../scripts/pre-check.sh) (macOS)
- Install & start: [scripts/install.ps1](../scripts/install.ps1) (Windows 10 1709+ with `winget`) / [scripts/install.sh](../scripts/install.sh) (macOS with `homebrew`)

</details>

## 🤝 Contributing

Contributions of all kinds are welcome:

- **Code**: Read the [Contribution Guidelines](./CONTRIBUTING.md), pick up a `Help Wanted` issue, or open a Draft PR to discuss your ideas.
- **Dictionaries**: See the [Dictionary Contribution Guide](./toBuildDict.md) and run `yarn check:dicts` before submitting.
- **Articles & Examples**: See [docs/articles.md](./articles.md) and [examples/README.md](../examples/README.md).

## ☕️ Support Us

Qwerty Learner has been free, open-source, membership-free, and ad-free since January 2021. It is maintained in spare time, with server and domain costs covered out of pocket.

If Qwerty Learner has helped you, consider supporting ongoing server and maintenance costs via the [Support Page](https://qwerty.kaiyi.cool/about?support) or the QR codes below (all features remain 100% free either way).

<div align="center">
  <table>
    <tr>
      <td align="center">
        <img src="../src/assets/weChat.jpg" width="180" alt="WeChat Pay" /><br />
        <sub>WeChat Pay</sub>
      </td>
      <td align="center">
        <img src="../src/assets/alipay.jpg" width="180" alt="Alipay" /><br />
        <sub>Alipay</sub>
      </td>
    </tr>
  </table>
</div>

## 👨‍💻 Contributors

<a href="https://github.com/RealKai42/qwerty-learner/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=RealKai42/qwerty-learner" alt="Contributors" />
</a>

## 🎁 Acknowledgements & Data Licenses

### Inspiration

- **[Keybr](https://www.keybr.com/)**: Renowned for its adaptive pseudo-English typing algorithm and analytics. It sparked the core idea behind Qwerty Learner: bringing that training rhythm to real vocabulary memorization for non-native speakers.
- **[Typing Academy](https://www.typing.academy)**: Its clean interface and real-time speed/accuracy presentation strongly influenced our early UI design.
- **[react-code-game](https://github.com/webzhd/react-code-game)**: Inspired adding programming API dictionaries to practice coding terms alongside typing.

### Data Sources & Content Licenses

- **Example Sentences**: Attributed sentences come from [Tatoeba](https://tatoeba.org) contributors under [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/); the rest are AI-generated. Full provenance and edits are listed in [examples/README.md](../examples/README.md).
- **CEFR C1 & C2 Dictionaries**: Word lists are adapted from Octanove Learning Inc.'s [Octanove Vocabulary Profile C1/C2 1.0](https://github.com/openlanguageprofiles/olp-en-cefrj) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) (some entries removed, minor spelling edits, definitions and phonetics supplied separately) and are provided under the same license.
- **Article Library**: Contains public-domain works and open-licensed texts (MIT / CC BY / CC0). See [docs/articles.md](./articles.md) and [public/article-licenses.txt](../public/article-licenses.txt) for sources, licenses, and modifications.
- **Dictionary, Audio & Sound Assets**: Initial word lists from [kajweb/dict](https://github.com/kajweb/dict), JS API data inspired by [react-code-game](https://github.com/webzhd/react-code-game), pronunciation audio via [Youdao Dictionary](https://www.youdao.com/), mechanical keyboard sounds from [kbsim](https://github.com/tplai/kbsim), and Kazakh input powered by [Hapin](https://ha-pin.js.org).

### Open-Source Ecosystem & People

Thanks to [React](https://github.com/facebook/react), [Vite](https://github.com/vitejs/vite) (as well as [Create React App](https://github.com/facebook/create-react-app) where the project started), and [Tailwind CSS](https://tailwindcss.com/).

Special thanks to [libregd](https://github.com/libregd) for icon design, [Yunqian](https://github.com/sorrycc) and [Da Sheng](https://github.com/shengxinjing) for early encouragement, and [Pear Mini](https://github.com/pearmini) ([Gossip](https://github.com/gossip-ink/gossip)), [AZ](https://github.com/sailist) ([ASRFrame](https://github.com/sailist/ASRFrame)), and [Luyu Cheng](https://github.com/chengluyu) for invaluable early discussions and technical guidance.

## 🌟 Stargazers over time

[![Stargazers over time](https://starchart.cc/RealKai42/qwerty-learner.svg)](https://starchart.cc/RealKai42/qwerty-learner)

## 📄 License

Licensed under the [GNU General Public License v3.0](../LICENSE).
