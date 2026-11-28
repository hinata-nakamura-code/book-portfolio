# 中村日向作品集 — 本をめくるポートフォリオサイト

一冊の本の形をした自己紹介サイトです。表紙をひらき、しおりから章へ飛んだり、ページの端をつまんでめくったりして読めます。

- **見開き表示（PC）**：表紙 → まえがき・目次 → 経歴・技術・作品・強み・展望・連絡 の6章 → あとがき
- **1ページ表示（スマホ・タブレット縦向き）**：左右にスワイプしてめくる
- ページめくりはライブラリを使わず TypeScript で自作（`src/book.ts`）

## 動かし方

Node.js **20.19 以上**（または 22.12 以上）が必要です。

```bash
npm install      # 初回だけ
npm run dev      # 開発用サーバー（http://localhost:5173）
npm run build    # 公開用ファイルを dist/ に出力
npm run preview  # build した dist/ を手元で確認
```

`preview.html` は、npm を使わずにダブルクリックで見られる確認用のスナップショットです（フォントはネット経由で読み込みます）。ソースを直したあとは `npm run dev` で確認してください。

## 文言・写真・連絡先を変える

| やりたいこと | 場所 |
| --- | --- |
| 文章を直す | `src/content.ts`（サイトの文言はすべてここ） |
| 顔写真を入れる | 画像を `public/photo.jpg` に置き、`content.ts` の `profile.photo` を `'photo.jpg'` にする |
| メールアドレスを入れる | `content.ts` の `profile.email`（空のあいだは「準備中」と表示され、送信ボタンも押せません） |
| 職務経歴書 PDF を載せる | `public/resume.pdf` に置き、`profile.resumePdf` を `'resume.pdf'` にする |

連絡フォームはサーバーを使わず、入力内容を差し込んだメールをメールアプリで開く仕組みです。

## ファイル構成

```
index.html            ページの入口（タイトル・説明文・OGP）
public/favicon.svg    タブのアイコン
src/
  main.ts             起動
  content.ts          文言
  pages.ts            各ページ（紙面）の HTML
  layout.ts           紙の束の組み立て（どの紙の表裏にどのページを載せるか）
  book.ts             ページめくりエンジン
  sound.ts            めくる音（Web Audio で合成。初期状態はオフ）
  styles/
    base.css          色・フォントなどの共通設定
    book.css          本・しおり・めくり
    pages.css         紙面のデザイン
```

## ページめくりの仕組み

- 紙 1 枚（Leaf）は表と裏を持ち、見開き `s` では「左＝`s-1` 枚目の裏、右＝`s` 枚目の表」を表示します
- めくる角度は 0°（右に伏せた状態）〜 -180°（左に伏せた状態）。`requestAnimationFrame` で 1 コマずつ角度を計算し、`perspective()` 付きの `rotateY` で立体的に回します
- 角度に合わせて、紙の陰影・下のページに落ちる影・紙の束の厚み（上から何枚目かで少しずつずらす）も動かしています
- しおりで離れた章へ飛ぶときは、間の紙を少しずつ時間差でめくって「パラパラ」させます
- ページの端や角をドラッグすると、指（マウス）の位置に合わせて紙が持ち上がり、離した位置と速さで「めくる／戻す」を判定します
- 見えていないページは `inert` にして、Tab キーや読み上げの対象から外しています
- `prefers-reduced-motion` が有効な環境では、アニメーションせずに切り替えます

## 操作方法

| 操作 | 内容 |
| --- | --- |
| 表紙をクリック | 本をひらく |
| しおり | その章へ（離れていればパラパラめくる） |
| ページの端・角 | クリックで1ページ、ドラッグでつまんでめくる |
| ← → / PageUp PageDown | 前後のページ |
| Esc / Home | 表紙に戻る |
| End | あとがきへ |
| URL の `#works` など | その章を直接ひらく（`preface` `career` `skill` `works` `strength` `vision` `contact` `colophon`） |

## 公開する

`npm run build` で出力される `dist/` を、静的ファイルとして置くだけで動きます（`vite.config.ts` で `base: './'` にしているので、サブパスでも動きます）。

- **AWS（S3 + CloudFront）**：`aws s3 sync dist/ s3://<バケット名> --delete` でアップロードし、CloudFront から配信
- **AWS Amplify Hosting**：リポジトリをつなぐと、ビルドコマンド `npm run build`・出力先 `dist` で自動公開
- **GitHub Pages**：GitHub Actions で `dist/` をデプロイ
