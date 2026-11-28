/**
 * 本のページめくりエンジン（ライブラリなしの自作）。
 *
 * - 紙 1 枚 = Leaf（表と裏）。めくる角度 angle は 0（右側に伏せている）〜 -180（左側に伏せている）
 * - アニメーションは requestAnimationFrame で 1 コマずつ計算し、
 *   角度に合わせて「紙の陰影」「下のページに落ちる影」「紙の束の厚み」も動かす
 * - しおり・目次・キーボード・ページ端のドラッグ・スワイプからめくれる
 * - 横幅が狭い画面では 1 ページ表示（single）に切り替える
 */
import { chapters } from './content';
import { buildLayout, positionOf, type Layout, type Mode } from './layout';
import { PageSound } from './sound';

const PAGE_W = 480;
const PAGE_H = 620;
/** 見開きをこれより小さく縮めないと入らない画面では、1 ページ表示にする（文字が小さくなりすぎるため） */
const SPREAD_MIN_SCALE = 0.78;
/** 1 ページ表示：本の下に出るしおりの高さ（選択中のしおりが少し長く出る分を含む） */
const TABS_H = 46;
/** 1 ページ表示：右側に見える紙の束の厚み */
const STACK_W = 6;
/** 1 ページ表示：本の最大幅（タブレットの縦向きなどで横に広がりすぎないように） */
const SINGLE_MAX_W = 640;
/** 見開き：紙の束が本の下にはみ出す分（下の一言と重ならないよう、その分も高さに含める） */
const SPREAD_STACK_H = 22;

/** 見開きを画面に収めるときの縮小率（横：本としおり、縦：本・紙の束・上下の一言） */
const spreadScale = (vw: number, vh: number) => Math.min((vw - 32) / 1140, (vh - 110) / (PAGE_H + SPREAD_STACK_H));

const DEG = Math.PI / 180;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** CSS の cubic-bezier と同じ曲線（デザインの .45,0,.25,1） */
function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const bx = (t: number) => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3;
  const by = (t: number) => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
  return (x: number) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (bx(mid) < x) lo = mid;
      else hi = mid;
    }
    return by((lo + hi) / 2);
  };
}
const easeTurn = cubicBezier(0.45, 0, 0.25, 1);
const easeOut = cubicBezier(0.2, 0.7, 0.3, 1);

interface Tween {
  from: number;
  to: number;
  start: number;
  dur: number;
  ease: (t: number) => number;
  started: boolean;
  onStart?: () => void;
  done: () => void;
}

class Leaf {
  readonly el: HTMLDivElement;
  readonly front: HTMLDivElement;
  readonly back: HTMLDivElement;
  angle = 0;
  dx = 0;
  dy = 0;
  tween: Tween | null = null;
  dragging = false;
  /** いま宙に浮いている（めくっている途中）か */
  flying = false;

  constructor(
    readonly index: number,
    frontHtml: string,
    backHtml: string,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'leaf';
    this.el.dataset.leaf = String(index);
    this.front = document.createElement('div');
    this.front.className = 'face face--front';
    this.front.innerHTML = frontHtml;
    this.back = document.createElement('div');
    this.back.className = 'face face--back';
    this.back.innerHTML = backHtml;
    this.el.append(this.front, this.back);
  }

  get atRest(): boolean {
    return !this.flying && (this.angle === 0 || this.angle === -180);
  }
}

interface DragState {
  pointerId: number;
  leaf: Leaf | null;
  dir: 'next' | 'prev' | null;
  startX: number;
  startY: number;
  lastX: number;
  lastT: number;
  vx: number;
  moved: boolean;
  offset: number;
  /** 1 ページ表示で、横ドラッグか縦スクロールかをまだ判定していない */
  undecided: boolean;
  fromZone: boolean;
}

export class Book {
  private readonly root: HTMLElement;
  private scene!: HTMLDivElement;
  private stage!: HTMLDivElement;
  private bookEl!: HTMLDivElement;
  private baseEl!: HTMLDivElement;
  private shadowR!: HTMLDivElement;
  private shadowL!: HTMLDivElement;
  private tabs: HTMLButtonElement[] = [];
  private live!: HTMLElement;

