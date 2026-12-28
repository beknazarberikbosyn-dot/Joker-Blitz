export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = {
  io: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  out: (t: number) => 1 - (1 - t) ** 3,
  in: (t: number) => t * t * t,
  sine: (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t),
  back: (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2,
  lin: (t: number) => t,
  bounce: (t: number) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; },
};
type Tw = { t: number; d: number; delay: number; f: (k: number) => void; e: (t: number) => number; done: () => void; key?: unknown };
/** Все анимации сцены идут через этот планировщик и поэтому останавливаются вместе с паузой. */
export class Tweens {
  private list: Tw[] = [];
  /** f получает 0..1 после easing; одинаковый key отменяет предыдущий твин */
  run(d: number, f: (k: number) => void, e: (t: number) => number = ease.io, delay = 0, key?: unknown): Promise<void> {
    if (key !== undefined) this.kill(key);
    return new Promise((done) => this.list.push({ t: 0, d: Math.max(d, 1e-3), delay, f, e, done, key }));
  }
  wait(d: number) { return this.run(d, () => {}); }
  kill(key: unknown) { this.list = this.list.filter((x) => (x.key === key ? (x.done(), false) : true)); }
  clear() { this.list = []; }
  update(dt: number) {
    for (const x of [...this.list]) {
      if (x.delay > 0) { x.delay -= dt; continue; }
      x.t += dt; const k = Math.min(1, x.t / x.d); x.f(x.e(k));
      if (k >= 1) { const i = this.list.indexOf(x); if (i >= 0) this.list.splice(i, 1); x.done(); }
    }
  }
}
export const tw = new Tweens();
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!;
