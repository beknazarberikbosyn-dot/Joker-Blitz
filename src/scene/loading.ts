/**
 * Загрузка файлов сцены. Обрыв связи или сбой сервера не должен оставлять в зале чёрный стол,
 * поэтому каждый файл запрашивается, пока не придёт: сначала часто, потом раз в 15 секунд.
 */
const LANES = 8, PATIENCE = 5, STALL = 20_000;
let lanes = LANES, open = 0, total = 0; const line: (() => void)[] = [], idle: (() => void)[] = [];
let onStep: (done: number, total: number) => void = () => {};
export const watch = (f: typeof onStep) => { onStep = f; };
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const finish = () => { open--; onStep(total - open, total); if (!open) idle.splice(0).forEach((f) => f()); };
/** все начатые загрузки закончены */
export const settled = () => (open ? new Promise<void>((r) => idle.push(r)) : Promise.resolve());

async function once<T>(url: string, again: boolean, read: (b: Blob) => Promise<T>): Promise<T> {
  if (lanes) lanes--; else await new Promise<void>((r) => line.push(r));
  const c = new AbortController(); let t = setTimeout(() => c.abort(), STALL); const alive = () => { clearTimeout(t); t = setTimeout(() => c.abort(), STALL); };
  try {
    const r = await fetch(url, { signal: c.signal, cache: again ? 'reload' : 'default' }); if (!r.ok || !r.body) throw new Error(`${r.status} ${url}`); // испорченную копию из кеша второй раз не берём
    const parts: BlobPart[] = [], rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value as BlobPart); alive(); } // медленная сеть не помеха, прерываем только замершую загрузку
    return await read(new Blob(parts, { type: r.headers.get('content-type') ?? '' }));
  } finally { clearTimeout(t); const next = line.shift(); if (next) next(); else lanes++; }
}
/** forever: не сдаваться никогда (картинки); иначе после нескольких попыток вернуть ошибку (модели) */
export async function grab<T>(url: string, read: (b: Blob) => Promise<T>, forever = false): Promise<T> {
  open++; total++; onStep(total - open, total);
  try {
    for (let n = 0; ; n++) {
      try { return await once(url, n > 0, read); } catch (e) { if (!forever && n + 1 >= PATIENCE) throw e; console.warn('повторная загрузка', url, e); await wait(Math.min(15_000, 400 * 2 ** n)); }
    }
  } finally { finish(); }
}
export const picture = (b: Blob) => new Promise<HTMLImageElement>((ok, bad) => { const u = URL.createObjectURL(b), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); bad(new Error('картинка повреждена')); }; i.src = u; });
export const bytes = (b: Blob) => b.arrayBuffer();
