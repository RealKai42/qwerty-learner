<div align="center">
  <img src="../src/assets/logo.svg" width="84" alt="Qwerty Learner Logo" />
</div>

<h1 align="center">
  Qwerty Learner
</h1>

<p align="center">
  <a href="../README.md">简体中文</a> ·
  <strong>English</strong> ·
  <a href="./README_JP.md">日本語</a>
</p>

<p align="center">
  Words learning and English muscle memory training software designed for keyboard workers
</p>

<p align="center">
  Also for Japanese, Korean, German, French and five more languages
</p>

<p align="center">
  Free, open-source, no sign-up required — works right in your browser on desktop and mobile
</p>

<p align="center">
  <a href="../LICENSE"><img src="https://img.shields.io/github/license/RealKai42/qwerty-learner" alt="License" /></a>
  <a href="./CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" alt="PRs Welcome" /></a>
  <img src="https://img.shields.io/badge/Powered%20by-React%20%2B%20Vite-blue" alt="Powered by React + Vite" />
  <a href="https://github.com/RealKai42/qwerty-learner/stargazers"><img src="https://img.shields.io/github/stars/RealKai42/qwerty-learner" alt="GitHub Stars" /></a>
  <a href="https://github.com/RealKai42/qwerty-learner/network/members"><img src="https://img.shields.io/github/forks/RealKai42/qwerty-learner" alt="GitHub Forks" /></a>
</p>

<div align="center">
  <a href="https://trendshift.io/repositories/3239" target="_blank" rel="noreferrer">
    <img src="https://trendshift.io/api/badge/repositories/3239" alt="RealKai42/qwerty-learner | Trendshift" width="250" height="55" />
  </a>
</div>

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./Screenshot-dark.png" />
    <img src="./Screenshot.png" alt="Qwerty Learner Desktop Practice" width="100%" />
  </picture>
</div>

## 📸 Online Access

We have deployed Qwerty Learner across multiple platforms so you can start practicing right away:

