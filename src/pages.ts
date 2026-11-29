/**
 * 各ページ（紙面）の HTML を組み立てる。
 * 見た目は styles/pages.css、文言は content.ts にある。
 */
import {
  bookTouches,
  career,
  careerProfile,
  certifications,
  chapters,
  colophon,
  contactNote,
  devStyle,
  featuredWork,
  obi,
  preface,
  processNote,
  processSteps,
  profile,
  skillGroups,
  strengths,
  visionGoals,
  visionQuote,
  works,
  worksNote,
  type Chapter,
  type ChapterKey,
} from './content';

/** HTML エスケープ。"\n" は <br> にする */
export function t(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br>')
    // **強調** … 大事なところ（実績の数字など）を色と太さで目立たせる
    .replace(/\*\*(.+?)\*\*/g, '<strong class="em">$1</strong>');
}

const attr = (text: string) => t(text).replace(/<br>/g, ' ');

/** 見開きでのページ番号（左＝偶数、右＝奇数） */
export const pageNo = {
  preface: 2,
  toc: 3,
  chapterIntro: (i: number) => 4 + i * 2,
  chapterBody: (i: number) => 5 + i * 2,
  colophon: 16,
} as const;

export const kanjiNum = ['一', '二', '三', '四', '五', '六'];

/** 1 文字ずつ縦に積む（writing-mode を使わない縦書き風。どのブラウザでも同じ見た目になる） */
export const vstack = (text: string) => [...text].map((c) => `<span>${t(c)}</span>`).join('');

const secLabel = (jp: string, en: string) => `<div class="sec-label">${t(jp)} — ${t(en)}</div>`;

const navLink = (key: string, inner: string, cls = '') =>
  `<a class="${cls}" href="#${key}" data-goto="${key}">${inner}</a>`;

/* ───────── 表紙 ───────── */

export function coverFace(single = false): string {
  // スマホでは「めくれる」ことが伝わりにくいので、帯に開くボタンを置く
  const action = single
    ? `<button type="button" class="cover__open" data-goto="preface">${t(obi.open)} <span aria-hidden="true">→</span></button>
      <div class="cover__hint">${t(obi.hintSingle)}</div>`
    : `<div class="cover__hint">${t(obi.hint)} <span aria-hidden="true">→</span></div>`;
  return `
  <div class="cover"${single ? '' : ` role="img" aria-label="${attr(profile.coverTitle)} — 表紙"`}>
    <div class="cover__spine"></div>
    <div class="cover__title">
      <div class="cover__title-main mincho">${t(profile.coverTitle)}</div>
      <div class="cover__title-sub mincho">${t(profile.coverSubtitle)}</div>
    </div>
    <div class="cover__role mincho">${t(profile.coverRole)}</div>
    <div class="cover__obi">
      <div class="cover__catch mincho">${t(obi.catch)}</div>
      <div class="cover__body">${t(obi.body)}</div>
      ${action}
    </div>
  </div>`;
}

/* ───────── 左ページ：まえがき ───────── */

export function prefaceBody(vertical = false): string {
  return `
    <div class="preface${vertical ? ' preface--v' : ''}">
      <div class="preface__head">
        <div class="mincho preface__title">${t(preface.title)}</div>
        <div class="preface__rule"></div>
      </div>
      ${preface.paragraphs.map((p) => `<p>${t(vertical ? p.replace(/\n/g, '') : p)}</p>`).join('')}
      <div class="preface__sign mincho">${t(profile.name)}</div>
    </div>`;
}

/* ───────── 右ページ：目次 ───────── */

