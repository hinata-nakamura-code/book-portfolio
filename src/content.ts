/**
 * サイトに載せる文言は、すべてこのファイルにまとめています。
 * 文章を直したいときは、ここだけ編集すれば反映されます。
 * （"\n" は改行です）
 */

export const profile = {
  name: '中村 日向',
  nameKana: 'なかむら ひなた',
  nameEn: 'Hinata Nakamura',
  coverTitle: '中村日向作品集',
  coverSubtitle: '開発エンジニアのポートフォリオ',
  coverRole: 'Software Engineer / Python · Java · AWS',
  /** 顔写真（第一章「経歴」の左上に表示）。public/ に画像を置いて 'photo.jpg' のように書く。空のあいだは写真枠だけ表示 */
  photo: 'photo.jpg',
  /** IT 業界に入った年月。経歴の「経験」の年数はここから自動で計算する */
  careerStart: '2021-07',
  /** 連絡先のメールアドレス（空にすると連絡ページに「準備中」と出ます） */
  email: 'nakamura.webworks@gmail.com',
  github: 'https://github.com/hinata-nakamura-code',
  /** 職務経歴書の PDF。public/ に置いて 'resume.pdf' のように書く。空なら非表示 */
  resumePdf: '',
};

export const obi = {
  catch: '最善の一手を、考えてつくる。',
  body: 'いまある条件から最善策を考えるのが好きです。\n運用・プロジェクト推進・開発を経て、\n現場の困りごとを自動化で解いています。',
  hint: '表紙をひらく　／　しおりから各章へ',
  /** スマホ表示の帯（ボタンと、その下の一言） */
  open: 'ひらいて読む',
  hintSingle: '下のしおりから、各章へも進めます',
};

/**
 * 本らしさの演出（PC の見開き表示）。false にすると、その演出だけ元に戻る
 * - verticalPreface：まえがき・あとがきを縦書きにする（スマホは横書きのまま）
 * - hashira：ページ上の余白に「柱」（書名・章名）を入れる
 * - chapterEnd：各章の本文の終わりに飾り（◇）を入れる（スマホにも出る）
 */
export const bookTouches = {
  verticalPreface: true,
  hashira: true,
  chapterEnd: false,
};

export const preface = {
  title: 'まえがき',
  /** "\n" は改行位置。長い行はページの幅で折り返す */
  paragraphs: [
    'この作品集を手に取っていただき、ありがとうございます。',
    'ここには、私が**これまで歩んできた道と、これから目指す先**を書き起こしました。',
    '本の形にしたのは、最近ミステリー小説に夢中になっているからです。\nきっかけは綾辻行人さんの『十角館の殺人』。\nあの「伝説の一行」を読んだときの衝撃は、いまでも忘れられません。',
    '経歴を並べるだけではなく、一冊の本として読んでいただけるものにしたいと考えました。\nページをめくる感覚や、しおり、章扉、あとがきなど、**細かいところにも本らしさ**を散りばめています。\nそうしたところも含めて、楽しんでいただけたらうれしいです。',
    '運用の現場から、プロジェクト推進を経て、自分で設計・実装するエンジニアへ。\nその歩みを、しおりの章ごとにまとめました。ご一読いただけますと幸いです。',
  ],
};

export type ChapterKey = 'career' | 'skill' | 'works' | 'strength' | 'vision' | 'contact';

export interface Chapter {
  key: ChapterKey;
  /** しおりに書く文字 */
  label: string;
  en: string;
  kanji: string;
  subtitle: string;
  /** 左ページの見出し */
  title: string;
  /** 左ページの導入文 */
  lead: string;
}

