<div align="center">
  <img src="../src/assets/logo.svg" width="84" alt="Qwerty Learner Logo" />
  <h1>Qwerty Learner</h1>
  <p>キーボードワーカーのために設計された単語記憶・英語筋肉記憶トレーニングソフト</p>
  <p>無料・オープンソース・登録不要、PC でもスマホでも開いてすぐ練習</p>
  <p>
    <a href="../README.md">简体中文</a> ·
    <a href="./README_EN.md">English</a> ·
    <strong>日本語</strong>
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
    <img src="./Screenshot.png" alt="Qwerty Learner デスクトップ練習画面" width="100%" />
  </picture>
</div>

## 📸 オンラインアクセス

- **公式サイト**：<https://qwerty.kaiyi.cool/>（PC・スマートフォン両対応）
- **GitHub Pages**：<https://realkai42.github.io/qwerty-learner/>
- **VS Code 拡張機能**：[VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=Kaiyi.qwerty-learner) · [GitHub](https://github.com/RealKai42/qwerty-learner-vscode)（インストール数 5 万+、コーディングの合間にワンクリックで練習）
- **ミラーリポジトリ**：[GitCode](https://gitcode.com/RealKai42/qwerty-learner/overview) · [Gitee](https://gitee.com/KaiyiWing/qwerty-learner)

## ✨ 設計思想

Qwerty Learner は、仕事や学習で日常的にキーボードを使う非英語ネイティブのために作られました。母国語入力では強固な筋肉記憶が形成されている一方、英語入力では綴りがすぐに出ず手が止まりがちです。

本ソフトは**単語記憶**と**キーボードの筋肉記憶トレーニング**を組み合わせ、意味や発音と結びつけながら正しい綴りを指に覚えさせます。誤った筋肉記憶を避けるため、タイプミス時はデフォルトで単語の先頭から打ち直す設計になっています（設定で変更可能）。

現在はさらに**単語 → 例文 → 長文記事**と間隔反復復習までを一貫してカバーし、各種試験対策・ビジネス英語・CBT 試験対策・プログラマーの用語および API 学習に幅広く対応しています。

## 🛠 主な機能

### 単語練習と記憶サイクル

- **発音・発音記号・例文**：米音／英音および多言語の発音と再生速度調整に対応。英語見出し語の 90% 以上および主要日本語辞書に品詞・対訳例文を収録し、頻出コロケーションや覚え方のヒントも確認可能。
- **4 種類の書き取りモード**：全隠し・母音隠し・子音隠し・ランダム隠しの 4 モードを用意。章の終了時には「覚えきれなかった単語だけ再練習」も可能。
- **間隔反復による毎日の復習**：1 日・2 日・4 日・7 日と間隔を広げながら忘却前に自動で復習を出題。
- **ミス帳・単語帳・既知語管理**：間違えた単語の自動記録（Excel エクスポート・直接再練習）、お気に入り単語帳、覚えた単語のスキップ機能、辞書ごとの独立した進捗管理に対応。

### 600+ 種類の内蔵辞書 & カスタム辞書インポート

学習目的別に整理された本棚ビューと検索機能を備え、シリーズ教材は次の巻へスムーズに続けられます。さらにテキスト貼り付けや `.xlsx` / `.xls` / `.csv` / `.tsv` / `.txt` / `.md` ファイルのドラッグ＆ドロップで、自分だけの辞書をローカルにインポートできます。

| カテゴリ                 | 収録内容（600+ 辞書・64 万+ 語）                                                                                                          |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **小中高校教材**         | 中国の小中高校向け新旧主要教科書シリーズ、高校入試・大学入試向けコア語彙                                                                  |
| **大学・大学院試験**     | CET-4 / CET-6、大学院入試（考研）、TEM-4 / TEM-8、PETS、大学英語教材                                                                      |
| **国際試験**             | IELTS、TOEFL、GRE、GMAT、SAT / ACT、PTE、KET / PET / FCE、CEFR C1/C2、BEC / TOEIC、Duolingo                                               |
| **日常・専門英語**       | 頻出単語（COCA / Oxford / NGSL など）、New Concept English、RAZ / EF レベル別読本、語根・接辞、医学・航空・IT 専門用語                    |
| **プログラミング & API** | 開発者向け英単語、Linux コマンド、OI / XCPC、JavaScript / Python / Java / Rust / C# / Go / SQL の API・キーワード、AI 用語                |
| **その他言語**           | 日本語（五十音・JLPT N1〜N5・頻出語、ヘボン式／訓令式ローマ字対応）、ドイツ語、カザフ語（[Hapin](https://ha-pin.js.org)）、インドネシア語 |

<div align="center">
  <img src="./gallery.png" alt="Qwerty Learner 辞書ギャラリー" width="100%" />
</div>

### 例文・記事タイピング練習

- **例文練習**：練習中の辞書から 10 文ずつのセットを作成し、「見ながら入力 → 穴埋め入力 → 翌日に訳文のみから復習」の 3 段階で文脈定着を支援。文全体／単語ごとの読み上げにも対応。
- **記事練習**：パブリックドメインおよびオープンライセンスの **300 記事以上**（寓話、名作抜粋、スピーチ、詩、漢詩文、技術ガイドなど）を収録。検索や学習済み単語に基づくおすすめ表示に加え、**自分の英文を貼り付けて練習**することも可能です。

<div align="center">
  <img src="./articles.png" alt="Qwerty Learner 記事練習画面" width="100%" />
</div>

### 学習統計とシェア

単語ごとの定着状況、例文・記事の累計練習量、日次ヒートマップ、入力速度の推移、ミスしやすいキーと指の分析を可視化。章の結果や学習統計のシェア画像生成、年末の年間振り返りにも対応しています。

<div align="center">
  <img src="./analysis.png" alt="Qwerty Learner 学習統計画面" width="100%" />
</div>

### モバイル版・ローカル自動バックアップ・快適な細部

- **フル機能モバイル版**：タッチ操作に最適化した内蔵キーボードを備え、スマートフォン単体で単語・例文・記事を練習可能（タブレットの外付けキーボードにも対応）。
- **ローカル保存 & 自動バックアップ**：アカウント不要でブラウザの IndexedDB に保存。ローカルフォルダへの**自動バックアップ**や、デバイス間でのバックアップ統合・取り消しに対応。
- **カスタマイズ性**：中国語／英語 UI 切替、ダークモード、14 種類のメカニカルキーボード打鍵音、単語ループ、シャッフル、運指ガイド、カスタムショートカット、フォントサイズ調整。

<div align="center">
  <img src="./mobile.png" alt="Qwerty Learner モバイル版画面" width="100%" />
</div>

## 🏆 栄誉

- GitHub タイピング練習系オープンソースプロジェクト Star 数 1 位（24,000+ Stars）
- GitHub グローバルトレンド（Trending）1 位
- Gitee 最も価値のあるオープンソースプロジェクト（[GVP](https://gitee.com/gvp)）
- Gitee サイト全体推奨プロジェクト
- GitCode オープンソース G-Star プログラム卒業プロジェクト（[G-Star](https://gitcode.com/g-star)）
- V2EX サイト全体トレンドプロジェクト
- [少数派トップページ推奨](https://sspai.com/post/67535)
- 阮一峰『科技愛好者週刊』掲載
- 『HelloGitHub』月刊掲載
- VS Code Marketplace インストール数 5 万+

## 🚀 実行とデプロイ

### Vercel ワンクリックデプロイ

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FRealKai42%2Fqwerty-learner)

`Vercel Build & Development Settings` の `Output Directory` を `build` に設定してからデプロイしてください。

### Docker デプロイ

```sh
git clone https://github.com/RealKai42/qwerty-learner.git
cd qwerty-learner
docker compose up -d
```

起動後、`http://localhost:8990/` にアクセスしてください（ポート設定は [docker-compose.yaml](../docker-compose.yaml) で変更可能です）。

### ローカル開発

React 18、TypeScript、Vite、Tailwind CSS で構築されています。**Node.js 20+**、**Git**、**Yarn** が必要です。

```sh
git clone https://github.com/RealKai42/qwerty-learner.git
cd qwerty-learner
yarn install
yarn dev
```

起動後、`http://localhost:5173/` をブラウザで開きます。

主な検証・テストコマンド：

```sh
yarn check:dicts   # 辞書・本棚・記事・例文データの整合性チェック
yarn type-check    # TypeScript 型チェック
yarn lint:src      # ESLint チェック
yarn test:unit     # ユニットテスト
yarn build         # 本番ビルド（build/ に出力）
```

<details>
<summary>環境チェック・ワンクリックスクリプト（Windows / macOS）</summary>

- 環境チェック：[scripts/pre-check.ps1](../scripts/pre-check.ps1)（Windows）/ [scripts/pre-check.sh](../scripts/pre-check.sh)（macOS）
- インストール＆起動：[scripts/install.ps1](../scripts/install.ps1)（Windows 10 1709 以降・`winget` 必須）/ [scripts/install.sh](../scripts/install.sh)（macOS・`homebrew` 必須）

</details>

## 🤝 貢献方法

あらゆる形でのフィードバックと貢献を歓迎します：

- **コードの貢献**：[貢献ガイドライン](./CONTRIBUTING.md)をご確認のうえ、`Help Wanted` ラベルの Issue や Draft PR でご参加ください。
- **辞書の貢献**：[辞書のインポートガイド](./toBuildDict.md)を参照し、追加後に `yarn check:dicts` を実行してください。
- **記事・例文の貢献**：[docs/articles.md](./articles.md) および [examples/README.md](../examples/README.md) をご参照ください。

## ☕️ プロジェクトを支援する

Qwerty Learner は 2021 年 1 月のオープンソース公開以来、全機能無料・会員課金なし・広告なしで運営されています。開発者が余暇の時間でメンテナンスし、サーバーとドメイン費用を負担しています。

もしお役に立ちましたら、[サポートページ](https://qwerty.kaiyi.cool/about?support)または以下の QR コードからご支援いただけますと幸いです（ご支援の有無に関わらず全機能をご利用いただけます）。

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

## 👨‍💻 貢献者

<a href="https://github.com/RealKai42/qwerty-learner/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=RealKai42/qwerty-learner" alt="Contributors" />
</a>

## 🎁 謝辞とデータライセンス

### インスピレーションの源

- **[Keybr](https://www.keybr.com/)**：アルゴリズムによる擬似英語トレーニングと詳細な統計分析で知られるタイピングサイト。非ネイティブ向けの実用的な単語記憶へ応用したいという着想の原点です。
- **[Typing Academy](https://www.typing.academy)**：洗練された UI と速度・正確性の表示が初期デザインに大きな影響を与えました。
- **[react-code-game](https://github.com/webzhd/react-code-game)**：タイピングしながらプログラミング API を学べる発想のきっかけとなりました。

### データソースとコンテンツライセンス

- **例文**：出典付きの例文は [Tatoeba](https://tatoeba.org) の貢献者によるもので、[CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/) に基づき利用しています（その他は AI 生成）。詳細は [examples/README.md](../examples/README.md) をご覧ください。
- **CEFR C1・C2 辞書**：語彙は Octanove Learning Inc. の [Octanove Vocabulary Profile C1/C2 1.0](https://github.com/openlanguageprofiles/olp-en-cefrj) より [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) に基づき作成（一部除外・綴り修正のうえ訳語と発音記号を付与）しており、両辞書も同一ライセンスで提供されます。
- **記事ライブラリ**：パブリックドメイン作品および MIT / CC BY / CC0 ライセンスのオープン記事を収録。出典・ライセンス・改変箇所は [docs/articles.md](./articles.md) および [public/article-licenses.txt](../public/article-licenses.txt) をご参照ください。
- **辞書・音声・効果音**：初期辞書データは [kajweb/dict](https://github.com/kajweb/dict)、JS API は [react-code-game](https://github.com/webzhd/react-code-game)、発音データは[有道辞書](https://www.youdao.com/)オープン API、メカニカルキーボード音源は [kbsim](https://github.com/tplai/kbsim)、カザフ語入力は [Hapin](https://ha-pin.js.org) の協力によるものです。

### オープンソースとサポートへの感謝

[React](https://github.com/facebook/react)、[Vite](https://github.com/vitejs/vite)（および初期開発を支えた [Create React App](https://github.com/facebook/create-react-app)）、[Tailwind CSS](https://tailwindcss.com/) に感謝します。

また、アイコンデザインを担当した [libregd](https://github.com/libregd)、初期にプロジェクトを後押ししてくれた [云谦](https://github.com/sorrycc)・[大圣](https://github.com/shengxinjing)、アイデアの議論や技術面で支えてくれた [Pear Mini](https://github.com/pearmini)（[Gossip](https://github.com/gossip-ink/gossip)）、[AZ](https://github.com/sailist)（[ASRFrame](https://github.com/sailist/ASRFrame)）、[Luyu Cheng](https://github.com/chengluyu) に心より感謝いたします。

## 🌟 Stargazers over time

[![Stargazers over time](https://starchart.cc/RealKai42/qwerty-learner.svg)](https://starchart.cc/RealKai42/qwerty-learner)

## 📄 License

[GNU General Public License v3.0](../LICENSE) の下で公開されています。
