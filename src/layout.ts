/**
 * 本の「紙の束」を組み立てる。
 *
 * 1 枚の紙（leaf）は表（front）と裏（back）を持つ。
 * 見開き s では、左ページ = leaves[s-1].back、右ページ = leaves[s].front。
 * すべてめくり終えたときの右ページは base（裏見返し）。
 */
import { chapters } from './content';
import {
  chapterBody,
  chapterHeadSingle,
  chapterIntroBody,
  colophonBody,
  coverFace,
  endBody,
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

const rightPage = (body: string, no?: number) =>
  `<div class="page page--right"><div class="page__inner">${body}</div>${no ? `<div class="page__no">${no}</div>` : ''}</div>`;

const leftPage = (body: string, no?: number) =>
  `<div class="page page--left"><div class="page__inner">${body}</div>${closeBtn}${no ? `<div class="page__no">${no}</div>` : ''}</div>`;

const singlePage = (body: string, foot: string) =>
  `<div class="page page--single"><div class="page__scroll">${body}<footer class="m-foot"><span>${foot}</span><button type="button" class="m-foot__cover" data-goto="cover">表紙へ戻る</button></footer></div></div>`;

const blankBack = `<div class="page page--blank"></div>`;

export function buildLayout(mode: Mode): Layout {
  return mode === 'spread' ? buildSpread() : buildSingle();
}

function buildSpread(): Layout {
  const leaves: LeafSpec[] = [];
  // 表紙の裏 = まえがき、1 枚目の表 = 目次
  leaves.push({ front: `<div class="page page--cover">${coverFace()}</div>`, back: leftPage(prefaceBody(), pageNo.preface) });
  chapters.forEach((ch, i) => {
    const prevFront = i === 0 ? rightPage(tocBody(), pageNo.toc) : rightPage(chapterBody(chapters[i - 1].key), pageNo.chapterBody(i - 1));
    leaves.push({ front: prevFront, back: leftPage(chapterIntroBody(ch), pageNo.chapterIntro(i)) });
  });
  // 最後の章の本文の裏 = あとがき（奥付）
  const last = chapters.length - 1;
  leaves.push({ front: rightPage(chapterBody(chapters[last].key), pageNo.chapterBody(last)), back: leftPage(colophonBody(), pageNo.colophon) });

  return {
    mode: 'spread',
    leaves,
    base: rightPage(endBody()),
    sections: ['cover', 'preface', ...chapters.map((c) => c.key), 'colophon'],
  };
}

function buildSingle(): Layout {
  const pages: string[] = [];
  pages.push(`<div class="page page--cover page--cover-single"><div class="cover-fit">${coverFace()}</div></div>`);
  pages.push(singlePage(prefaceBody(), `p.${pageNo.preface}`));
  pages.push(singlePage(tocBody(true), `p.${pageNo.toc}`));
  chapters.forEach((ch, i) => {
    pages.push(singlePage(chapterHeadSingle(ch, i) + chapterBody(ch.key), `p.${pageNo.chapterIntro(i)}–${pageNo.chapterBody(i)}`));
  });
  const base = singlePage(colophonBody() + endBody(), `p.${pageNo.colophon}`);
  return {
    mode: 'single',
    leaves: pages.map((front) => ({ front, back: blankBack })),
    base,
    sections: ['cover', 'preface', 'toc', ...chapters.map((c) => c.key), 'colophon'],
  };
}

export function positionOf(layout: Layout, key: string): number {
  const i = layout.sections.indexOf(key);
  if (i >= 0) return i;
  if (key === 'toc') return layout.sections.indexOf('preface'); // 見開きでは目次はまえがきの右ページ
  return -1;
}
