/**
 * 紙をめくる音。音声ファイルは使わず、Web Audio でノイズを加工して作る。
 * 初期状態はオフ（職場で開いても驚かせないように）。
 */
const STORAGE_KEY = 'book-sound';

export class PageSound {
  enabled = false;
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private lastPlay = 0;

  constructor() {
    try {
      this.enabled = localStorage.getItem(STORAGE_KEY) === 'on';
    } catch {
      /* localStorage が使えない環境では毎回オフから */
    }
  }

  toggle(): boolean {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem(STORAGE_KEY, this.enabled ? 'on' : 'off');
    } catch {
      /* 保存できなくても動作は続ける */
    }
    if (this.enabled) this.play(0.8);
    return this.enabled;
  }

  /** strength: 0〜1。連続でめくるときは小さめに */
  play(strength = 1): void {
    if (!this.enabled) return;
    const now = performance.now();
    if (now - this.lastPlay < 55) return;
    this.lastPlay = now;

    try {
      const ctx = (this.ctx ??= new AudioContext());
      if (ctx.state === 'suspended') void ctx.resume();
      const buffer = (this.noise ??= this.makeNoise(ctx));
      const t0 = ctx.currentTime;
      const dur = 0.26 + Math.random() * 0.08;

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = 0.9 + Math.random() * 0.2;

      // 紙がこすれる「サッ」：帯域を下げていく
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = 0.9;
      band.frequency.setValueAtTime(3200, t0);
      band.frequency.exponentialRampToValueAtTime(900, t0 + dur);

      const gain = ctx.createGain();
      const peak = 0.22 * strength;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(peak * 0.5, t0 + 0.03);
      gain.gain.linearRampToValueAtTime(peak, t0 + dur * 0.55);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      src.connect(band).connect(gain).connect(ctx.destination);
      src.start(t0, Math.random() * 0.5, dur + 0.05);
    } catch {
      /* 音が出せない環境では何もしない */
    }
  }

  private makeNoise(ctx: AudioContext): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * 1);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // 少しだけ低域寄りのノイズ（紙っぽさ）
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = white * 0.55 + last * 3.2;
    }
    return buf;
  }
}
