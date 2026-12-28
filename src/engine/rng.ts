/** mulberry32: детерминированный генератор, чтобы матч можно было воспроизвести по сиду */
export class Rng {
  constructor(private s = (Math.random() * 2 ** 32) >>> 0) {}
  next() { let t = (this.s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  int(n: number) { return Math.floor(this.next() * n); }
  range(a: number, b: number) { return a + this.next() * (b - a); }
  pick<T>(a: readonly T[]): T { return a[this.int(a.length)]!; }
  shuffle<T>(a: T[]): T[] { for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; }
  gauss(m: number, s: number) { return m + s * Math.sqrt(-2 * Math.log(1 - this.next())) * Math.cos(6.283185 * this.next()); }
  weighted<T>(a: readonly [T, number][]): T { let r = this.next() * a.reduce((s, x) => s + x[1], 0); for (const [v, w] of a) if ((r -= w) < 0) return v; return a[a.length - 1]![0]; }
}
