/** Оформление игры. Правила в обеих редакциях одни, меняются зал, герои, карты, свет, звук и тексты. */
export const EDITIONS = ['classic', 'xmas'] as const;
export type Edition = (typeof EDITIONS)[number];
const KEY = 'joker-blitz/edition';
export const isEdition = (x: unknown): x is Edition => EDITIONS.some((e) => e === x);
function read(): Edition {
  if (typeof location === 'undefined') return 'classic';
  const q = new URLSearchParams(location.search).get('edition'); if (isEdition(q)) { try { localStorage.setItem(KEY, q); } catch { /* приватный режим */ } return q; }
  try { const s = localStorage.getItem(KEY); return isEdition(s) ? s : 'classic'; } catch { return 'classic'; }
}
export const EDITION = read(), XMAS = EDITION === 'xmas';
/** Модели и текстуры редакций не держим в памяти вместе, поэтому переключение перезагружает страницу. join открывает вход в комнату. */
export function setEdition(e: Edition, join = '') { try { localStorage.setItem(KEY, e); } catch { /* приватный режим */ } const u = new URL(location.href); u.search = ''; u.searchParams.set('edition', e); if (join) u.searchParams.set('join', join); location.replace(u); }
/** значение для текущей редакции */
export const by = <T>(classic: T, xmas: T): T => (XMAS ? xmas : classic);
