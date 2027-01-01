# Level Up K with MiAe Ssem ／ 새봄에 한국어 교실

福島県郡山市の韓国語教室「セボメ韓国語教室（새봄에 한국어 교실）」と、オンラインレッスン、Amazon KDP のオリジナル教材・音声を紹介する公式サイトです。

- サイト: https://miae-design.github.io/levelupk/
- 聖句ページ（1〜12月・音声つき）: https://miae-design.github.io/levelupk/verse.html ／ 礼拝出席カードのQRコードからのみ案内（サイト内にリンクなし・検索非公開）
- LINE 公式アカウント: 教室・体験 [@155sxowo](https://line.me/R/ti/p/@155sxowo) ／ 教材・オンライン [@256venqk](https://line.me/R/ti/p/@256venqk)
- お問い合わせ: levelupk.ssem@gmail.com

## ファイル構成

```
index.html            トップページ v3.2（3つの扉・4ステップのロードマップ・教室・教材・講師・音声ヘルプ #audio-help）
profile.html          李 美愛 講師プロフィール
profile-dong.html     李 銅錫 オンライン専任講師プロフィール
online.html           オンラインクラスの受講料・コース案内
adult.html            大人クラス（対面・オンライン）の受講料
overseas.html         海外からのご注文・お支払いのご案内
privacy.html          プライバシーポリシー
verse.html            1月〜12月の聖句ページ（月切り替え・音声）
diary.html            手帳「다이어리」のQR音声ページ（Vol.1 36件・中・上級編は ?vol=2 で42件）
cards.html            KDP絵本の「ことばカード」（第1〜25巻＋あいさつ・音声／タイトル・よくできました）
jp-diary.html         韓国人向け「일본어 학습 다이어리」のQR音声ページ
chatjp.html           「채팅으로 묻는 일본어」のQR音声ページ
nazotoki.html         「韓国昔話の謎解き帖」のQR音声ページ（1〜4話）
wb.html               教室ワークブック（春学期）こたえの音声ページ
css/v32.css           トップ・詳細ページ（v3.2）のデザイン・色・書体
css/style.css         ことばカード・手帳・聖句・プライバシーページ用の基本デザイン
css/verse.css         聖句ページ用の追加デザイン
css/diary.css         手帳ページ用の追加デザイン
css/cards.css         ことばカード用の追加デザイン
js/i18n-v32.js        日本語／英語／韓国語の文章（v3.2・data-i18n のキーと1対1）
js/v32.js             スプラッシュ・言語切替・タブ・モーダル・目次ドック（v3.2）
assets/               ロゴ・写真・LINE QR・背景（assets/img/ にトップと各ページの写真）
assets/photos/         ことばカードの実写真（第5巻「いろ」は色見本・出典は assets/photos/CREDITS.md）
assets/fonts/          v3.2 の書体（Noto Serif／Sans のサブセット）＋ことばカード用ハングル書体
images/               教室ページの写真（Crowdpic・出典は images/CREDITS.md）
audio/                音声ファイル
audio/diary/          手帳「다이어리 Vol.1」の36件の音声（basic01・m01〜m06・w01〜w26・med01・sched01・sched02）
audio/diary/v2/       手帳「中・上級編 Vol.1」の音声（本文と ex/ の例文96本）
audio/vol1/〜vol26/    絵本のことば・タイトル・よくできました（vol26 は「あいさつ」）
audio/cards/          巻をまたいで使う音声の置き場（22ファイル）
audio/jp-diary/ · audio/chatjp/ · audio/nazotoki/  各QR音声ページの音声
app/                  アプリ（PWA）
seoul-sannpo/         「ソウルさんぽ」購入者専用ページ
```

## 絵本の音声を入れる（先生向け）

`audio/vol{巻番号}/` フォルダに、ことばの名前（スラッグ）でファイルを置くと、`cards.html` に再生ボタンが出ます。

```
audio/vol2/bom.mp3          → 第2巻 봄
audio/vol3/jadongcha.mp3    → 第3巻 자동차
audio/vol2/title.mp3        → 第2巻のタイトル（?w=title&v=2）
audio/vol2/jalhaesseoyo.mp3 → 第2巻の「잘했어요」（?w=jalhaesseoyo&v=2）
```

- まず `audio/vol{巻番号}/` を探し、同じスラッグが1つの巻にしか無いことばは `audio/cards/` も探します。
  同じスラッグが複数の巻にあるとき（bae＝3巻ふね・4巻なし・6巻おなか、nun、jajeongeo、pul＝7巻くさ・23巻のり）は、
  別の巻の音声が流れないよう `audio/vol{巻番号}/` だけを見ます。
- `.mp3` がなければ `.m4a`、`.wav` の順に探します。無いことばは「音声準備中 ／ Audio Coming Soon」と表示されます。
- 音声は `audio/vol1/`〜`audio/vol26/` に入っています（2027-01-01 時点で全巻に音声あり。未収録のことばは「音声準備中 ／ Audio Coming Soon」と表示）。
- 写真は第1〜25巻のことばにそろっています（第5巻「いろ」の15語は色見本、「あいさつ」巻は写真なしで ことばと意味だけ表示）。
- 45語の一覧・録音チェック表は `kdp_cards/녹음용_단어_목록_45개.md`（ワークスペース）にあります。6巻「우리 몸」の15語は `kdp_cards/vol6_body/녹음용_단어_목록_6권.md`、7巻「하늘 · 땅 · 바다」の15語は `kdp_cards/vol7_sky_land_sea/녹음용_단어_목록_7권.md`、8巻「곤충」の15語は `kdp_cards/vol8_insects/녹음용_단어_목록_8권.md`、9巻「숫자／すうじ」の15語は `kdp_cards/vol9_numbers/녹음용_단어_목록_9권.md`、10巻「동물 2」の15語は `kdp_cards/vol10_animals2/녹음용_단어_목록_10권.md` です。
- ことばと翻訳は `cards.html` の `VOLUMES` の中だけを書き換えてください。
- ページは `noindex, nofollow`、`index.html` からのリンクなし（絵本のQR専用）。QR は `cards.html?w=スラッグ` です。

## ことばカードの写真（じっさいの しゃしん／Real Photo）

各ことばカードには、音声の下に「📷 じっさいの しゃしん ／ 실제 모습 ／ Real Photo」の写真を1枚ずつ表示します。

- 写真ファイル: `assets/photos/v{巻}-{スラッグ}.jpg`（800×600・JPEG）。例：`v3-bae.jpg`（ふね）、`v4-bae.jpg`（なし）、`v6-bae.jpg`（おなか）
- 出典データ: `cards.html` の `PHOTOS`（ファイル・作者・ライセンス・Commonsのページ）。カード下のクレジット表示に使います。
- 一覧表: `assets/photos/CREDITS.md`（写真360点の作者・ライセンス・出典URL）
- 写真360点のうち357点は Wikimedia Commons の自由利用ライセンス（CC0／パブリックドメイン／CC BY／CC BY-SA）、3点（第9巻の 백・천・만）は当教室で作った数字の画像（CC0・自作）です。CC BY・CC BY-SA の写真は作者名とライセンスをカード下に表示しています。
- 第11〜25巻（한국 음식・식기・부엌・옷・가방・신발・스포츠・악기・공룡・우주・가구・전자기기・가전・병원・약국・직업・채소・유치원・학용품・장난감・가족）の225点は 2026-11-25 に追加しました。写真を入れるときは `assets/photos/v{巻}-{スラッグ}.jpg` を置き、`PHOTOS` と `assets/photos/CREDITS.md` に出典を足してください。
- 写真を差し替えるときは、`assets/photos/` のファイルを同じ名前で置き換えるだけで表示されます（`PHOTOS` の出典も書き換えてください）。

## 聖句の音声を入れる（先生向け）

`audio/` フォルダに、月の番号に合わせたファイル名で置くだけで、`verse.html` に再生ボタンが出ます。

```
audio/verse_01.mp3  → 1月
audio/verse_02.mp3  → 2月
…
audio/verse_12.mp3  → 12月
```

- `.mp3` がなければ `.m4a`、`.wav` の順に探します。どちらも無い月は「音声準備中（先生がまもなくアップロード予定です）」と表示されます。
- 聖句の文章は `verse.html` の `VERSES` の中だけを書き換えてください。
- 聖書の引用は、韓国語＝개역개정、日本語＝口語訳です（礼拝出席カードと同じ）。

## 手帳（다이어리 Vol.1）の音声を入れる（先生向け）

`audio/diary/` フォルダに、録音大本表（`work/kdp_diary_96p/recording_script.md`）の ID と同じ名前で置くだけで、`diary.html` に再生ボタンが出ます。

```
audio/diary/basic01.mp3  → p.3 手帳の基本ことば 38語
audio/diary/m01.mp3      → 1月のことば（m02〜m06 も同じ）
audio/diary/w08.mp3      → 第8週のことば（w01〜w26）
audio/diary/med01.mp3    → p.69 病院・薬局のひとこと
audio/diary/sched01.mp3  → p.94 予定の単語 32語（病院・約束・休日・移動）
audio/diary/sched02.mp3  → p.95 生活の単語 32語（天気・気分・勉強・買い物）
```

- スクリプトで `audio/diary/{id}.mp3` を探し、無いときは「音声準備中（まもなく公開）／ 음성 준비 중 (곧 공개됩니다)」を表示します（文と意味はそのまま読めます）。
- 36件をすべて置くと、本の QR（`diary.html?id=…`）が全部鳴るようになります。
- 中・上級編 Vol.1 の QR は `diary.html?vol=2&id=…`（42件）です。本文の音声は `audio/diary/v2/{id}.mp3`、例文96本は `audio/diary/v2/ex/{id}-{番号}.mp3` に置きます。
- 英語版の本の QR は `diary.html?id=…&lang=en` です。`lang=en` を付けると画面の文言と意味が英語になります（既定は日本語）。右上の JP / EN でも切り替えられます。
- 2026-12-05: 一覧（36件）と「まえ／つぎ」を外しました。QR 1枚で、そのページのことば1件だけが開きます（画面から他の 35 件へは移れません）。`?id=` で直接開く形はこれまでどおりです。
- 文を直すときは大本表 `recording_script.md` を直し、`python3 work/kdp_diary_96p/build_diary_page.py` で `diary.html` を作り直します（データはページ内の `ITEMS`、画面文言は `UI` に入ります。英語の意味は `work/kdp_diary_96p_en/content_en.py` から読みます）。
- ページは `noindex, nofollow`、`index.html` からのリンクなし（本の QR 専用）。

## 公開について

このリポジトリは GitHub Pages で公開しています（公開ブランチは `gh-pages`、ルート。`gh-pages` に push すると GitHub Pages が自動でビルドします）。

- サイト: https://miae-design.github.io/levelupk/
- 聖句ページ: https://miae-design.github.io/levelupk/verse.html?m=1 （出席カードのQR専用。サイト内にリンクを置かず、`noindex` を設定）
- 手帳の音声ページ: https://miae-design.github.io/levelupk/diary.html?id=basic01 （本の QR 専用・`noindex`）
- 英語版の手帳の音声ページ: https://miae-design.github.io/levelupk/diary.html?id=basic01&lang=en

更新は `gh-pages` に直接コミットして push します。

```bash
git add -A && git commit -m "update"
git push origin gh-pages
```

- `main` は 2026-12-30 に同期した時点の控えで、その後の更新は `gh-pages` 側だけに入っています（`main` から `gh-pages` への上書き push はしないでください）。
- `css/v32.css`・`js/i18n-v32.js`・`js/v32.js` を更新したときは、各ページの読み込みにある `?v=YYYYMMDDx` も上げるとブラウザのキャッシュがすぐ更新されます。

© 2026 Level Up K with MiAe Ssem