export function tocBody(single = false): string {
  const row = (key: string, no: string, title: string, page: number) => `
    <li>${navLink(
      key,
      `<span class="toc__no">${t(no)}</span><span class="toc__title">${t(title)}</span><span class="toc__dots" aria-hidden="true"></span><span class="toc__page">${page}</span>`,
      'toc__link',
    )}</li>`;
  return `
    <div class="rp">
      ${secLabel('目次', 'CONTENTS')}
      <ol class="toc">
        ${single ? '' : row('preface', '', 'まえがき', pageNo.preface)}
        ${chapters.map((c, i) => row(c.key, `第${kanjiNum[i]}章`, c.label, pageNo.chapterIntro(i))).join('')}
        ${row('colophon', '', 'あとがき', pageNo.colophon)}
      </ol>
    </div>`;
}

/* ───────── 左ページ：章の導入 ───────── */

/** IT 業界に入ってからの年数（満年数） */
function careerYears(now = new Date()): number {
  const [y, m] = profile.careerStart.split('-').map(Number);
  return Math.floor((now.getFullYear() * 12 + now.getMonth() + 1 - (y * 12 + m)) / 12);
}

/** 経歴ページの顔写真（未設定のあいだは枠だけ） */
function photoFrame(cls: string): string {
  return profile.photo
    ? `<div class="${cls}"><img src="${attr(profile.photo)}" alt="${attr(profile.name)}の写真"></div>`
    : `<div class="${cls} is-empty" aria-hidden="true"><span>PHOTO</span></div>`;
}

function chapterExtra(key: ChapterKey): string {
  if (key !== 'career') return '';
  const rows = careerProfile.map((r) => `<div><dt>${t(r.k)}</dt><dd>${t(r.v.replace('{years}', String(careerYears())))}</dd></div>`).join('');
  return `<dl class="intro__profile">${rows}</dl>`;
}

export function chapterIntroBody(ch: Chapter): string {
  return `
    <div class="intro">
      ${ch.key === 'career' ? photoFrame('intro__photo') : ''}
      <div class="intro__text">
        <h2 class="intro__title mincho">${t(ch.title)}</h2>
        <p class="intro__lead">${t(ch.lead)}</p>
        ${chapterExtra(ch.key)}
      </div>
      <div class="intro__subtitle mincho">${t(ch.subtitle)}</div>
      <div class="intro__kanji mincho" aria-hidden="true">${t(ch.kanji)}</div>
    </div>`;
}

/** スマホ（1ページ表示）用の章見出し：左に見出し、右に縦の副題と大きな一文字 */
export function chapterHeadSingle(ch: Chapter, index: number): string {
  return `
    ${ch.key === 'career' ? photoFrame('m-photo') : ''}
    <header class="m-head">
      <h2 class="m-head__title mincho"><span class="sr-only">第${kanjiNum[index]}章 ${t(ch.subtitle)}　</span>${t(ch.title)}</h2>
      <div class="m-head__side" aria-hidden="true">
        <span class="m-head__sub mincho">${vstack(ch.subtitle)}</span>
        <span class="m-head__kanji mincho">${t(ch.kanji)}</span>
      </div>
    </header>
    <p class="m-lead">${t(ch.lead)}</p>
    ${chapterExtra(ch.key)}`;
}

/* ───────── 右ページ：各章の本文 ───────── */

function careerBody(): string {
  return `
    <div class="rp">
      ${secLabel('経歴', 'CAREER')}
      <ol class="timeline">
        ${career
          .map(
            (c) => `
          <li>
            <div class="timeline__meta"><b>${t(c.period)}</b><span>${t(c.org)}</span></div>
            <div class="timeline__title">${t(c.title)}</div>
            <p class="timeline__body">${t(c.body)}</p>
          </li>`,
          )
          .join('')}
      </ol>
    </div>`;
}

