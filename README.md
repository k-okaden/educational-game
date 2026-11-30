# あそびのひろば 🧱

4さい〜向けの、**かず・えいご・けいさん** の知育ゲーム集です。
タブレットのブラウザで動くウェブアプリ（iPad / Android / Fire どれでもOK）。
ビルド不要・ライブラリ不要の素の HTML/CSS/JS なので、ファイルを足すだけでゲームを増やせます。

## いまあるゲーム

「だれが あそぶ？」のあと、**さんすう**・**こくご** を選んでから ゲームを選びます。

### さんすう

| ゲーム | 内容 |
| --- | --- |
| 🧱 かぞえよう | ブロックを数える／英語の数字を聞いて選ぶ／タップして英語で数える（〜10・〜20・〜100。21以上は10のぼう） |
| ＋ たしざん | 2色のブロックを合体させて足し算（5・10・20・100まで。100までは くりあがり あり） |
| − ひきざん | ✖ がついたブロックが飛んでいって、のこりを数える（100までは くりさがり あり） |
| × かけざん | 「◯こずつが△つぶん」のブロックの列。正解すると「2, 4, 6…」ととびかぞえ（10のだんまで） |
| ÷ わりざん | ブロックを おさらに 1こずつ くばる「おすそわけ」（100まで・あまりなし） |

### こくご

| ゲーム | 内容 |
| --- | --- |
| 🎣 ひらがなつり | ひらがなを書くと 海の生き物が釣れる（なぞる・みてかく・きいてかく、書き順の判定、いきもの ずかん 67種類）。もとは k-okaden/hiragana-fishing |

- 数字・式はすべて **英語で読み上げ**（"three plus two equals five!"）
- まちがえてもペナルティなし。正解でほし⭐がたまる
- 一度ひらけば **オフラインでも遊べる**（ホーム画面に追加するとアプリっぽく全画面で起動）
- 最初に **ゲスト**（端末の中だけに保存）か **ログイン**（クラウド保存）を選ぶ
- **こどもを何人でも**（双子OK）。アプリを開くたびに「だれが あそぶ？」で選び、⭐ と進み具合はこどもごとに保存
- **クラウド保存**（任意）：各家庭が自分の Firebase（無料）を用意。2台目以降は QR を読むだけでつながる → [docs/cloud-sync.md](docs/cloud-sync.md)
- ⚙️ を **3秒長押し** で おとなメニュー（音・子ども・クラウド・約束・端末）
- **自然な読み上げ**（任意）：クラウド保存の家庭は Azure AI Speech の無料プラン（F0）で、日本語・英語を自然な声に → [docs/azure-tts.md](docs/azure-tts.md)
- **オフラインで遊ぶ**（任意）：おとなメニュー「端末」でオンにした端末だけ、全部のファイル（約6MB）を保存して ネットがなくても遊べる（ふだんは保存しない）

## タブレットで遊ぶ（GitHub Pages）

1. GitHub のリポジトリで **Settings → Pages**
2. Source を **Deploy from a branch**、Branch を **main / (root)** にして Save
3. 数分後に `https://<ユーザー名>.github.io/educational-game/` で公開される
4. タブレットでひらいて **「ホーム画面に追加」**
   - iPad（Safari）：共有ボタン → ホーム画面に追加
   - Android（Chrome）：︙ → ホーム画面に追加

> 英語の読み上げは端末の音声合成を使います。声が出ないときは、端末の設定で英語（English US）の音声をダウンロードしてください。

## 手元で動かす

```bash
python3 -m http.server 8000
# → http://localhost:8000
```

`index.html` をダブルクリックしても動きます（オフライン機能だけは http で開いたときのみ）。

## 構成