export const chapters: Chapter[] = [
  {
    key: 'career',
    label: '経歴',
    en: 'CAREER',
    kanji: '歩',
    subtitle: '歩んできた道',
    title: '運用の現場から、\nつくる側へ。',
    lead: 'インフラの運用監視からキャリアを始め、自治体 DX のプロジェクト管理、Java での開発研修を経て、いまは AWS と Python で業務を自動化するシステムを設計・構築しています。',
  },
  {
    key: 'skill',
    label: '技術',
    en: 'SKILLS',
    kanji: '技',
    subtitle: '技術スタック',
    title: '課題に合わせて、\n技術を選ぶ。',
    lead: 'AWS と Python を軸に、Java での Web 開発、PowerShell や Node.js での自動化まで。新しい技術は、小さく試して理解してから取り入れます。',
  },
  {
    key: 'works',
    label: '作品',
    en: 'WORKS',
    kanji: '作',
    subtitle: 'つくったもの',
    title: '動くものを、\n見てもらう。',
    lead: '実際に触れる Web アプリと、実務で設計・構築したシステムを載せています。なぜ作ったのか、どこを工夫したのかもあわせてまとめました。',
  },
  {
    key: 'strength',
    label: '強み',
    en: 'STRENGTHS',
    kanji: '力',
    subtitle: '仕事の進め方',
    title: '筋道を立てて、\n最善策を導く。',
    lead: 'まず現状を整理し、課題を言葉にする。そのうえで制約と選択肢を洗い出し、根拠をもって打ち手を選ぶ。感覚ではなく筋道で判断することを、仕事の進め方の軸にしています。',
  },
  {
    key: 'vision',
    label: '展望',
    en: 'VISION',
    kanji: '志',
    subtitle: 'これから目指すこと',
    title: 'つくる力と、\n提案する力で。',
    lead: '現場の課題を見つけ、解決策を考え、自分の手で形にする。開発と提案の両面から、事業に長く貢献できるエンジニアを目指しています。',
  },
  {
    key: 'contact',
    label: '連絡',
    en: 'CONTACT',
    kanji: '信',
    subtitle: 'ご連絡先',
    title: 'ご覧いただき、\nありがとうございます。',
    lead: '採用やカジュアル面談のご相談など、お気軽にご連絡ください。',
  },
];

/* ───────── 第一章 経歴 ───────── */

export const careerProfile = [
  { k: '名前', v: '中村 日向（なかむら ひなた）' },
  { k: '現在', v: 'SE — AWS・Python で業務を自動化' },
  { k: '経験', v: 'IT 業界 {years}年（2021年7月〜）' },
];

export const career = [
  {
    period: '2021.07 – 2024.02',
    org: '株式会社セラク',
    title: 'インフラ運用・監視（サブリーダー）',
    body: '郵便系企業の基幹システムで、24時間365日の監視・障害の一次対応や FW・Linux の設定変更を担当。サブリーダーとしてタスク管理と作業チェックを担い、在任中**オペレーションミス0件**を続けました。',
  },
  {
    period: '2024.03 – 2025.12',
    org: '株式会社BREXA Technology',
    title: '自治体 DX の導入・プロジェクト管理',
    body: '住民異動手続きをデジタル化するシステムの導入を担当。紙の業務から新しい業務フローを設計し、約6ヶ月の**案件4件をすべて遅延ゼロで完遂**。2年目はタスクリーダーも務めました。',
  },
  {
    period: '2026.01 – 2026.03',
    org: '同社・開発研修',
    title: 'Web アプリ開発（Java / Spring Boot）',
    body: '5名のチームで EC サイトを開発。ログイン・検索・カート・注文履歴を実装し、トランザクション制御や JUnit でのテスト、Git でのチーム開発を経験しました。',
  },
  {
    period: '2026.04 – 現在',
    org: '同社・大手通信キャリアの案件に参画',
    title: '業務自動化システムの開発',
    body: 'BGP 経路の試験を自動化する仕組みを、AWS サーバーレスで要件定義から運用まで一人で構築。他チームの定型業務もツール化し、**週約10時間の作業削減**につなげています。',
  },
];

/* ───────── 第二章 技術 ───────── */

/** learning: true のものは「個人開発・学習中」として点線で表示 */
export const skillGroups: { name: string; items: { label: string; learning?: boolean }[] }[] = [
  {
    name: '言語',
    items: [
      { label: 'Python' },
      { label: 'Java' },
      { label: 'JavaScript (Node.js)' },
      { label: 'PowerShell' },
      { label: 'SQL' },
      { label: 'TypeScript', learning: true },
    ],
  },
  {
    name: 'フレームワーク',
    items: [{ label: 'Spring Boot' }, { label: 'JSP / JSTL' }, { label: 'JUnit' }, { label: 'Next.js', learning: true }, { label: 'React', learning: true }],
  },
  {
    name: 'データベース',
    items: [{ label: 'MySQL' }, { label: 'PostgreSQL' }, { label: 'DynamoDB' }],
  },
  {
    name: 'AWS',
    items: [
      { label: 'Lambda' },
      { label: 'API Gateway' },
      { label: 'Step Functions' },
      { label: 'EventBridge' },
      { label: 'Secrets Manager' },
      { label: 'IAM' },
      { label: 'CodeBuild' },
    ],
  },
  {
    name: 'ツール',
    items: [{ label: 'Docker' }, { label: 'Git / GitHub' }, { label: 'Linux' }, { label: 'Power Automate' }, { label: 'draw.io' }],
  },
];

