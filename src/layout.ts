/**
 * 本の「紙の束」を組み立てる。
 *
 * 1 枚の紙（leaf）は表（front）と裏（back）を持つ。
 * 見開き s では、左ページ = leaves[s-1].back、右ページ = leaves[s].front。
 * すべてめくり終えたときの右ページは base（裏見返し）。
 */
import { bookTouches, chapters, profile } from './content';
import {
  chapterBody,
  chapterHeadSingle,
  chapterIntroBody,
  colophonBody,
  coverFace,
  endBody,
  kanjiNum,
  pageNo,
  prefaceBody,
  tocBody,
} from './pages';

export type Mode = 'spread' | 'single';

export interface LeafSpec {
  front: string;
  back: string;
}

export interface Layout {
  mode: Mode;
  leaves: LeafSpec[];
  base: string;
  /** sections[s] = 見開き（スマホではページ）s に表示される章のキー */
  sections: string[];
}

const closeBtn = `<button type="button" class="close-btn" data-goto="cover"><span aria-hidden="true">←</span> 本を閉じる（表紙へ）</button>`;

/** 柱（ページ上の余白の小さな見出し）。bookTouches.hashira が false なら出さない */
const hashira = (text?: string) => (text && bookTouches.hashira ? `<div class="page__hashira mincho" aria-hidden="true">${text}</div>` : '');

const rightPage = (body: string, no?: number, head?: string) =>
  `<div class="page page--right">${hashira(head)}<div class="page__inner">${body}</div>${no ? `<div class="page__no">${no}</div>` : ''}</div>`;

const leftPage = (body: string, no?: number, head?: string) =>
  `<div class="page page--left">${hashira(head)}<div class="page__inner">${body}</div>${closeBtn}${no ? `<div class="page__no">${no}</div>` : ''}</div>`;

/** 柱の文字：左ページ（偶数）は書名、右ページ（奇数）は章名。本の作りにならう */
const bookHashira = profile.coverTitle;
const chapterHashira = (i: number) => `第${kanjiNum[i]}章　${chapters[i].label}`;

/** 章のキー → 短い呼び名（ページ送りのボタンに使う） */
const shortName = (key: string): string =>
  chapters.find((c) => c.key === key)?.label ?? { cover: '表紙', preface: 'まえがき', toc: '目次', colophon: 'あとがき' }[key] ?? '';

/** 章のキー → 見出しバーの表記（第一章・経歴 など） */
const barName = (key: string): string => {
  const i = chapters.findIndex((c) => c.key === key);
  return i >= 0 ? `第${kanjiNum[i]}章・${chapters[i].label}` : shortName(key);
};

/**
 * スマホの 1 ページ。上に「表紙へ」と章名のバー（スクロールしても残る）、
 * 下に前後のページへのボタンを置く
 */
const singlePage = (key: string, body: string, pageText: string, prevKey: string | null, nextKey: string | null) => `
  <div class="page page--single">
    <div class="page__scroll">
      <div class="m-bar">
        <button type="button" class="m-bar__cover" data-goto="cover"><span aria-hidden="true">←</span> 表紙へ</button>
        <span class="m-bar__label mincho">${barName(key)}</span>
      </div>
      ${body}
      <nav class="m-foot" aria-label="ページ送り">
        ${prevKey ? `<button type="button" class="m-foot__btn" data-goto="${prevKey}"><span aria-hidden="true">‹</span> ${shortName(prevKey)}</button>` : '<span></span>'}
        <span class="m-foot__no">${pageText}</span>
        ${nextKey ? `<button type="button" class="m-foot__btn m-foot__btn--next" data-goto="${nextKey}">${shortName(nextKey)} <span aria-hidden="true">›</span></button>` : '<span></span>'}
      </nav>
    </div>
  </div>`;

const blankBack = `<div class="page page--blank"></div>`;

export function buildLayout(mode: Mode): Layout {
  return mode === 'spread' ? buildSpread() : buildSingle();
}

function buildSpread(): Layout {
  const leaves: LeafSpec[] = [];
  // 表紙の裏 = まえがき、1 枚目の表 = 目次
  const vertical = bookTouches.verticalPreface;
  leaves.push({ front: `<div class="page page--cover">${coverFace()}</div>`, back: leftPage(prefaceBody(vertical), pageNo.preface) });
  chapters.forEach((ch, i) => {
    const prevFront =
      i === 0
        ? rightPage(tocBody(), pageNo.toc)
        : rightPage(chapterBody(chapters[i - 1].key), pageNo.chapterBody(i - 1), chapterHashira(i - 1));
    leaves.push({ front: prevFront, back: leftPage(chapterIntroBody(ch), pageNo.chapterIntro(i), bookHashira) });
  });
  // 最後の章の本文の裏 = あとがき（奥付）
  const last = chapters.length - 1;
  leaves.push({
    front: rightPage(chapterBody(chapters[last].key), pageNo.chapterBody(last), chapterHashira(last)),
    back: leftPage(colophonBody(vertical), pageNo.colophon),
  });

  return {
    mode: 'spread',
    leaves,
    base: rightPage(endBody()),
    sections: ['cover', 'preface', ...chapters.map((c) => c.key), 'colophon'],
  };
}

function buildSingle(): Layout {
  const sections = ['cover', 'preface', 'toc', ...chapters.map((c) => c.key), 'colophon'];
  const prevOf = (i: number) => sections[i - 1] ?? null;
  const nextOf = (i: number) => sections[i + 1] ?? null;

  const pages: string[] = [];
  pages.push(`<div class="page page--cover page--cover-single"><div class="cover-fit">${coverFace(true)}</div></div>`);
  pages.push(singlePage('preface', prefaceBody(), `p.${pageNo.preface}`, prevOf(1), nextOf(1)));
  pages.push(singlePage('toc', tocBody(true), `p.${pageNo.toc}`, prevOf(2), nextOf(2)));
  chapters.forEach((ch, i) => {
    const s = 3 + i;
    pages.push(singlePage(ch.key, chapterHeadSingle(ch, i) + chapterBody(ch.key), `p.${pageNo.chapterIntro(i)}–${pageNo.chapterBody(i)}`, prevOf(s), nextOf(s)));
  });
  const last = sections.length - 1;
  const base = singlePage('colophon', colophonBody() + endBody(), `p.${pageNo.colophon}`, prevOf(last), null);
  return {
    mode: 'single',
    leaves: pages.map((front) => ({ front, back: blankBack })),
    base,
    sections,
  };
}

export function positionOf(layout: Layout, key: string): number {
  const i = layout.sections.indexOf(key);
  if (i >= 0) return i;
  if (key === 'toc') return layout.sections.indexOf('preface'); // 見開きでは目次はまえがきの右ページ
  return -1;
}