- **Primary Site**: <https://qwerty.kaiyi.cool/> (responsive for desktop and mobile)
- **GitHub Pages**: <https://realkai42.github.io/qwerty-learner/>
- **Mirror Repositories**: [GitCode](https://gitcode.com/RealKai42/qwerty-learner/overview) · [Gitee](https://gitee.com/KaiyiWing/qwerty-learner)

Qwerty Learner also has a Visual Studio Code extension (50,000+ installs). With a single click you can practice anytime inside your editor:

- **Plugin**: [VSCode Plugin Market](https://marketplace.visualstudio.com/items?itemName=Kaiyi.qwerty-learner)
- **Project**: [GitHub](https://github.com/RealKai42/qwerty-learner-vscode)

## ✨ Design Goals

Qwerty Learner is designed for people who type English in their daily work and English is not their mother tongue. It is common for them to type faster in their native language than in English. This is mainly because they have built strong [muscle memory][mm] through years of typing in their native language, while their muscle memory for English words and phrases is relatively weak — causing them to "forget how to spell" mid-typing.

In order to consolidate English skills, you have to keep memorizing words. Qwerty Learner combines vocabulary memorization with typing practice, so you can consolidate muscle memory while reciting words.

To avoid forming incorrect muscle memory, the software requires re-entering the entire word on a typo by default (which can also be adjusted in Settings).

Qwerty Learner is very useful for people preparing for computer-based English tests such as TOEFL, IELTS, and GRE. Besides words, you can now practice sentences and articles, and the words you have typed come back for review on their own.

**For Coders**:

Qwerty Learner is also helpful for developers. It has built-in dictionaries of words and phrases common in code and documentation to improve typing speed, as well as built-in API dictionaries across multiple programming languages to help developers quickly familiarize themselves with common APIs.

<div align="center">
  <img src="./coder.png" alt="For Coder API Practice" width="100%" />
</div>

[mm]: https://en.wikipedia.org/wiki/Muscle_memory

## 🛠 Features

Pick a dictionary and type through its chapters. After a chapter, you can type a short text that uses its words, and the words you have typed come back for review when it is time. Everything else is optional.

### Type Words

**IPA, pronunciation and examples**: While typing, Qwerty Learner shows the [IPA][ipa] of the current word and reads it aloud, in American or British English and at the speed you like. Over 90% of the English entries have an example sentence with a Chinese translation. Hold `Tab` to see common phrases and tips.

**Dictation mode**: After finishing a chapter, Qwerty Learner asks if you want to type it again from memory, to consolidate the words you learned. You can also switch it on at any time and hide all letters, the vowels, the consonants, or some at random, and even hide how many letters there are.

**Listen**: Hear only the sound and spell the word. The meaning appears when you are done.

**Key hints**: A keyboard under the word shows where the next key is and which finger types it. It is off by default; turn it on in the "…" menu.

[ipa]: https://en.wikipedia.org/wiki/International_Phonetic_Alphabet

### Remember Them

- **Auto review**: Each chapter ends with a few words from earlier, typed from their meaning. The better you know a word, the longer it stays away; the ones you forgot are back tomorrow. It is on for new users and can be turned off at any time.
- **Memorize**: Flashcards. See the word, recall the meaning, and turn the card. Once you know a word well, you spell it. You choose how many new words a day, and the [FSRS](https://github.com/open-spaced-repetition/ts-fsrs) algorithm plans the reviews. A word with several common meanings has an example for each of them, and a list of the words you have learned shows when each one comes back. For English dictionaries.
- **Error book, saved words and known words**: Mistakes are recorded for you, and any word can be saved with one click. Both lists can be practiced and exported. Words you mark as known are skipped in every dictionary.

<div align="center">
  <img src="./memorize.png" alt="Qwerty Learner Memorize Page" width="100%" />
</div>

### Use Them: Short Texts, Sentences and Articles

- **A short text after each chapter**: A little story or article with the words you just typed. They stand out in bold, and can be left out for a second round. There are **3,500+** of them, for CET-4, CET-6, Kaoyan, Gaokao, IELTS, TOEFL, GRE, PTE, TEM-4, TEM-8, KET, PET, Cambridge Young Learners, New Concept English and several series of new middle and high school textbooks, and some for Korean, German, French and Spanish. The texts and their Chinese are written by AI. Each one had a separate check and was revised, and mistakes are still possible.
- **Sentences**: The example sentences of your dictionary. Type them as you see them, then with blanks, and the next day from the Chinese alone. For English dictionaries.
- **Articles**: **300+ articles** with Chinese translations: fables, classics, speeches, poems and technical writing. You can also paste in your own.
- **Daily Five**: Five words a day. Guess each word from the phrases it is used in, at one of three levels.

<div align="center">
  <img src="./chapter-text.png" alt="Qwerty Learner Short Text After a Chapter" width="100%" />
</div>

### Other Languages

Japanese, Korean, German, French, Spanish, Russian, Portuguese, Italian and Indonesian have **20 or more** dictionaries each, most of them with Chinese meanings, example sentences and pronunciation. The keyboard you have is enough:

- **Korean and Russian**: Follow the keys that light up on the keyboard on the screen, without switching your input method. This works on the phone too. Russian words show their stress.
- **Japanese**: Type romaji, Hepburn or Kunrei.
- **German, French, Spanish and others**: Type e for é, n for ñ and ss for ß. There is no need to look for special letters.

Most meanings and examples for these languages are written by AI, and no native speaker has checked each one. Please tell us about mistakes in [Issues](https://github.com/RealKai42/qwerty-learner/issues).

<div align="center">
  <img src="./languages.png" alt="Qwerty Learner Korean Practice" width="100%" />
</div>

### Dictionaries & Custom Import

**960+ built-in dictionaries (820,000+ entries)**, from school textbooks and Chinese college exams to IELTS, TOEFL and GRE, plus words for many kinds of work, words for developers, programming APIs and nine other languages. See [the full range below](#-dictionaries--api-thesaurus).

If yours is missing, import your own list by pasting text or dragging in an Excel, CSV, TXT or Markdown file. Contributions of more dictionaries are always welcome.

21 of the dictionaries, such as CET-4, CET-6 and IELTS, also have a [word list page](https://qwerty.kaiyi.cool/wordlist/) to test yourself, print, or download as a table.

<div align="center">
  <img src="./gallery.png" alt="Qwerty Learner Dictionary Gallery" width="100%" />
</div>

### Speed, Accuracy & Statistics

Qwerty Learner counts strokes and displays real-time speed and accuracy so you can feel your improvement immediately.

The statistics show how well you know each word, how much you practiced each day, whether you got faster, and which keys and fingers slip most. You can share them as a picture.

<div align="center">
  <img src="./analysis.png" alt="Qwerty Learner Statistics" width="100%" />
</div>

### On Your Phone

The phone version has its own keyboard for words, short texts, sentences and articles. A tablet with a keyboard works as well.

<div align="center">
  <img src="./mobile.png" alt="Qwerty Learner on a Phone" width="100%" />
</div>

### Your Records & Settings

- **Your records are yours**: They are kept in your own browser, with no account. Turn on auto save in Chrome or Edge on a computer, and they are also saved to a folder you choose, so that clearing the browser loses nothing. Import a backup on another device, and the records of both are merged.
- **Settings**: Dark mode, 14 keyboard sounds, word loop, shuffle, custom hotkeys, font size, and an interface in Chinese or English.

## 🤝 How to Contribute

- **Code**: [Call for Contributor](https://github.com/RealKai42/qwerty-learner/issues/390) · [Contribution Guidelines](./CONTRIBUTING.md)
- **Dictionaries**: [How to Contribute a Dictionary](./toBuildDict.md) (run `yarn check:dicts` after adding)
- **Articles & Examples**: [docs/articles.md](./articles.md) · [examples/README.md](../examples/README.md)

## 💻 Running Locally

Built with React 18, TypeScript, Vite, and Tailwind CSS. Requires **Node.js 20+**, **Git**, and **Yarn**.

```sh
git clone https://github.com/RealKai42/qwerty-learner.git
cd qwerty-learner
yarn install
yarn dev
```

Open `http://localhost:5173/` in your browser.

Useful checks and test commands:

```sh
yarn check:dicts   # Validate dictionaries, shelves, articles, and examples
yarn type-check    # TypeScript type checking
yarn lint:src      # ESLint check
yarn test:unit     # Run unit tests
yarn build         # Production build (outputs to build/)
```

Environment check & one-click install scripts:

- Environment check: [scripts/pre-check.ps1](../scripts/pre-check.ps1) (Windows) / [scripts/pre-check.sh](../scripts/pre-check.sh) (macOS)
- Install & start: [scripts/install.ps1](../scripts/install.ps1) (Windows 10 1709+ with `winget`) / [scripts/install.sh](../scripts/install.sh) (macOS with `homebrew`)

## 🚀 Quick Deploy

### Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FRealKai42%2Fqwerty-learner)

1. Update `Vercel Build & Development Settings` -> `Output Directory` to `build`
2. Click Deploy

### Docker

```sh
git clone https://github.com/RealKai42/qwerty-learner.git
cd qwerty-learner
docker compose up -d
```

Open `http://localhost:8990/` (Nginx listens on port `5173` inside the container; adjust the mapping in [docker-compose.yaml](../docker-compose.yaml)).

## 📜 Changelog

The [changelog](https://qwerty.kaiyi.cool/changelog/en/) has every year of updates since the first commit in January 2021, and the people who made them.

## 🏆 Honors

- #1 Most-Starred Open-Source Typing Practice Project on GitHub (24,000+ Stars)
- #1 on GitHub Global Trending
- V2EX Daily Trending
- Gitee Featured Project
- [Recommended by sspai](https://sspai.com/post/67535)
- GitCode Open-Source Star Program Graduate ([G-Star](https://gitcode.com/g-star))
- Gitee Most Valuable Open-Source Project ([GVP](https://gitee.com/gvp))
- Featured in Ruan Yifeng's _Technology Enthusiast Weekly_
- Featured in _HelloGitHub_ Monthly
- 50,000+ VS Code Marketplace Installs

## 📕 Dictionaries & API Thesaurus

Browse all **960+ dictionaries (820,000+ entries)** directly on the site's Dictionary Gallery:

| Category                 | Coverage                                                                                                                         |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| **K-12 Textbooks**       | Major Chinese primary, middle, and high school textbook series (new & classic), Zhongkao / Gaokao core vocabularies              |
| **College & Grad Exams** | CET-4 / CET-6, Kaoyan, TEM-4 / TEM-8, PETS, college English textbooks                                                            |
| **International Exams**  | IELTS, TOEFL, GRE, GMAT, SAT / ACT, PTE, KET / PET / FCE, CEFR C1/C2, BEC / TOEIC, Duolingo                                      |
| **Everyday & Domain**    | High-frequency word lists (COCA, Oxford 3000/5000, NGSL), New Concept English, RAZ / EF leveled readers, roots, medical/aviation |
| **Coding & APIs**        | Developer vocabulary, Linux commands, OI / XCPC, JavaScript, Python, Java, Rust, C#, Go, SQL APIs & keywords, AI terms           |

Other languages (20 or more dictionaries for each of nine, and 2 for Kazakh):

| Language       | Dictionaries | Coverage                                                                                                                          |
| -------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| **Japanese**   | 44           | Kana, JLPT N1–N5, common textbooks, EJU, loanwords, four-character idioms, verb pairs, part-time jobs, anime, news                |
| **German**     | 25           | Goethe A1–B1, B2, academic German, irregular verbs, prepositions, idioms, offices, health, driving, jobs, nursing, engineering    |
| **Indonesian** | 21           | First words to B2, affixes, everyday speech, news, travel, food, renting, factories, mines, building sites, business, trade       |
| **Korean**     | 20           | TOPIK beginner to advanced, Yonsei textbooks, studying, food, shopping, health, dramas, work, idioms, loanwords                   |
| **French**     | 20           | Common words and the next ones, verb forms, prepositions, genders, colloquial words, travel, study, health, work, Canadian French |
| **Spanish**    | 20           | Common words and the next ones, verb forms, prepositions, colloquial words, travel, study, health, trade, Latin America           |
| **Russian**    | 20           | School syllabuses, A1–B1, aspect and verbs of motion, cases, idioms, travel, study, science, business, engineering, culture       |
| **Portuguese** | 20           | First words to C1, verb forms, idioms, news, paperwork, health, trade, shops, building and mines, law of Macau, Brazil            |
| **Italian**    | 20           | First words to B2, verb forms, driving theory, restaurants, health, renting, travel, design, trade, music scores, opera           |
| **Kazakh**     | 2            | 3,000 basic words, with [Hapin](https://ha-pin.js.org)                                                                            |

Special thanks to early community dictionary & API contributors:

- Wang Lu IELTS Listening Corpus [@Saigyouji_WKKun](https://github.com/ggehuliang)
- Japanese Common Words & JLPT N1–N5 [@xiaojia](https://github.com/wetery)
- Kazakh Basic 3000 (Hapin) from [@Elgar](https://github.com/Elgar17), powered by [@Herbert He](https://github.com/HerbertHe) with [Hapin](https://ha-pin.js.org)
- JavaScript API [@sdu-gyf](https://github.com/sdu-gyf)
- Node.js API [@chrysalis1215](https://github.com/chrysalis1215)
- Java API [@darkSheep](https://github.com/darkSheep404)
- Linux Command [@Riddler](https://github.com/vhxubo)
- C#: List API [@nidbCN](https://github.com/nidbCN)

## 🎙 Suggestions & 🏄‍♂️ Contribution Guidelines

We continue adding new features and polishing the experience. If you have any ideas, dictionary requests, or suggestions, please feel free to open an issue in [Issues](https://github.com/RealKai42/qwerty-learner/issues).

If you are interested in improving Qwerty Learner, we encourage you to contribute directly — we will help as much as we can! Before contributing, please read our [Contribution Guidelines](./CONTRIBUTING.md), consider taking on issues labeled `Help Wanted`, or share a Draft PR once you have initial progress so collaborators can discuss together.

Thanks for your contribution! 🎉

## ☕️ Buy Us A Coffee

Thank you for using Qwerty Learner! Since going open-source in January 2021, all features have remained completely free, with no memberships and no ads. It is maintained in spare time, with server and domain expenses covered out of pocket.

If Qwerty Learner has helped you, you can support ongoing server and maintenance costs on the [Support Page](https://qwerty.kaiyi.cool/about?support) or via the QR codes below (all features stay 100% free either way).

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

## 🎁 Acknowledgements

### Inspiration

This project is inspired by many other excellent works.

- **[Keybr](https://www.keybr.com/)** This is a very popular typing practice website well-known for its algorithm-generated "pseudo-English" corpus. It generates based on people's accuracy and speed of typing each letter to help the user focus on individual letters that are slow to be typed. Most importantly, it generates detailed statistics from typing practice history data.

  Keybr is the original inspiration of this project. Because Keybr aims more at native English speakers, when I was practicing typing with Keybr, I felt that although the generated pseudo-English could practice letters and syllables, it did not improve entire words for non-native users. Hence I decided to make this project.

- **[Typing Academy](https://www.typing.academy)** This is an excellent typing practice website. Its user interface layout and the display of speed and accuracy greatly influenced this project.

- **[react-code-game](https://github.com/webzhd/react-code-game)** A very cool open-source project implemented in TypeScript. You can practice typing while memorizing JavaScript's built-in API. The idea of adding dictionaries of code snippets came from this project.

### Examples & Content Licenses

- **Example Sentences**: Attributed sentences come from [Tatoeba](https://tatoeba.org) contributors under [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/); the rest are AI-generated. Full provenance and edits are listed in [examples/README.md](../examples/README.md).
- **CEFR C1 & C2 Dictionaries**: Word lists are adapted from Octanove Learning Inc.'s [Octanove Vocabulary Profile C1/C2 1.0](https://github.com/openlanguageprofiles/olp-en-cefrj) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) (some entries removed, minor spelling edits, definitions and phonetics supplied separately) and are provided under the same license.
- **Yonsei Korean Dictionaries**: Words and parts of speech are adapted from the [Open Yonsei Korean Vocabulary dataset 0.1.0](https://github.com/Amulopapa67/open-yonsei-korean-vocabulary) by Open Yonsei Korean Vocabulary contributors under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) (marks removed from the words, repeated words of a volume merged, words written together split, some typos and parts of speech corrected). The dataset consulted the Basic Korean Dictionary of the National Institute of Korean Language for parts of speech. The Chinese definitions are written by us rather than copied from the dataset, and were compared with it afterwards only to find mistakes. The dictionaries are provided under the same license and are not affiliated with Yonsei University.

- **TOPIK and Goethe Dictionaries**: The words of the TOPIK dictionary and the Korean sentences that name it as their source come from the [Basic Korean Dictionary](https://krdict.korean.go.kr) of the National Institute of Korean Language, under [CC BY-SA 2.0 KR](https://creativecommons.org/licenses/by-sa/2.0/kr/). Sentences that were changed are marked. The Chinese is translated by AI, and these sentences and their translations are provided under the same license. The TOPIK and Goethe dictionaries are not affiliated with the organizers of TOPIK or with the Goethe-Institut.

- **Common French and Spanish Words, and the words after the basics**: The words of the French dictionaries were chosen by the frequencies of [Lexique 3.83](http://www.lexique.org) by Boris New and Christophe Pallier, under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Those of the Spanish ones were chosen by the frequency list of [spanish_data](https://github.com/doozan/spanish_data), which is based on [FrequencyWords](https://github.com/hermitdave/FrequencyWords), under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Names, letters and vulgar words were removed, some words were added, and the order was changed to fit the short texts. The Chinese definitions and the example sentences were written separately. The six dictionaries are provided under the same licenses.

The sounds of some German words (`public/sounds/de`) are synthetic. They were made with [Piper](https://github.com/OHF-Voice/piper1-gpl) and the [Thorsten](https://github.com/thorstenMueller/Thorsten-Voice) voice, whose recordings Thorsten Müller has released under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Those of some Spanish and French words (`public/sounds/es`, `public/sounds/fr`) were made in the same way, with the [davefx](https://github.com/OHF-Voice/voice-datasets) voice ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)) and with a voice trained on the [SIWIS](https://datashare.is.ed.ac.uk/handle/10283/2353) French Speech Synthesis Database ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Those of the dictionary of IELTS listening answers (`public/sounds/en`) were made with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), released under [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0).

The sounds that the online dictionary lacks for Italian, Portuguese and Indonesian (`public/sounds/it`, `public/sounds/pt`, `public/sounds/id`) were made with [Supertonic 3](https://huggingface.co/Supertone/supertonic-3), whose model is released under [OpenRAIL-M](https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE). Those of some Russian words (`public/sounds/ru`) use the [dmitri](https://huggingface.co/rhasspy/piper-voices/tree/main/ru/ru_RU/dmitri/medium) and [denis](https://huggingface.co/rhasspy/piper-voices/tree/main/ru/ru_RU/denis/medium) voices of Piper (CC0), and those of the three dictionaries for Brazil (`public/sounds/pt-br`) its [cadu](https://github.com/OHF-Voice/voice-datasets) voice ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)).

- **Other Korean Dictionaries**: The spelling, spacing, parts of speech and Chinese characters of the other 11 Korean dictionaries were checked against the Basic Korean Dictionary and [Urimalsaem](https://opendict.korean.go.kr), both of the National Institute of Korean Language, under [CC BY-SA 2.0 KR](https://creativecommons.org/licenses/by-sa/2.0/kr/). The idioms and proverbs were chosen from the Basic Korean Dictionary too. The Chinese and the examples are written by AI.

- **Russian Stress**: The stress of Russian words follows the Russian entries of [Wiktionary](https://en.wiktionary.org) ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)).

- **Daily Five**: The puzzles are written by AI and checked by another AI. The levels of the words come from the CEFR-J Wordlist 1.5, compiled by the Yukio Tono Laboratory at Tokyo University of Foreign Studies, which is free for research and commercial use with a citation. See [src/resources/clueGuess](../src/resources/clueGuess/README.md).

- **Article Library**: Contains public-domain works and open-licensed texts (MIT / CC BY / CC0). See [docs/articles.md](./articles.md) and [public/article-licenses.txt](../public/article-licenses.txt) for sources, licenses, and modifications.

### Open Source Projects

- **[React](https://github.com/facebook/react) & [create-react-app](https://github.com/facebook/create-react-app) / [Vite](https://github.com/vitejs/vite).** Their exhaustive documentation is very beginner-friendly, and the React documentation is by far the best I've read in my self-learning process, solving almost every problem in use. Many thanks to React for its contribution to the open-source world, building a great foundation for beginners to create great software. (The project later migrated from CRA to Vite.)
- **[Tailwind CSS](https://tailwindcss.com/).** Tailwind CSS mitigates the fear of writing complicated stylesheets. Without Tailwind CSS, this project would unquestionably have been delayed longer. It helps CSS beginners get familiar with front-end development and design user interfaces in a progressive manner.

### Data Sources

English dictionaries initially came from [kajweb][kajweb], which collects common dictionaries — this was the project that gave me hope of realizing Qwerty Learner.

Pronunciation audio comes from the open API of [Youdao Dictionary][yd]. I'm very grateful for Youdao's contribution so that small projects like ours can make use of professional pronunciation resources, and thanks to the Youdao team and Kao Shen team for their contributions to education and international exchange.

JavaScript API data comes from [react-code-game][rcg]. Mechanical keyboard sound effects come from [kbsim](https://github.com/tplai/kbsim).

[kajweb]: https://github.com/kajweb/dict
[yd]: https://www.youdao.com/
[rcg]: https://github.com/webzhd/react-code-game

### Project Icon

Thanks to [libregd][libregd] for designing the icon, contributing several lovely icon designs to the project, as well as providing design advice, future planning, and much support.

[libregd]: https://github.com/libregd

### People

- Thanks to [Yunqian][sorrycc] and [Da Sheng][sheng], who starred the project when there were merely a dozen stargazers. With their attention, I felt motivated to invest more time in the project.
- Thanks to friends who discussed the idea with me at the beginning of the project, offered suggestions and pushed me from time to time — without you the idea might have been delayed for another year.
- Thanks to [Pear Mini][pearmini], who discussed the idea with me at the beginning and gave me support, and whose project made me believe that even a student's idea can be cool. His [Gossip][gossip] project is definitely a next-generation presentation authoring tool!
- Thanks to [AZ][sailist] for encouraging me to get my idea out there (though I still procrastinated); his unparalleled drive has influenced me. He's a really cool library author and has written great Python packages such as [ASRFrame][asrframe].
- Thanks to [Luyu Cheng][chengluyu], the coolest front-end guru I know, for giving the project and my front-end self-learning endless help. He helped select the right tech stack at the beginning, solved technical issues during development, provided technical ideas for tricky features, and contributed many popular features himself.

[sorrycc]: https://github.com/sorrycc
[sheng]: https://github.com/shengxinjing
[pearmini]: https://github.com/pearmini
[gossip]: https://github.com/gossip-ink/gossip
[sailist]: https://github.com/sailist
[asrframe]: https://github.com/sailist/ASRFrame
[chengluyu]: https://github.com/chengluyu

## 🌟 Star History

<a href="https://star-history.com/#RealKai42/qwerty-learner&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=realkai42/qwerty-learner&type=Date&theme=dark" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=realkai42/qwerty-learner&type=Date" />
    <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=realkai42/qwerty-learner&type=Date" />
  </picture>
</a>

## 📄 License

Licensed under the [GNU General Public License v3.0](../LICENSE).