```
index.html            ハブ（トップ画面）：ゲスト/ログイン → だれが あそぶ？ → ゲーム一覧、おとなメニュー
hub/                  ハブ専用の JS / CSS
games/registry.js     ゲーム一覧 ← 新しいゲームはここに登録
games/<id>/           ゲームごとのフォルダ
games/_template/      新しいゲームのひな形
shared/core.css       共通の見た目（ボタン、ブロック、ごほうび画面）
shared/core.js        共通の機能（読み上げ、効果音、ほし、ブロック描画、紙ふぶき）
shared/cloud.js       クラウド同期（ログインしているときだけ読み込む。Firebase の REST API を直接使用）
shared/vendor/        同梱ライブラリ（QR表示：qrcode-generator / QR読み取り：jsQR）
firestore.rules       クラウド同期用の Firestore セキュリティルール
sw.js                 サービスワーカー（オフラインをオンにした端末だけ保存）
offline-files.js      オフライン用に保存するファイルの一覧（tools/make-offline-list.py で作る）
```

## ゲームの増やし方

1. `games/_template` をコピーして `games/<新しいid>/` を作る
2. 中身を書きかえる（`EG.*` の共通機能が使えます）
3. `games/registry.js` に1行追加（`category` に `"sansu"` か `"kokugo"` を書く）

```js
{ id: "clock", title: "とけい", sub: "What time?", emoji: "⏰", color: "#ff6fa5", href: "games/clock/index.html", category: "sansu", tags: ["とけい"] },
```

### 共通機能 `EG` の主なもの

| 関数 | 説明 |
| --- | --- |
| `EG.mountHeader({ title })` | 🏠ボタン・タイトル・⭐数のヘッダー |
| `EG.say(text, "en" \| "ja")` | 読み上げ（Promise）。Azure が設定されていれば自然な声 |
| `EG.sayPrefetch([文…], lang, { speed })` | これから読む文を先に用意（数を続けて読むとき） |
| `EG.numberWord(n)` / `EG.sayNumber(n)` | 7 → "seven" |
| `EG.sfx.tap/correct/wrong/fanfare/pop(i)/cheer(big)` | 効果音（音声ファイル不要）。`cheer` は歓声「わーっ！」 |
| `EG.renderBlocks(el, [{count, color}], opt)` | ブロックを5こずつ並べる |
| `EG.fit(el, { max, fill })` | 中身を画面に合わせて拡大・縮小（スクロールしない）。戻り値の内側の要素に中身を入れる |
| `EG.gridFit(el, () => 数, opt)` | カードをスクロールせずに いちばん大きく並べる |
| `EG.renderChoices(el, choices, answer, {onCorrect})` | 大きな選択肢ボタン |
| `EG.makeChoices(answer, n, min, max)` | 正解の近くの数で選択肢を作る |
| `EG.stars.add(gameId)` | いま遊んでいるこどもに ⭐ を追加 |
| `EG.save.get(gameId)` / `EG.save.set(gameId, data)` | ゲームごとのセーブデータ（こどもごと・クラウド同期も自動。Firebase 側の変更は不要） |
| `EG.showReward({ onAgain, onMenu, menuLabel })` | ごほうび画面（もういちど／ゲームのはじめ／おうち）＋紙ふぶき＋歓声 |

### 大きなゲームを別リポジトリで作りたいとき

`registry.js` の `href` には外部URLも書けます。
別リポジトリで作って GitHub Pages に置き、ここから `href: "https://<user>.github.io/<repo>/"` でリンクすればハブから起動できます。

## アイデアメモ（これから増やせそう）

- 🔟 10のまとまり（10といくつ）
- 🔢 数字なぞり書き
- ⏰ とけい（What time is it?）
- 🍎 英単語カード（色・どうぶつ・くだもの）
- ➗ わりざん（おすそわけ）
- 🧩 かたち・パターン

## ライセンス

| 対象 | ライセンス |
| --- | --- |
| プログラム（このリポジトリ全体） | 作者に帰属（ひらがなつり のプログラムは MIT：`games/hiragana-fishing/LICENSE`） |
| QR 表示 `shared/vendor/qrcode.js` | MIT |
| QR 読み取り `shared/vendor/jsQR.js` | Apache-2.0 |
| ひらがなつり の書き順データ | KanjiVG（CC BY-SA 3.0） |
| ひらがなつり の字（Klee One） | SIL Open Font License 1.1（`games/hiragana-fishing/fonts/OFL.txt`） |
| ひらがなつり の写真 | 1枚ずつ元のライセンス（`games/hiragana-fishing/CREDITS.md`） |