  private mode: Mode = 'spread';
  private layout!: Layout;
  private leaves: Leaf[] = [];
  private s = 0;
  private busy = false;
  private pending: number | null = null;
  private raf = 0;
  private lastFrame = 0;
  private baseDx = 0;
  private drag: DragState | null = null;
  /** ドラッグ直後のクリック（机のクリック扱い）を無視するため */
  private suppressClick = false;

  private w = PAGE_W;
  private h = PAGE_H;
  private persp = 2400;

  private readonly sound = new PageSound();
  private readonly reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(root: HTMLElement) {
    this.root = root;
    this.mode = this.detectMode();
    this.build(this.keyFromHash() ?? 'cover');
    this.bindGlobal();
  }

  /* ════════════════ 組み立て ════════════════ */

  private detectMode(): Mode {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scale = spreadScale(vw, vh);
    const portrait = vh > vw * 1.1 && vw < 1024; // タブレットの縦向きなど
    return scale < SPREAD_MIN_SCALE || portrait ? 'single' : 'spread';
  }

  private build(initialKey: string): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.busy = false;
    this.pending = null;
    this.drag = null;

    this.layout = buildLayout(this.mode);
    this.persp = this.mode === 'spread' ? 2400 : 1700;

    const single = this.mode === 'single';
    const soundBtn = `<button type="button" class="sound-toggle" aria-label="めくる音" aria-pressed="${this.sound.enabled}">${this.soundLabel()}</button>`;
    this.root.innerHTML = `
      <div class="scene" data-mode="${this.mode}">
        ${single ? '' : '<p class="hint hint--top">しおりをクリック、またはページの端をつまんでめくってください</p>'}
        <div class="stage"><div class="stage__scale">
          <div class="book no-anim" role="region" aria-roledescription="本" aria-label="中村日向作品集">
            <div class="book__base face face--front"></div>
            <div class="book__shadow book__shadow--r" aria-hidden="true"><div></div></div>
            <div class="book__shadow book__shadow--l" aria-hidden="true"><div></div></div>
            <nav class="tabs" aria-label="しおり（章の目次）"></nav>
            <button type="button" class="zone zone--next-edge" data-zone="next" aria-label="次のページへ" tabindex="-1"></button>
            <button type="button" class="zone zone--next-corner" data-zone="next" aria-label="次のページへ"><span class="curl" aria-hidden="true"></span></button>
            <button type="button" class="zone zone--prev-edge" data-zone="prev" aria-label="前のページへ" tabindex="-1"></button>
            <button type="button" class="zone zone--prev-corner" data-zone="prev" aria-label="前のページへ"><span class="curl" aria-hidden="true"></span></button>
          </div>
        </div></div>
        ${
          single
            ? `<div class="mbar"><p class="hint">スワイプでもめくれます</p>${soundBtn}</div>`
            : `<p class="hint hint--bottom">キーボードの ← → でもめくれます</p>${soundBtn}`
        }
        <p class="sr-only" aria-live="polite" data-live></p>
      </div>`;

    this.scene = this.root.querySelector('.scene')!;
    this.stage = this.root.querySelector('.stage')!;
    this.bookEl = this.root.querySelector('.book')!;
    this.baseEl = this.root.querySelector('.book__base')!;
    this.shadowR = this.root.querySelector('.book__shadow--r > div')!;
    this.shadowL = this.root.querySelector('.book__shadow--l > div')!;
    this.live = this.root.querySelector('[data-live]')!;

    this.baseEl.innerHTML = this.layout.base;

    // 紙の束
    this.leaves = this.layout.leaves.map((spec, i) => new Leaf(i, spec.front, spec.back));
    const frag = document.createDocumentFragment();
    this.leaves.forEach((l) => frag.append(l.el));
    this.bookEl.insertBefore(frag, this.root.querySelector('.book__shadow--r'));

    // しおり
    const nav = this.root.querySelector<HTMLElement>('.tabs')!;
    this.tabs = chapters.map((ch, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tab';
      b.dataset.goto = ch.key;
      // 1 文字ずつ並べる（見開きでは縦、スマホでは横）。writing-mode は使わない
      const label = document.createElement('span');
      label.className = 'tab__label';
      for (const c of ch.label) {
        const span = document.createElement('span');
        span.textContent = c;
        label.append(span);
      }
      b.append(label);
      b.setAttribute('aria-label', `${ch.label}（${ch.subtitle}）の章へ`);
      if (this.mode === 'spread') {
        const k = i + 1;
        b.style.top = `${64 + i * 68 + k * 3.5}px`;
        b.style.zIndex = String(101 - 2 * k); // 横位置は render() で紙の束の厚みに合わせて決める
      }
      nav.append(b);
      return b;
    });