export const devStyle =
  '設計書を書いてから実装し、PR 単位でレビューする流れを、個人開発でも取り入れています。AI（Claude Code）も活用しますが、AI が書いたコードは自分で説明できるようになってから取り込むのがポリシーです。';

export const certifications: { name: string; note?: string }[] = [
  { name: 'Oracle 認定 Java プログラマ Gold' },
  { name: 'OSS-DB Silver' },
  { name: 'シスコ技術者認定 CCNA' },
  { name: 'AWS 認定 クラウドプラクティショナー' },
];

/* ───────── 第三章 作品 ───────── */

export const featuredWork = {
  name: 'Studai',
  kind: 'AI 資格学習アプリ',
  badge: '個人開発・2027年1月 公開予定',
  body: '自分のメモから AI が問題を作り、解答履歴で弱点を復習できる資格学習アプリ。試験日から逆算した学習計画と進捗管理もひとつにまとめます。',
  point: 'AI 機能を切り離し、AI が止まってもメモと Todo は使える設計に。月 1,500 円以内で動く AWS 構成を選定しました。',
  tags: ['Next.js', 'TypeScript', 'AWS', 'Claude API'],
  url: 'https://github.com/hinata-nakamura-code/studai',
};

export const works = [
  {
    title: 'BGP 経路試験の自動化基盤',
    body: '経路変更の通知メールを起点に、試験の作成・削除・アラート通知までを AWS サーバーレスで自動化。',
    stat: '要件定義〜運用を一人で',
    meta: '実務 ／ Python・AWS',
  },
  {
    title: '業務自動化ツール',
    body: '他チームの定型業務をヒアリングし、データの日次取得やアラートの自動判定・Teams 通知などをツール化。',
    stat: '週 約10時間を削減',
    meta: '実務 ／ Python・Node.js',
  },
];

export const worksNote = '※ 実務の作品は社外秘のため、画面や構成の詳細は載せていません。面談で詳しくお話しできます。';

/* ───────── 第四章 強み ───────── */

export const strengths = [
  {
    title: '一から作り、使われ続ける形にする',
    body: 'BGP 試験の自動化基盤を**要件定義から運用まで一人で構築**。通知の重複防止や死活監視、トークン期限の事前警告まで作り込み、「止まったことに気づけない」状態をなくしました。',
  },
  {
    title: '困りごとを見つけ、自分から提案する',
    body: '依頼を待たず、他チームの作業を観察・ヒアリングして自動化を提案。作る前と渡す時に使い方をすり合わせ、渡した後も改善を続けて**週約10時間の削減**につなげました。',
  },
  {
    title: '合意を積み重ねて、やり切る',
    body: '自治体 DX では、紙文化が根強いお客様と計7回の定例で合意を重ね、**担当4案件をすべて遅延ゼロで完遂**。運用時代は作業の確認役として、ミス0件を支えました。',
  },
];

export const processSteps = ['要件整理', '基本設計', '詳細設計', '実装', 'テスト', '運用'];

export const processNote =
  '運用・プロジェクト管理・開発を経験してきたので、「使う人の目線」と「作る人の目線」の両方で考えられます。いきなり作り始めず、ヒアリングと設計で認識をそろえてから実装に入ります。';

/* ───────── 第五章 展望 ───────── */

export const visionQuote = '課題を見つけるところから、\n解決して使われ続けるところまで。';

/** 目指す姿（2つの軸）。それぞれ、強みの章のどの経験が土台になるかも書く */
export const visionGoals = [
  {
    axis: 'つくる',
    role: '社内SE・自社開発',
    body: '業務を深く理解したうえで、社内システムや自社サービスを**企画から開発・運用まで**担いたい。一から作り、使われ続ける形に育ててきた経験を、事業の中で生かします。',
  },
  {
    axis: '提案する',
    role: 'IT コンサルティング',
    body: '現場の課題を整理し、**IT での解決策を提案・推進**したい。他チームの業務を観察して自動化を提案してきた経験と、自治体 DX で合意を積み重ねてきた推進力が土台です。',
  },
];

/* ───────── 第六章 連絡 ───────── */

export const contactNote =
  'フォームに入力して「メールを作成する」を押すと、お使いのメールアプリが開きます。直接メールをいただいても大丈夫です。';

/* ───────── あとがき（奥付） ───────── */

export const colophon = [
  { k: '著者', v: '中村 日向' },
  { k: '発行', v: '2026年11月　初版' },
  { k: '組版', v: 'Vite ＋ TypeScript' },
  { k: '書体', v: 'Zen Old Mincho ／ Zen Kurenaido' },
];