function skillBody(): string {
  return `
    <div class="rp">
      ${secLabel('技術', 'SKILLS')}
      <div class="skills">
        ${skillGroups
          .map(
            (g) => `
          <div class="skills__row">
            <span class="skills__name">${t(g.name)}</span>
            <div class="tags">${g.items.map((i) => `<span class="tag${i.learning ? ' tag--learning' : ''}">${t(i.label)}</span>`).join('')}</div>
          </div>`,
          )
          .join('')}
        <div class="skills__legend"><span class="tag tag--mini">実線</span>実務・研修で使用　<span class="tag tag--mini tag--learning">点線</span>個人開発・学習中</div>
      </div>
      <div class="rule"></div>
      <div class="block">
        <div class="block__label">開発スタイル — STYLE</div>
        <p class="block__text">${t(devStyle)}</p>
      </div>
      <div class="rule"></div>
      <div class="block">
        <div class="block__label">資格 — CERTIFICATIONS</div>
        <ul class="certs">
          ${certifications.map((c) => `<li>${t(c.name)}${c.note ? `<span class="certs__note">${t(c.note)}</span>` : ''}</li>`).join('')}
        </ul>
      </div>
    </div>`;
}

function worksBody(): string {
  const f = featuredWork;
  return `
    <div class="rp">
      ${secLabel('作品', 'WORKS')}
      <article class="feature">
        <div class="feature__shot" aria-hidden="true">
          <div class="mock">
            <div class="mock__bar"><i></i><i></i><i></i></div>
            <div class="mock__body">
              <div class="mock__side"><span></span><span></span><span></span></div>
              <div class="mock__main">
                <div class="mock__count"><b>試験まで 42日</b><span class="mock__progress"><span style="width:62%"></span></span></div>
                <div class="mock__cards"><span></span><span></span><span></span></div>
              </div>
            </div>
          </div>
          <span class="feature__shot-note">画面イメージ（公開時に差し替え）</span>
        </div>
        <div class="feature__head">
          <b class="feature__name mincho">${t(f.name)}</b>
          <span class="feature__kind">${t(f.kind)}</span>
          <span class="feature__badge">${t(f.badge)}</span>
        </div>
        <p class="feature__body">${t(f.body)}</p>
        <p class="feature__point"><b>設計のポイント</b>　${t(f.point)}</p>
        <div class="feature__foot">
          <div class="tags">${f.tags.map((x) => `<span class="tag">${t(x)}</span>`).join('')}</div>
          <a class="feature__link" href="${attr(f.url)}" target="_blank" rel="noopener">GitHub で見る →</a>
        </div>
      </article>
      <div class="work-grid">
        ${works
          .map(
            (w) => `
          <article class="work">
            <div class="work__stat mincho">${t(w.stat)}</div>
            <b class="work__title">${t(w.title)}</b>
            <p class="work__body">${t(w.body)}</p>
            <div class="work__meta">${t(w.meta)}</div>
          </article>`,
          )
          .join('')}
      </div>
      <p class="fineprint rp__bottom">${t(worksNote)}</p>
    </div>`;
}

function strengthBody(): string {
  return `
    <div class="rp">
      ${secLabel('強み', 'STRENGTHS')}
      <ol class="strengths">
        ${strengths
          .map(
            (s, i) => `
          <li>
            <div class="strengths__no mincho">0${i + 1}</div>
            <div>
              <b class="strengths__title">${t(s.title)}</b>
              <p class="strengths__body">${t(s.body)}</p>
            </div>
          </li>`,
          )
          .join('')}
      </ol>
      <div class="note-box rp__bottom">
        <div class="note-box__label">対応できる工程 — PROCESS</div>
        <div class="process">
          ${processSteps
            .map((s, i) => `<span class="tag${i === processSteps.length - 1 ? ' tag--accent' : ''}">${t(s)}</span>`)
            .join('<span class="process__arrow" aria-hidden="true">→</span>')}
        </div>
        <p class="note-box__small">${t(processNote)}</p>
      </div>
    </div>`;
}