    this.bindBook();
    this.measure();

    // 初期表示（URL の #章 があればその見開きから）
    const pos = initialKey === 'cover' ? 0 : positionOf(this.layout, initialKey);
    this.jumpTo(pos < 0 ? 0 : pos);
    requestAnimationFrame(() => requestAnimationFrame(() => this.bookEl.classList.remove('no-anim')));
  }

  private soundLabel(): string {
    const state = this.sound.enabled ? 'オン' : 'オフ';
    // 横長の画面では、右の余白に縦向きのボタンとして置く（縦書きは writing-mode を使わず 1 文字ずつ積む）
    const v = [...`めくる音${state}`].map((c) => `<span>${c}</span>`).join('');
    return `<span class="sound-toggle__h"><span aria-hidden="true">♪</span> めくる音：${state}</span><span class="sound-toggle__v" aria-hidden="true"><span>♪</span>${v}</span>`;
  }

  /** 画面サイズに合わせて本の大きさを決める */
  private measure(): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (this.mode === 'spread') {
      this.w = PAGE_W;
      this.h = PAGE_H;
      const scale = clamp(spreadScale(vw, vh), 0.3, 1.2);
      this.scene.style.setProperty('--scale', scale.toFixed(4));
    } else {
      // 画面の高さは innerHeight に合わせる（iPhone の Safari ではツールバーを除いた、実際に見えている高さ）。
      // 使える広さは CSS（.stage が残りの高さいっぱいに伸びる）で決まるので、それを測る
      this.scene.style.height = `${vh}px`;
      const r = this.stage.getBoundingClientRect();
      this.w = Math.round(clamp(r.width - STACK_W, 240, SINGLE_MAX_W));
      this.h = Math.round(Math.max(220, r.height - TABS_H));
      this.scene.style.setProperty('--pw', `${this.w}px`);
      this.scene.style.setProperty('--ph', `${this.h}px`);
      this.scene.style.setProperty('--cover-scale', (this.w / PAGE_W).toFixed(4));
    }
    this.render(performance.now(), true);
  }

  /* ════════════════ ナビゲーション ════════════════ */

  get position(): number {
    return this.s;
  }

  goToKey(key: string): void {
    if (key === 'cover') return this.goTo(0);
    const pos = positionOf(this.layout, key);
    if (pos >= 0) this.goTo(pos);
  }

  next(): void {
    this.goTo((this.pending ?? this.s) + 1);
  }

  prev(): void {
    this.goTo((this.pending ?? this.s) - 1);
  }

  /** 見開き（ページ）target までめくる。離れていれば紙を連続でパラパラとめくる */
  goTo(target: number): void {
    const n = this.leaves.length;
    target = clamp(target, 0, n);
    if (this.busy || this.drag) {
      this.pending = target;
      return;
    }
    const from = this.s;
    if (target === from) {
      this.settleTease();
      return;
    }
    if (this.reduceMotion) {
      this.jumpTo(target);
      return;
    }

    this.s = target;
    this.busy = true;
    this.updateChrome();

    const forward = target > from;
    const ids: number[] = [];
    if (forward) for (let i = from; i < target; i++) ids.push(i);
    else for (let i = from - 1; i >= target; i--) ids.push(i);

    const count = ids.length;
    const step = count === 1 ? 0 : Math.min(120, 820 / count);
    const baseDur = count === 1 ? 780 : Math.max(470, 700 - count * 30);
    const now = performance.now();
    let remaining = count;

    ids.forEach((i, k) => {
      const leaf = this.leaves[i];
      const isCover = i === 0 && this.mode === 'spread';
      leaf.tween = {
        from: leaf.angle,
        to: forward ? -180 : 0,
        start: now + k * step,
        dur: isCover ? 950 : baseDur,
        ease: easeTurn,
        started: false,
        onStart: () => {
          this.sound.play(count > 1 ? 0.55 : 1);
          if (isCover) this.setOpen(forward);
        },
        done: () => {
          if (--remaining === 0) this.finish();
        },
      };
    });
    this.ensureLoop();
  }

  /** アニメーションなしで移動（初期表示・画面幅の切り替え時） */
  private jumpTo(target: number): void {
    this.s = clamp(target, 0, this.leaves.length);
    for (const l of this.leaves) {
      l.tween = null;
      l.dragging = false;
      l.flying = false;
      l.angle = l.index < this.s ? -180 : 0;
    }
    this.setOpen(this.s > 0);
    this.updateChrome();
    this.render(performance.now(), true);
    this.updateFaces();
  }

  private finish(): void {
    this.busy = false;
    this.updateFaces();
    if (this.pending !== null) {
      const p = this.pending;
      this.pending = null;
      this.goTo(p);
    }
  }

  private setOpen(open: boolean): void {
    this.bookEl.classList.toggle('is-open', open && this.mode === 'spread');
  }

  /** しおり・ページ送り・URL を現在の位置に合わせる */
  private updateChrome(): void {
    const key = this.layout.sections[this.s] ?? 'cover';
    this.tabs.forEach((b) => {
      const on = b.dataset.goto === key;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    this.scene.dataset.section = key;

    const n = this.leaves.length;
    this.live.textContent = this.sectionTitle(key);
    this.bookEl.classList.toggle('at-start', this.s === 0);
    this.bookEl.classList.toggle('at-end', this.s === n);

    const url = key === 'cover' ? location.pathname + location.search : `#${key}`;
    if (url !== location.hash && !(key === 'cover' && !location.hash)) history.replaceState(null, '', url);
  }

  private sectionTitle(key: string): string {
    const ch = chapters.find((c) => c.key === key);
    if (ch) return `${ch.label} — ${ch.subtitle}`;
    return { cover: '表紙', preface: 'まえがき', toc: '目次', colophon: 'あとがき' }[key] ?? '';
  }

  /** 見えているページ以外はフォーカス・読み上げの対象から外す */
  private updateFaces(): void {
    const n = this.leaves.length;
    const visible = new Set<HTMLElement>();
    if (this.s < n) visible.add(this.leaves[this.s].front);
    else visible.add(this.baseEl);
    if (this.mode === 'spread' && this.s > 0) visible.add(this.leaves[this.s - 1].back);
    const all: HTMLElement[] = [this.baseEl, ...this.leaves.flatMap((l) => [l.front, l.back])];
    for (const f of all) {
      const on = visible.has(f);
      f.inert = !on;
      if (on) f.removeAttribute('aria-hidden');
      else f.setAttribute('aria-hidden', 'true');
    }
  }

  private keyFromHash(): string | null {
    const key = decodeURIComponent(location.hash.replace(/^#/, ''));
    return key || null;
  }

  /* ════════════════ 表紙を少しだけ持ち上げる（ホバー） ════════════════ */

  private tease(lift: boolean): void {
    if (this.mode !== 'spread' || this.s !== 0 || this.busy || this.drag || this.reduceMotion) return;
    const cover = this.leaves[0];
    cover.tween = {
      from: cover.angle,
      to: lift ? -14 : 0,
      start: performance.now(),
      dur: lift ? 420 : 360,
      ease: easeOut,
      started: false,
      done: () => {},
    };
    this.ensureLoop();
  }

  private settleTease(): void {
    const cover = this.leaves[0];
    if (this.s === 0 && cover && cover.angle !== 0 && !cover.tween) this.tease(false);
  }

  /* ════════════════ 1 コマごとの描画 ════════════════ */

  private ensureLoop(): void {
    if (!this.raf) {
      this.lastFrame = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
  }

  private tick = (now: number): void => {
    this.raf = 0;
    const active = this.render(now, false);
    if (active) this.ensureLoop();
  };

  /** @returns まだ動いているものがあれば true */
  private render(now: number, snap: boolean): boolean {
    const dt = Math.min(64, Math.max(0, now - this.lastFrame));
    this.lastFrame = now;
    let active = false;
    const finished: Array<() => void> = [];

    // 1) 角度を進める
    for (const l of this.leaves) {
      const tw = l.tween;
      if (tw) {
        const t = (now - tw.start) / tw.dur;
        if (t < 0) {
          l.flying = false;
          active = true;
        } else {
          if (!tw.started) {
            tw.started = true;
            tw.onStart?.();
          }
          if (t >= 1) {
            l.angle = tw.to;
            l.tween = null;
            l.flying = false;
            finished.push(tw.done);
          } else {
            l.angle = tw.from + (tw.to - tw.from) * tw.ease(t);
            l.flying = true;
            active = true;
          }
        }
      } else {
        l.flying = l.dragging;
      }
      if (l.dragging) active = true;
    }

    // 2) 紙の束の厚み（右の束・左の束で、上から何枚目か）
    const step = this.mode === 'spread' ? 3.2 : 2;
    const maxDepth = this.mode === 'spread' ? 6 : 3;
    const depth = (d: number) => Math.min(d, maxDepth) * step;
    const right: Leaf[] = [];
    const left: Leaf[] = [];
    for (const l of this.leaves) {
      if (l.flying) continue;
      if (l.angle > -90) right.push(l);
      else left.push(l);
    }
    right.sort((a, b) => a.index - b.index);
    left.sort((a, b) => b.index - a.index);

    const k = snap ? 1 : 1 - Math.exp(-dt / 70);
    const approach = (cur: number, target: number) => {
      const v = cur + (target - cur) * k;
      if (Math.abs(target - v) < 0.05) return target;
      active = true;
      return v;
    };
    // 見開きでは右下（左の束は左下）にずらして厚みを出す。
    // 1 ページ表示では下にしおりが並ぶので、右にだけずらす
    const sp = this.mode === 'spread';
    const targets = new Map<Leaf, [number, number]>();
    right.forEach((l, d) => targets.set(l, [depth(d), sp ? depth(d) : 0]));
    left.forEach((l, d) => targets.set(l, [sp ? -depth(d) : 0, sp ? depth(d) : 0]));
    for (const l of this.leaves) {
      const [tx, ty] = targets.get(l) ?? [0, 0];
      l.dx = approach(l.dx, tx);
      l.dy = approach(l.dy, ty);
    }
    this.baseDx = approach(this.baseDx, depth(right.length));
    this.baseEl.style.transform = `translate(${this.baseDx.toFixed(2)}px, ${sp ? this.baseDx.toFixed(2) : 0}px)`;
    this.baseEl.style.setProperty('--dim', String(Math.min(right.length, maxDepth) * 0.03));
    this.baseEl.style.zIndex = String(100 - 2 * right.length);

    // しおりは「上から k 枚目」の紙の縁の下に差し込む。
    // 右の束が薄くなって k 枚目がないときは、いちばん下の紙（裏見返し）の縁に合わせる
    if (this.mode === 'spread') {
      const TUCK = 17; // 紙の下に隠れる根元の長さ
      this.tabs.forEach((b, i) => {
        const edge = Math.min(depth(i), this.baseDx);
        b.style.left = `${(PAGE_W * 2 + edge - TUCK).toFixed(2)}px`;
      });
    }

    // 3) 各紙に反映
    const W = this.w;
    const P = this.persp;
    let rEdge: { x: number; s: number } | null = null;
    let lEdge: { x: number; s: number } | null = null;

    for (const l of this.leaves) {
      const theta = -l.angle;
      const sin = Math.sin(theta * DEG);
      const cos = Math.cos(theta * DEG);
      const dx = l.dx.toFixed(2);
      const dy = l.dy.toFixed(2);
      let transform: string;
      if (l.atRest) {
        transform = l.angle === 0 ? `translate(${dx}px, ${dy}px)` : `translate(${dx}px, ${dy}px) scaleX(-1)`;
      } else {
        transform = `perspective(${P}px) translate3d(${dx}px, ${dy}px, 0) rotateY(${l.angle.toFixed(3)}deg)`;
      }
      l.el.style.transform = transform;

      // 重なり順：めくっている紙 ＞ 左の束 ＞ 右の束（上の紙ほど手前）。
      // しおりは右の束の「上から k 枚目」の下に挟まる（デザインと同じ）
      let z: number;
      if (l.flying) z = l.angle > -90 ? 300 - l.index : 300 + l.index;
      else if (l.angle > -90) z = 100 - 2 * right.indexOf(l);
      else z = 130 - left.indexOf(l);
      l.el.style.zIndex = String(z);

      // 1 ページ表示では、めくり終えた紙は描かない（本を中央に置くので、左にはみ出して見えてしまう）。
      // 子要素に visibility: visible を指定すると親の hidden より優先されるので、表・裏とも明示的に消す
      const gone = this.mode === 'single' && l.atRest && l.angle === -180;
      const showBack = l.angle <= -90;
      l.front.style.visibility = !gone && !showBack ? 'visible' : 'hidden';
      l.back.style.visibility = !gone && showBack ? 'visible' : 'hidden';
      l.el.style.visibility = gone ? 'hidden' : 'visible';

      const lifted = !l.atRest;
      l.el.style.setProperty('--shade', lifted ? sin.toFixed(3) : '0');
      l.el.style.setProperty('--lift', l.flying ? sin.toFixed(3) : '0');
      const d = right.indexOf(l) >= 0 ? right.indexOf(l) : left.indexOf(l);
      l.el.style.setProperty('--dim', String(d > 0 ? Math.min(d, maxDepth) * 0.035 : 0));

      if (lifted) {
        // 自由端（ページの外側の辺）が画面上のどこにあるか（遠近を簡易に反映）
        const x = (W * cos * P) / (P - W * sin);
        if (theta < 90) {
          if (!rEdge || x > rEdge.x) rEdge = { x, s: sin };
        } else if (!lEdge || x < lEdge.x) {
          lEdge = { x, s: sin };
        }
      }
    }

    // 4) めくっている紙が、下のページに落とす影
    this.paintShadow(this.shadowR, rEdge, 'r');
    this.paintShadow(this.shadowL, this.mode === 'spread' && left.length > 0 ? lEdge : null, 'l');

    finished.forEach((f) => f());
    // めくっている間は、ページの角の「折れ」を消す
    this.bookEl.classList.toggle('is-turning', this.busy || this.leaves.some((l) => l.flying || l.dragging));
    return active || this.leaves.some((l) => l.tween || l.dragging);
  }

  private paintShadow(el: HTMLDivElement, edge: { x: number; s: number } | null, side: 'r' | 'l'): void {
    if (!edge || edge.s < 0.01) {
      el.style.opacity = '0';
      return;
    }
    const width = 18 + 150 * edge.s;
    const alpha = clamp(edge.s * 4, 0, 1) * (1 - 0.45 * edge.s);
    el.style.width = `${width.toFixed(1)}px`;
    el.style.opacity = alpha.toFixed(3);
    if (side === 'r') el.style.transform = `translateX(${edge.x.toFixed(1)}px)`;
    else el.style.transform = `translateX(${(this.w + edge.x - width).toFixed(1)}px)`;
  }

  /* ════════════════ ドラッグ・スワイプ ════════════════ */

  private bookX(clientX: number): number {
    const r = this.bookEl.getBoundingClientRect();
    const fullW = this.mode === 'spread' ? PAGE_W * 2 : this.w;
    return ((clientX - r.left) * fullW) / r.width;
  }

  private beginDrag(e: PointerEvent, dir: 'next' | 'prev' | null, fromZone: boolean): void {
    if (this.busy || this.drag) return;
    if (dir === 'next' && this.s >= this.leaves.length) return;
    if (dir === 'prev' && this.s <= 0) return;
    this.drag = {
      pointerId: e.pointerId,
      leaf: null,
      dir,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastT: performance.now(),
      vx: 0,
      moved: false,
      offset: 0,
      undecided: dir === null,
      fromZone,
    };
    if (dir) this.attachLeaf(e.clientX);
    window.addEventListener('pointermove', this.onDragMove);
    window.addEventListener('pointerup', this.onDragEnd);
    window.addEventListener('pointercancel', this.onDragCancel);
  }

  private attachLeaf(clientX: number): void {
    const d = this.drag!;
    const leaf = d.dir === 'next' ? this.leaves[this.s] : this.leaves[this.s - 1];
    d.leaf = leaf;
    if (this.mode === 'spread') {
      const bx = this.bookX(clientX);
      d.offset = d.dir === 'next' ? 2 * PAGE_W - bx : -bx;
    }
  }

  private onDragMove = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    const now = performance.now();
    const ddx = e.clientX - d.lastX;
    const dtime = Math.max(1, now - d.lastT);
    d.vx = d.vx * 0.6 + (ddx / dtime) * 0.4;
    d.lastX = e.clientX;
    d.lastT = now;

    const totalX = e.clientX - d.startX;
    const totalY = e.clientY - d.startY;

    if (d.undecided) {
      if (Math.hypot(totalX, totalY) < 8) return;
      // 少し斜めでも横向きが勝っていればめくる（縦が勝っていればスクロール）
      if (Math.abs(totalX) < Math.abs(totalY)) {
        this.endDrag(); // 縦スクロールとして扱う
        return;
      }
      const dir = totalX < 0 ? 'next' : 'prev';
      if ((dir === 'next' && this.s >= this.leaves.length) || (dir === 'prev' && this.s <= 0)) {
        this.endDrag();
        return;
      }
      d.dir = dir;
      d.undecided = false;
      this.attachLeaf(d.startX);
    }
    if (!d.leaf) return;

    if (!d.moved && Math.abs(totalX) > 4) {
      d.moved = true;
      d.leaf.tween = null;
      d.leaf.dragging = true;
      document.body.classList.add('is-dragging');
      if (this.mode === 'spread' && d.dir === 'next' && this.s === 0) this.setOpen(true);
    }
    if (!d.moved) return;

    if (this.mode === 'spread') {
      const rx = this.bookX(e.clientX) - PAGE_W + d.offset;
      d.leaf.angle = -Math.acos(clamp(rx / PAGE_W, -1, 1)) / DEG;
    } else {
      // 指の動きに対して紙が早めに持ち上がるよう、幅の 6 割で全部めくれる計算にする
      const p = clamp((d.dir === 'next' ? -totalX : totalX) / (this.w * 0.6), 0, 1);
      d.leaf.angle = d.dir === 'next' ? -180 * p : -180 * (1 - p);
    }
    this.ensureLoop();
  };

  private onDragEnd = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    if (!d.moved) {
      const dir = d.dir;
      const fromZone = d.fromZone;
      this.endDrag();
      // つまんだだけ（クリック）なら 1 ページめくる
      if (fromZone && dir === 'next') this.next();
      else if (fromZone && dir === 'prev') this.prev();
      return;
    }
    this.suppressClick = true;
    setTimeout(() => (this.suppressClick = false), 0);
    const leaf = d.leaf!;
    const angle = leaf.angle;
    let complete: boolean;
    if (this.mode === 'spread') {
      complete = d.dir === 'next' ? angle < -90 || (d.vx < -0.45 && angle < -8) : angle > -90 || (d.vx > 0.45 && angle > -172);
    } else {
      const p = d.dir === 'next' ? -angle / 180 : 1 + angle / 180;
      // 1.5 割ほど（約 30px）動かすか、軽くはじけば（フリック）めくれる
      complete = p > 0.15 || (d.dir === 'next' ? d.vx < -0.2 : d.vx > 0.2);
    }
    const dir = d.dir!;
    this.endDrag();

    leaf.dragging = false;
    const to = (dir === 'next') === complete ? -180 : 0;
    const remaining = Math.abs(to - angle) / 180;
    if (complete) {
      this.s += dir === 'next' ? 1 : -1;
      this.updateChrome();
      this.sound.play(0.8);
    }
    this.busy = true;
    leaf.tween = {
      from: angle,
      to,
      start: performance.now(),
      dur: 160 + 520 * remaining,
      ease: easeOut,
      started: false,
      onStart: () => {
        if (this.mode === 'spread' && leaf.index === 0) this.setOpen(to === -180);
      },
      done: () => this.finish(),
    };
    this.ensureLoop();
  };

  private onDragCancel = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    if (d.moved && d.leaf) {
      // 中断されたら元に戻す
      const leaf = d.leaf;
      const dir = d.dir;
      this.endDrag();
      leaf.dragging = false;
      this.busy = true;
      leaf.tween = {
        from: leaf.angle,
        to: dir === 'next' ? 0 : -180,
        start: performance.now(),
        dur: 300,
        ease: easeOut,
        started: false,
        onStart: () => {
          if (this.mode === 'spread' && leaf.index === 0 && this.s === 0) this.setOpen(false);
        },
        done: () => this.finish(),
      };
      this.ensureLoop();
    } else {
      this.endDrag();
    }
  };

  private endDrag(): void {
    this.drag = null;
    document.body.classList.remove('is-dragging');
    window.removeEventListener('pointermove', this.onDragMove);
    window.removeEventListener('pointerup', this.onDragEnd);
    window.removeEventListener('pointercancel', this.onDragCancel);
  }

  /* ════════════════ イベント ════════════════ */

  private bindBook(): void {
    const book = this.bookEl;

    book.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement;
      const zone = target.closest<HTMLElement>('[data-zone]');
      if (zone) {
        e.preventDefault();
        // つまんだ角の「折れ」は、一度カーソルを外すまで出さない
        this.bookEl.querySelectorAll('.zone').forEach((z) => z.classList.add('is-suppressed'));
        this.beginDrag(e, zone.dataset.zone as 'next' | 'prev', true);
        return;
      }
      if (target.closest('a, button, input, textarea, select, label, .tabs')) return;
      if (this.mode === 'spread') {
        // 閉じた本の表紙は、どこをつまんでもめくれる
        if (this.s === 0 && target.closest('.leaf[data-leaf="0"]')) {
          e.preventDefault();
          this.beginDrag(e, 'next', true);
        }
      } else {
        this.beginDrag(e, null, false);
      }
    });

    book.querySelectorAll<HTMLElement>('.zone').forEach((z) => {
      z.addEventListener('pointerleave', () => {
        if (!this.drag) book.querySelectorAll('.zone').forEach((x) => x.classList.remove('is-suppressed'));
      });
      // キーボード（Enter / Space）で押されたとき
      z.addEventListener('click', (e) => {
        if (e.detail !== 0) return;
        if (z.dataset.zone === 'next') this.next();
        else this.prev();
      });
    });

    const cover = this.leaves[0]?.el;
    cover?.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') this.tease(true);
    });
    cover?.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse' && !this.drag && this.s === 0) this.tease(false);
    });

    this.root.querySelector('.sound-toggle')!.addEventListener('click', (e) => {
      const btn = e.currentTarget as HTMLButtonElement;
      const on = this.sound.toggle();
      btn.setAttribute('aria-pressed', String(on));
      btn.innerHTML = this.soundLabel();
    });

    // 本の外側（机）をクリックしたら閉じる（見開き表示のみ）
    this.scene.addEventListener('click', (e) => {
      if (this.mode !== 'spread' || this.s === 0 || this.suppressClick) return;
      const target = e.target as HTMLElement;
      if (target === this.scene || target === this.stage) this.goTo(0);
    });
  }

  private bindGlobal(): void {
    // [data-goto] は目次・しおり・ボタンなど、どこからでも章へ移動できる
    document.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-goto]');
      if (el) {
        e.preventDefault();
        this.goToKey(el.dataset.goto!);
        return;
      }
      const copy = (e.target as HTMLElement).closest<HTMLElement>('[data-copy]');
      if (copy) {
        void navigator.clipboard?.writeText(copy.dataset.copy!).then(() => {
          copy.textContent = 'コピーしました';
          setTimeout(() => (copy.textContent = 'コピー'), 1600);
        });
      }
    });

    document.addEventListener('submit', (e) => {
      const form = (e.target as HTMLElement).closest<HTMLFormElement>('[data-contact-form]');
      if (!form) return;
      e.preventDefault();
      this.composeMail(form);
    });

    window.addEventListener('keydown', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        this.next();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        this.prev();
      } else if (e.key === 'Escape' || e.key === 'Home') {
        this.goTo(0);
      } else if (e.key === 'End') {
        this.goTo(this.leaves.length);
      }
    });

    window.addEventListener('hashchange', () => {
      const key = this.keyFromHash() ?? 'cover';
      if (key !== (this.layout.sections[this.s] ?? 'cover')) this.goToKey(key);
    });

    let resizeTimer = 0;
    let settleTimer = 0;
    const relayout = () => {
      const mode = this.detectMode();
      if (mode !== this.mode) {
        const key = this.layout.sections[this.s] ?? 'cover';
        this.mode = mode;
        this.build(key);
      } else {
        this.measure();
      }
    };
    const onResize = () => {
      clearTimeout(resizeTimer);
      clearTimeout(settleTimer);
      resizeTimer = window.setTimeout(relayout, 120);
      // iPhone を横に倒した直後は、ツールバーの出入りで見えている高さがあとから変わるので、少し待ってもう一度測る
      settleTimer = window.setTimeout(relayout, 600);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
  }

  private composeMail(form: HTMLFormElement): void {
    const email = form.closest('.page')?.querySelector<HTMLAnchorElement>('.contact__mail')?.getAttribute('href');
    if (!email) return;
    const data = new FormData(form);
    const get = (k: string) => String(data.get(k) ?? '').trim();
    const subject = `【ポートフォリオより】${get('company') ? get('company') + ' ' : ''}${get('name') || 'お問い合わせ'}`;
    const body = [`お名前：${get('name')}`, `会社名：${get('company')}`, `メール：${get('email')}`, '', get('message')].join('\n');
    window.location.href = `${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }
}
