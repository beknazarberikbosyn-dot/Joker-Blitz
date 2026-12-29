import { XMAS } from '../edition';
import { settings } from '../settings';

/** Рождественское оформление страницы: класс для стилей, заголовок вкладки и снег поверх меню. */
export function festive() {
  if (!XMAS) return; document.body.classList.add('xmas'); document.title = 'Joker Blitz: Christmas Edition'; document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#0b1626');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.className = 'snow'; c.setAttribute('aria-hidden', 'true'); document.getElementById('ui')!.append(c);
  const F = [...Array(90)].map(() => ({ x: Math.random(), y: Math.random(), r: 0.8 + Math.random() ** 3 * 4.4, v: 0.5 + Math.random(), p: Math.random() * 6.3 })); let last = 0, clear = true;
  const tick = (now: number) => {
    requestAnimationFrame(tick); const dt = Math.min(0.05, (now - last) / 1000); last = now; const on = !document.hidden && settings.motion && !!document.querySelector('.menu:not([hidden]), .load');
    if (!on) { if (!clear) { g.clearRect(0, 0, c.width, c.height); clear = true; } return; } clear = false; const w = innerWidth, h = innerHeight; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } g.clearRect(0, 0, w, h); g.fillStyle = '#fff';
    for (const f of F) { f.y += (dt * f.v * (26 + f.r * 13)) / h; f.x += (dt * (Math.sin(now * 0.0006 + f.p) * 16 + 10)) / w; if (f.y > 1.03) { f.y = -0.03; f.x = Math.random(); } if (f.x > 1.03) f.x = -0.03; g.globalAlpha = Math.min(0.85, 0.3 + f.r * 0.12); g.beginPath(); g.arc(f.x * w, f.y * h, f.r, 0, 6.3); g.fill(); }
  }; requestAnimationFrame(tick);
}