function visionBody(): string {
  return `
    <div class="rp">
      ${secLabel('展望', 'VISION')}
      <blockquote class="quote mincho">${t(visionQuote)}</blockquote>
      <div class="block">
        <div class="block__label">目指す姿 — GOALS</div>
        <div class="goals">
          ${visionGoals
            .map(
              (g, i) => `
            <div class="goal">
              <div class="goal__head"><span class="goal__no mincho">0${i + 1}</span><b class="goal__axis mincho">${t(g.axis)}</b><span class="goal__role">${t(g.role)}</span></div>
              <p class="goal__body">${t(g.body)}</p>
            </div>`,
            )
            .join('')}
        </div>
      </div>
    </div>`;
}

function contactBody(): string {
  const mail = profile.email
    ? `<a class="contact__mail" href="mailto:${attr(profile.email)}">${t(profile.email)}</a><button type="button" class="contact__copy" data-copy="${attr(profile.email)}">コピー</button>`
    : `<span class="contact__mail contact__mail--pending">メールアドレスは準備中です</span>`;
  return `
    <div class="rp">
      ${secLabel('連絡', 'CONTACT')}
      <p class="contact__intro">${t(contactNote)}</p>
      <form class="contact__form" data-contact-form novalidate>
        <label><span>お名前</span><input name="name" type="text" autocomplete="name" placeholder="例）山田 太郎"></label>
        <label><span>会社名</span><input name="company" type="text" autocomplete="organization" placeholder="例）株式会社〇〇"></label>
        <label><span>メール</span><input name="email" type="email" autocomplete="email" placeholder="例）name@example.com"></label>
        <label class="contact__msg"><span>ご用件</span><textarea name="message" placeholder="採用・カジュアル面談のご相談など"></textarea></label>
        <button type="submit" class="btn-primary"${profile.email ? '' : ' disabled'}>メールを作成する</button>
      </form>
      <div class="rule"></div>
      <div class="contact__links">
        <div class="contact__row"><span class="contact__k">メール</span>${mail}</div>
        <div class="contact__row"><span class="contact__k">GitHub</span><a href="${attr(profile.github)}" target="_blank" rel="noopener">${t(profile.github.replace('https://', ''))}</a></div>
        ${profile.resumePdf ? `<div class="contact__row"><span class="contact__k">経歴書</span><a href="${attr(profile.resumePdf)}" target="_blank" rel="noopener">職務経歴書（PDF）を見る</a></div>` : ''}
      </div>
    </div>`;
}

/** 章の終わりの飾り（bookTouches.chapterEnd） */
const chapterEndMark = () => (bookTouches.chapterEnd ? `<div class="chapter-end" aria-hidden="true">◇</div>` : '');

export function chapterBody(key: ChapterKey): string {
  return chapterBodyInner(key) + chapterEndMark();
}

function chapterBodyInner(key: ChapterKey): string {
  switch (key) {
    case 'career':
      return careerBody();
    case 'skill':
      return skillBody();
    case 'works':
      return worksBody();
    case 'strength':
      return strengthBody();
    case 'vision':
      return visionBody();
    case 'contact':
      return contactBody();
  }
}

/* ───────── 奥付・終わりのページ ───────── */

export function colophonBody(vertical = false): string {
  return `
    <div class="colophon${vertical ? ' colophon--v' : ''}">
      <p class="colophon__thanks mincho">最後までお読みいただき、<br>ありがとうございました。</p>
      <div class="colophon__box">
        <div class="colophon__title mincho">${t(profile.coverTitle)}</div>
        <dl>${colophon.map((r) => `<div><dt>${t(r.k)}</dt><dd>${t(r.v)}</dd></div>`).join('')}
          <div><dt>連絡</dt><dd><a href="${attr(profile.github)}" target="_blank" rel="noopener">GitHub</a>${profile.email ? `　／　<a href="mailto:${attr(profile.email)}">メール</a>` : ''}</dd></div>
        </dl>
      </div>
    </div>`;
}

export function endBody(): string {
  return `
    <div class="end">
      <p class="end__text">しおりから、気になる章をもう一度どうぞ。</p>
      <button type="button" class="btn-outline" data-goto="cover">表紙に戻る</button>
    </div>`;
}
