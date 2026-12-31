<div align="center">
  <img src="../src/assets/logo.svg" width="84" alt="Qwerty Learner Logo" />
</div>

<h1 align="center">
  Qwerty Learner
</h1>

<p align="center">
  <a href="../README.md">简体中文</a> ·
  <a href="./README_EN.md">English</a> ·
  <strong>日本語</strong>
</p>

<p align="center">
  キーボードワーカーのために設計された単語記憶と英語筋肉記憶トレーニングソフトウェア
</p>

<p align="center">
  英語のほか、日本語・韓国語・ドイツ語・フランス語など 9 つの言語も練習できます
</p>

<p align="center">
  無料・オープンソース・登録不要、PC でもスマホでも開いてすぐ練習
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
    <img src="./Screenshot.png" alt="Qwerty Learner デスクトップ練習画面" width="100%" />
  </picture>
</div>

## 📸 オンラインアクセス

- **公式サイト**：<https://qwerty.kaiyi.cool/>（PC・スマートフォン両対応）
- **GitHub Pages**：<https://realkai42.github.io/qwerty-learner/>
- **ミラーリポジトリ**：[GitCode](https://gitcode.com/RealKai42/qwerty-learner/overview) · [Gitee](https://gitee.com/KaiyiWing/qwerty-learner)

プロジェクトは VS Code プラグイン版（インストール数 5 万+）も公開しています。ワンクリックで起動し、いつでも練習を開始できます：
[VSCode Plugin Market](https://marketplace.visualstudio.com/items?itemName=Kaiyi.qwerty-learner) · [GitHub](https://github.com/RealKai42/qwerty-learner-vscode)

## ✨ 設計思想

このソフトウェアは、英語を主要な作業言語として使用するキーボードワーカーを対象としています。一部の人々は、母国語を入力する際の打鍵速度が英語よりも速いことがあります。これは、長年の母国語入力によって非常に強固な筋肉記憶が形成されているためです 💪。一方、英語入力の筋肉記憶は比較的弱く、英語を入力する際に「ペンを持つと忘れる」現象が発生しやすいです。

同時に、英語のスキルを強化するためには、単語の暗記を継続する必要があります 📕。このソフトウェアは、英語の単語記憶と英語キーボード入力の筋肉記憶のトレーニングを組み合わせており、単語を暗記しながら筋肉記憶を強化することができます。

誤った筋肉記憶を形成しないようにするために、設計上、ユーザーが単語を間違って入力した場合、単語を再入力する必要があります（設定から入力を保持するモードにも切替可能です）。これにより、ユーザーが正しい筋肉記憶を維持することができます。

このソフトウェアは、英語のコンピュータベースの試験を受ける必要がある人々にも役立ちます。現在は単語だけでなく例文や記事も練習でき、入力した単語は自動で復習に出てきます。

**For Coder**：

プログラマーが仕事でよく使う単語の辞書が内蔵されており、仕事でよく使う単語を練習し、入力速度を向上させることができます。また、多くのプログラミング言語の API の練習も内蔵されており、プログラマーが一般的な API に迅速に慣れるのに役立ちます。さらに多くの言語の API が順次追加されています...

<div align="center">
  <img src="./coder.png" alt="For Coder API 練習画面" width="100%" />
</div>

## 🛠 機能一覧

辞書を選んで、章を順に入力していくだけです。章が終わると、その章の単語を使った短い文章も入力でき、入力した単語はちょうどよい頃に復習として戻ってきます。その他の機能はすべて任意です。

### 単語を入力する

**音声記号・発音・例文**：単語を記憶する際に、発音と音声記号を同時に記憶するのに役立ちます。米音・英音と再生速度を選べ、英語見出し語の 90% 以上に中国語訳つきの例文があります。`Tab` を押している間、よく使う組み合わせとヒントを表示します。

**書き取りモード**：ユーザーが章の練習を完了した後、その章を暗記するかどうかのオプションが表示されます。練習中いつでも切り替えられ、すべての文字、母音、子音、またはランダムな文字を隠せます。文字数を表示しないこともできます。

**聞き取り**：発音だけを聞いて単語をつづります。意味は入力し終えると表示されます。

**キーボードヒント**：単語の下にキーボードを表示し、次のキーの位置と使う指を示します。初期設定はオフで、「…」メニューからオンにできます。

### 単語を覚える

- **自動復習**：各章の後に、以前入力した単語をいくつか、意味を見て入力します。よく覚えている単語ほど間隔が長くなり、思い出せなかった単語は翌日また出てきます。初めて使うときはオンで、いつでもオフにできます。
- **単語カード**：単語を見て意味を思い出し、カードをめくって確かめます。慣れてきたらつづりも入力します。1 日の新しい単語の数は自分で決め、復習の時期は [FSRS](https://github.com/open-spaced-repetition/ts-fsrs) アルゴリズムが決めます。よく使う意味が複数ある単語には、意味ごとに例文が付いています。覚えた単語の一覧では、次の復習がいつかも確認できます。現在は英語の辞書に対応しています。
- **ミス帳・単語帳・既知語**：間違えた単語は自動で記録され、覚えたい単語はワンクリックで保存できます。どちらも単独で練習でき、エクスポートもできます。既知語にした単語はすべての辞書でスキップされます。

<div align="center">
  <img src="./memorize.png" alt="Qwerty Learner 単語カード画面" width="100%" />
</div>

### 使ってみる：短い文章・例文・記事

- **章ごとの短い文章**：章を終えると、その章の単語を使った短い物語や紹介文を入力できます。習った単語は太字になり、2 回目は穴埋めにもできます。**3,700 編以上**あり、CET-4、CET-6、大学院入試、大学入試、IELTS、TOEFL、GRE、PTE、TEM-4、TEM-8、KET、PET、ケンブリッジ英語検定ヤングラーナーズ、New Concept English、中学・高校の新しい教科書に対応し、韓国語、ドイツ語、フランス語、スペイン語にも一部あります。文章と中国語訳は AI が書いたものです。一編ずつ別に確認して修正していますが、誤りが残っている可能性があります。
- **例文**：練習中の辞書の例文を、1 回目は見ながら、2 回目は穴埋めで、翌日は中国語訳だけを見て入力します。現在は英語の辞書に対応しています。
- **記事**：寓話、名作の抜粋、スピーチ、詩、技術記事など **300 記事以上**を中国語訳つきで収録。自分の英文を貼り付けて練習することもできます。
- **毎日の 5 単語**：よく使う組み合わせから単語を当てます。難易度は 3 段階です。

<div align="center">
  <img src="./chapter-text.png" alt="Qwerty Learner 章ごとの短い文章" width="100%" />
</div>

### その他の言語

日本語、韓国語、ドイツ語、フランス語、スペイン語、ロシア語、ポルトガル語、イタリア語、インドネシア語に、それぞれ **20 種類以上**の辞書があり、多くに中国語の意味、例文、発音が付いています。今お使いのキーボードで入力できます。

- **韓国語・ロシア語**：画面のキーボードで光ったキーを押すだけです。入力方法の切り替えは不要で、スマートフォンでも使えます。ロシア語の単語にはアクセントを表示します。
- **日本語**：ローマ字で入力します。ヘボン式と訓令式に対応しています。
- **ドイツ語・フランス語・スペイン語など**：é は e、ñ は n、ß は ss と入力します。特殊文字を探す必要はありません。

これらの言語の意味と例文の多くは AI が書いたもので、母語話者による全件の確認は受けていません。誤りを見つけたら [Issues](https://github.com/RealKai42/qwerty-learner/issues) でお知らせください。

<div align="center">
  <img src="./languages.png" alt="Qwerty Learner 韓国語の練習画面" width="100%" />
</div>

### 辞書 & カスタム辞書のインポート

**960 種類以上・82 万語以上**の辞書を内蔵。中国の小中高校の教科書、CET-4 / CET-6、大学院入試から IELTS、TOEFL、GRE まで、さまざまな職業の専門用語、プログラマー向けの単語や各種言語の API、英語以外の 9 言語もあります。

ほしい辞書がないときは、テキストの貼り付けや Excel / CSV / TXT / Markdown ファイルのドラッグ＆ドロップで、自分の辞書をインポートできます。辞書の貢献も大歓迎です。

CET-4、CET-6、大学院入試、IELTS など 21 種類の辞書には[単語表のページ](https://qwerty.kaiyi.cool/wordlist/)もあり、意味を隠して自己テストしたり、印刷したり、表としてダウンロードしたりできます。

<div align="center">
  <img src="./gallery.png" alt="Qwerty Learner 辞書ギャラリー" width="100%" />
</div>

### 速度・正確性の表示と学習統計

ユーザーの入力速度と正確性を定量化し、自分のスキルの向上を実感できるようにします。

統計ページでは、単語ごとの定着度、毎日の練習量、速度の変化、間違えやすいキーと指がわかります。結果は画像にして共有できます。

<div align="center">
  <img src="./analysis.png" alt="Qwerty Learner 学習統計画面" width="100%" />
</div>

### スマートフォン版

専用キーボードを備えていて、サイトを開けば単語、短い文章、例文、記事を練習できます。キーボードをつないだタブレットでも使えます。

<div align="center">
  <img src="./mobile.png" alt="Qwerty Learner モバイル版画面" width="100%" />
</div>

### 練習記録と設定

- **記録は手元に**：練習記録は自分のブラウザに保存され、アカウントは不要です。パソコン版の Chrome・Edge で自動保存をオンにすると、選んだフォルダにも保存され、ブラウザのデータを消しても元に戻せます。別の端末でバックアップをインポートすると、両方の記録が統合されます。
- **設定**：ダークモード、14 種類の打鍵音、単語ループ、シャッフル、カスタムショートカット、文字サイズ。画面は中国語と英語に対応。

## 🤝 貢献方法

- **コードの貢献**：[Call for Contributor](https://github.com/RealKai42/qwerty-learner/issues/390) · [貢献ガイドライン](./CONTRIBUTING.md)
- **辞書の貢献**：[辞書のインポート](./toBuildDict.md)（追加後に `yarn check:dicts` を実行してください）
- **記事・例文の貢献**：[docs/articles.md](./articles.md) · [examples/README.md](../examples/README.md)

## 💻 プロジェクトの実行

このプロジェクトは `React`、`TypeScript`、`Vite` をベースに開発されており、実行には Node.js（20+ 推奨）環境が必要です。

### 手動インストール

1. NodeJS（20+ 推奨）をインストールします。参考：[公式ドキュメント](https://nodejs.org/en/download)
2. `git clone https://github.com/RealKai42/qwerty-learner.git` でプロジェクトをローカルにダウンロードします。git を使用しない場合、依存関係が不足して実行できない可能性があります
3. コマンドラインを開き、プロジェクトのルートディレクトリで `yarn install` を実行して依存関係をダウンロードします
4. `yarn start`（または `yarn dev`）を実行してプロジェクトを起動します。デフォルトアドレスは `http://localhost:5173/` です
5. ブラウザで `http://localhost:5173/` を開いてアクセスします

主な検証・テストコマンド：

```sh
yarn check:dicts   # 辞書・本棚・記事・例文データの整合性チェック
yarn type-check    # TypeScript 型チェック
yarn lint:src      # ESLint チェック
yarn test:unit     # ユニットテスト
yarn build         # 本番ビルド（build/ に出力）
```

### スクリプトの実行

環境チェック：[pre-check.ps1](../scripts/pre-check.ps1)（Windows）/ [pre-check.sh](../scripts/pre-check.sh)（macOS）

Windows ユーザーの場合、[install.ps1](../scripts/install.ps1) スクリプトを実行して依存関係を一括インストール・起動できます。

1. PowerShell を開き、プロジェクトルート内の `scripts` ディレクトリに移動します
2. コマンドラインで `.\install.ps1` を実行します
3. スクリプトの完了を待ちます

> 注記：スクリプトは `winget` を使用して node をインストールします。Windows 10 1709（バージョン 16299）以降でのみサポートされています！

macOS ユーザーの場合、[install.sh](../scripts/install.sh) スクリプトを実行して依存関係を一括インストール・起動できます。

1. ターミナルを開き、このプロジェクトのフォルダに移動します
2. コマンドラインで `scripts/install.sh` を実行します
3. スクリプトの完了を待ちます

> 注記：このスクリプトは `homebrew` に依存しています。`brew` コマンドが実行できることを確認してください。

## 🚀 クイックデプロイ

### Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FRealKai42%2Fqwerty-learner)

#### デプロイ手順

1. `Vercel Build & Development Settings` -> `Output Directory` を `build` に更新します
2. デプロイボタンをクリックします

### Docker

```sh
git clone https://github.com/RealKai42/qwerty-learner.git
cd qwerty-learner
docker compose up -d
```

起動後、`http://localhost:8990/` にアクセスしてください（ポート設定は [docker-compose.yaml](../docker-compose.yaml) で変更可能です）。

## 📜 更新履歴

2021 年 1 月の最初のコミットから今日までの更新内容と貢献者は、[更新履歴（英語）](https://qwerty.kaiyi.cool/changelog/en/)にまとめています。

## 🏆 栄誉

- GitHub タイピング練習系オープンソースプロジェクト Star 数 1 位（24,000+ Stars）
- GitHub グローバルトレンド（Trending）1 位
- V2EX 全サイトトレンドプロジェクト
- Gitee 全サイト推奨プロジェクト
- [少数派のホームページで推奨](https://sspai.com/post/67535)
- GitCode オープンソース G-Star プログラム卒業プロジェクト（[G-Star](https://gitcode.com/g-star)）
- Gitee 最も価値のあるオープンソースプロジェクト（[GVP](https://gitee.com/gvp)）
- 阮一峰『科技愛好者週刊』掲載
- 『HelloGitHub』月刊掲載
- VS Code Marketplace インストール数 5 万+

## 📕 辞書一覧 & API 辞書

現在 **960+ 辞書・82 万+ 語**を収録しています：

| カテゴリ             | 収録内容                                                                                                               |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **小中高校教材**     | 中国の小中高校向け新旧主要教科書シリーズ、高校入試・大学入試向けコア語彙                                               |
| **大学・大学院試験** | CET-4 / CET-6、大学院入試（考研）、TEM-4 / TEM-8、PETS、大学英語教材                                                   |
| **国際試験**         | IELTS、TOEFL、GRE、GMAT、SAT / ACT、PTE、KET / PET / FCE、CEFR C1/C2、BEC / TOEIC、Duolingo                            |
| **日常・専門英語**   | 頻出単語（COCA / Oxford / NGSL など）、New Concept English、RAZ / EF レベル別読本、語根・接辞、医学・航空・IT 専門用語 |
| **プログラミング**   | 開発者向け英単語、Linux コマンド、OI / XCPC、JavaScript / Python / Java / Rust / C# / Go / SQL の API・キーワード      |

その他の言語（9 言語に各 20 種類以上、ほかにカザフ語 2 種類）：

| 言語               | 辞書数 | 収録内容                                                                                                                      |
| ------------------ | ------ | ----------------------------------------------------------------------------------------------------------------------------- |
| **日本語**         | 44     | 五十音、JLPT N1〜N5、標準日本語、みんなの日本語、日本留学試験、外来語、四字熟語、自動詞と他動詞、アルバイト、アニメ、ニュース |
| **ドイツ語**       | 25     | ゲーテ A1〜B1、B2、学術ドイツ語、不規則動詞、前置詞、慣用句、役所、病院、運転、就職、介護、機械                               |
| **インドネシア語** | 21     | 入門〜B2、接辞、会話、ニュース、旅行、料理、住まい、工場、鉱山、建設、ビジネス、貿易                                          |
| **韓国語**         | 20     | TOPIK 初級〜上級、延世韓国語、留学、料理、買い物、病院、ドラマ、仕事、慣用句、外来語                                          |
| **フランス語**     | 20     | 基本語と次の段階の単語、動詞の活用、前置詞、名詞の性、口語、旅行、留学、病院、仕事、カナダのフランス語                        |
| **スペイン語**     | 20     | 基本語と次の段階の単語、動詞の活用、前置詞、口語、旅行、留学、病院、貿易、中南米のスペイン語                                  |
| **ロシア語**       | 20     | 中高の課程、A1〜B1、体と移動動詞、格、慣用句、旅行、留学、理工系、ビジネス、工業、文化                                        |
| **ポルトガル語**   | 20     | 入門〜C1、動詞の活用、慣用句、ニュース、手続き、病院、貿易、店、工事と鉱山、マカオの法律、ブラジル                            |
| **イタリア語**     | 20     | 入門〜B2、動詞の活用、運転免許、レストラン、病院、住まい、旅行、デザイン、貿易、楽譜、オペラ                                  |
| **カザフ語**       | 2      | 基礎 3000 語（[Hapin](https://ha-pin.js.org) 対応）                                                                           |

初期から辞書・API 辞書に貢献いただいたコミュニティの皆さまに感謝いたします：

- 王陆雅思王听力語料庫 [@Saigyouji_WKKun](https://github.com/ggehuliang)
- 日本語常用単語、N1 ～ N5 [@xiaojia](https://github.com/wetery)
- カザフ語基礎 3000 語（ハピン版） [@Elgar](https://github.com/Elgar17) 提供、[@Herbert He](https://github.com/HerbertHe) による [ハピン](https://ha-pin.js.org) 技術サポート
- JavaScript API [@sdu-gyf](https://github.com/sdu-gyf)
- Node.js API [@chrysalis1215](https://github.com/chrysalis1215)
- Java API [@darkSheep](https://github.com/darkSheep404)
- Linux Command [@归谜](https://github.com/vhxubo)
- C#: List API [@nidbCN](https://github.com/nidbCN)

## 🎙 機能と提案 & 🏄‍♂️ 貢献ガイドライン

新機能は継続的に追加されています。ソフトウェアに関するご提案やご要望は [Issues](https://github.com/RealKai42/qwerty-learner/issues) でお気軽にお知らせください。

このプロジェクトに興味がある場合、貢献を歓迎します。貢献する前に [貢献ガイドライン](./CONTRIBUTING.md) をご確認いただき、"Help Wanted" ラベルの付いた Issue への参加や、進捗が出た段階での Draft PR の提出をおすすめします。プロジェクトへの貢献に感謝します！🎉

## ☕️ コーヒーを買ってください

Qwerty Learner をご利用いただき、誠にありがとうございます。2021 年 1 月のオープンソース公開以来、全機能無料・会員課金なし・広告なしで、余暇の時間を使ってメンテナンスしています。サーバーとドメイン費用は個人で負担しています。

もしこのソフトウェアが気に入っていただけましたら、[サポートページ](https://qwerty.kaiyi.cool/about?support)または以下の QR コードよりご支援いただけますと幸いです（ご支援の有無に関わらず全機能をご利用いただけます）。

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

## 🎁 大感謝

### インスピレーションの源

[Keybr](https://www.keybr.com/)
アルゴリズムで有名な、非常に完成度の高いタイピングサイトです。ユーザーの各文字の入力の正確性と速度に基づいて「擬似英語」を生成し、ユーザーが入力の遅い個々の文字に集中してトレーニングできるようにします。また、ユーザーの入力履歴データから詳細な分析レポートを生成します。

このプロジェクトの核心的なインスピレーションの源でもあります。Keybr は主に英語を母国語とするユーザーを対象としています。Keybr を使用してタイピングを練習しているとき、生成された擬似英語が個々の文字の入力を練習するのに役立つ一方で、非母国語ユーザーの単語の習得にはあまり効果がないと感じました。そのため、このプロジェクトを立ち上げました。

[Typing Academy](https://www.typing.academy)
非常に優れたタイピング練習サイトです。その優れた UI スタイルと速度、正確性の表示がこのプロジェクトの UI デザインに大きな影響を与えました。

[react-code-game](https://github.com/webzhd/react-code-game)
非常にクールなオープンソースプロジェクトで、TypeScript で実装されています。タイピングを練習しながら JavaScript の内蔵 API を練習できるプロジェクトです。このプロジェクトからコード API を追加するアイデアが生まれました。

### 例文とコンテンツライセンス

出典付きの例文は [Tatoeba](https://tatoeba.org) の貢献者によるもので、[CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/) に基づき利用しています（その他は AI 生成）。詳細は [examples/README.md](../examples/README.md) をご覧ください。

CEFR C1・C2 辞書は Octanove Learning Inc. の [Octanove Vocabulary Profile C1/C2 1.0](https://github.com/openlanguageprofiles/olp-en-cefrj) より [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) に基づき作成しており、両辞書も同一ライセンスで提供されます。

「延世韓国語」6 冊の辞書の単語と品詞は、Open Yonsei Korean Vocabulary contributors の [Open Yonsei Korean Vocabulary dataset 0.1.0](https://github.com/Amulopapa67/open-yonsei-korean-vocabulary)（[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)）に基づき、記号の削除、同じ冊の重複語の統合、まとめて書かれた語の分割、誤字と品詞の修正を加えたものです。元データの品詞は韓国国立国語院『韓国語基礎辞典』を参考にしています。中国語訳は独自に書いたもので、元データの訳を写したものではありません。書き終えた後、誤りを見つけるためにだけ元データと照合しました。辞書は同一ライセンスで提供され、延世大学とは関係ありません。

「TOPIK 初級」「TOPIK 中級」「TOPIK 上級」の単語と、出典として『韓国語基礎辞典』を示した韓国語の例文は、韓国国立国語院の[『韓国語基礎辞典』](https://krdict.korean.go.kr)によるもので、[CC BY-SA 2.0 KR](https://creativecommons.org/licenses/by-sa/2.0/kr/) に基づき利用しています。変更した例文にはその旨を表示しています。中国語訳は AI によるもので、これらの例文と訳は同一ライセンスで提供されます。「ゲーテ A1」「ゲーテ A2」「ゲーテ B1」と 3 冊の TOPIK の辞書は、ゲーテ・インスティトゥートおよび TOPIK の主催者とは関係ありません。

「フランス語常用単語」と「フランス語（常用単語の次に学ぶ語）」の選定には Boris New 氏と Christophe Pallier 氏の [Lexique 3.83](http://www.lexique.org) の頻度（[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)）を、「スペイン語常用単語」と「スペイン語（常用単語の次に学ぶ語）」の選定には [spanish_data](https://github.com/doozan/spanish_data) の頻度表（[FrequencyWords](https://github.com/hermitdave/FrequencyWords) に基づく、[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)）を参考にしました。人名・文字・卑語を除き、一部の単語を加え、短文に合わせて順序を変えています。中国語訳と例文は別に書いたものです。これら 6 冊の辞書も同じライセンスで提供されます。

一部のドイツ語の単語の音声（`public/sounds/de`）は合成音声です。[Piper](https://github.com/OHF-Voice/piper1-gpl) と [Thorsten](https://github.com/thorstenMueller/Thorsten-Voice) の音声モデルで作成しました。元の録音は Thorsten Müller 氏が [CC0](https://creativecommons.org/publicdomain/zero/1.0/) で公開しています。一部のスペイン語とフランス語の単語の音声（`public/sounds/es`、`public/sounds/fr`）も同じ方法で作成しました。スペイン語は [davefx](https://github.com/OHF-Voice/voice-datasets)（[CC0](https://creativecommons.org/publicdomain/zero/1.0/)）、フランス語は [SIWIS](https://datashare.is.ed.ac.uk/handle/10283/2353) の録音で学習した音声モデル（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）です。IELTS リスニングの穴埋め辞書の音声（`public/sounds/en`）は [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M)（[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)）で合成しました。

イタリア語、ポルトガル語、インドネシア語でオンライン辞書に音声がない単語（`public/sounds/it`、`public/sounds/pt`、`public/sounds/id`）は [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) で合成しました。モデルは [OpenRAIL-M](https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE) で公開されています。一部のロシア語の単語（`public/sounds/ru`）は Piper の [dmitri](https://huggingface.co/rhasspy/piper-voices/tree/main/ru/ru_RU/dmitri/medium) と [denis](https://huggingface.co/rhasspy/piper-voices/tree/main/ru/ru_RU/denis/medium)（CC0）、ブラジルの 3 冊（`public/sounds/pt-br`）は Piper の [cadu](https://github.com/OHF-Voice/voice-datasets)（[CC0](https://creativecommons.org/publicdomain/zero/1.0/)）で合成しました。

その他の韓国語辞書 11 冊の表記、分かち書き、品詞、漢字は、『韓国語基礎辞典』と韓国国立国語院の[『ウリマルセム』](https://opendict.korean.go.kr)（どちらも [CC BY-SA 2.0 KR](https://creativecommons.org/licenses/by-sa/2.0/kr/)）で確認しました。慣用句とことわざも『韓国語基礎辞典』から選んでいます。中国語の意味と例文は AI が書いたものです。

ロシア語の単語のアクセントは [Wiktionary](https://en.wiktionary.org) のロシア語の項目に基づきます（[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)）。

「毎日の 5 単語」の問題は AI が書き、別の AI が確認しました。単語のレベルは CEFR-J Wordlist 1.5（東京外国語大学投野由紀夫研究室作成、出典を示せば研究・商用とも無料）によります。詳細は [src/resources/clueGuess](../src/resources/clueGuess/README.md) をご覧ください。

記事ライブラリはパブリックドメイン作品および MIT / CC BY / CC0 ライセンスのオープン記事を収録しています。出典・ライセンス・改変箇所は [docs/articles.md](./articles.md) および [public/article-licenses.txt](../public/article-licenses.txt) をご参照ください。

### オープンソースプロジェクト

[React](https://github.com/facebook/react) & [CRA](https://github.com/facebook/create-react-app) / [Vite](https://github.com/vitejs/vite)
詳細で包括的なドキュメントは初心者に非常に優しく、React のドキュメントは私が自学中に読んだ中で最も優れたドキュメントです。使用中のほとんどの問題を解決してくれます。React のオープンソース世界への貢献に感謝し、初心者でも非常に優れたソフトウェアを構築できる基盤を提供してくれました。（プロジェクトはその後 CRA から Vite へ移行しています。）

[Tailwindcss](https://tailwindcss.com/docs)
Tailwind がなければ、このプロジェクトはさらに遅れることになったでしょう。Tailwind の設計思想は、複雑な CSS を書くことへの恐怖を解消し、新しい方法で UI を設計するのに役立ちました。

### データソース

辞書データは [kajweb](https://github.com/kajweb/dict) から提供されています。このプロジェクトは一般的な辞書を収集しており、このプロジェクトの実現の希望を見せてくれました。

音声データは [有道辞書](https://www.youdao.com/) のオープン API から提供されています。小規模なプロジェクトでも非常に専門的な発音リソースを利用できるようにしてくれた有道に感謝します。有道チームと考神チームの中国教育と中外交流への重要な貢献に感謝します。

JS API は [react-code-game](https://github.com/webzhd/react-code-game) から提供されています。JS API の収集と前処理に感謝します。

メカニカルキーボードの打鍵音は [kbsim](https://github.com/tplai/kbsim) を利用しています。

### プロジェクトアイコン

[libregd](https://github.com/libregd) に感謝します。プロジェクトに複数の素晴らしいアイコンデザインを提供し、プロジェクトの進行中にデザイン、提案、将来の計画など多くのサポートを提供してくれました。

### サポートに感謝

[云谦](https://github.com/sorrycc)、[大圣](https://github.com/shengxinjing) に感謝します。プロジェクトがまだ十数個のスターしかなかったときにプロジェクトに注目してくれ、プロジェクトを進める動機を与えてくれました。

プロジェクトの初期段階でアイデアを議論し、提案を提供し、時折プッシュしてくれた友人たちにも感謝します。彼らがいなければ、このアイデアはさらに 1 年遅れることになったかもしれません（🐶

[Pear Mini](https://github.com/pearmini) に感謝します。最初にアイデアを議論し、プロジェクトにサポートを提供してくれました。また、彼のプロジェクトは、学生のアイデアでもクールなものになることを信じさせてくれました。彼の [Gossip](https://github.com/gossip-ink/gossip) プロジェクトは次世代のプレゼンテーションツールです！

[AZ](https://github.com/sailist) に感謝します。アイデアを実現するように励ましてくれました（ただし、私はまだしばらく遅れました）。彼の無比の行動力は私に影響を与えました。彼は非常にクールなライブラリメーカーであり、多くの優れた Python パッケージを作成しています。たとえば、中国語音声認識のフレームワーク [ASRFrame](https://github.com/sailist/ASRFrame) などです。

[Luyu Cheng](https://github.com/chengluyu) に感謝します。私が知っている最もクールなフロントエンドの達人であり、プロジェクトと私のフロントエンド自学に無限の助けを提供してくれました。プロジェクトの初期段階で技術スタックの選定を手伝い、開発段階で技術的な問題を解決し、実装方法がわからない機能に技術的なアイデアを提供し、プロジェクトに多くの非常に人気のある機能を貢献してくれました。

## 🌟 Star History

<a href="https://star-history.com/#RealKai42/qwerty-learner&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=realkai42/qwerty-learner&type=Date&theme=dark" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=realkai42/qwerty-learner&type=Date" />
    <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=realkai42/qwerty-learner&type=Date" />
  </picture>
</a>

## 📄 License

[GNU General Public License v3.0](../LICENSE) の下で公開されています。
