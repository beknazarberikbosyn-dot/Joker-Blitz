import type { DataConnection, Peer, PeerOptions } from 'peerjs';
import { RoomGuest } from './guest';
import { RoomHost } from './host';
import { makeCode, pair, type Params, type ToGuest, type ToHost, type Wire } from './protocol';

/**
 * Комнаты без своего сервера: браузеры соединяются напрямую по WebRTC, а посредник PeerJS только знакомит их по коду.
 * Свой посредник задаётся при сборке: VITE_PEER=wss://host:port/path (или ws:// для локальной проверки).
 */
const PREFIX = 'joker-blitz-v1-';
function options(): PeerOptions { const own = import.meta.env.VITE_PEER as string | undefined; if (!own) return { debug: 0 }; const u = new URL(own); return { debug: 0, host: u.hostname, port: Number(u.port) || (u.protocol === 'wss:' ? 443 : 80), path: u.pathname, secure: u.protocol === 'wss:' }; }
const TEXT: Record<string, string> = { 'peer-unavailable': 'Комнаты с таким кодом нет. Проверь код или попроси новый.', 'browser-incompatible': 'Этот браузер не умеет соединяться с другими игроками. Попробуй свежий Chrome, Firefox или Safari.', network: 'Не удалось выйти на связь. Проверь интернет и попробуй ещё раз.', 'server-error': 'Служба комнат сейчас недоступна. Попробуй чуть позже.', 'socket-error': 'Не удалось выйти на связь. Проверь интернет и попробуй ещё раз.', 'socket-closed': 'Не удалось выйти на связь. Проверь интернет и попробуй ещё раз.' };
const said = (type: string) => new Error(TEXT[type] ?? 'Не получилось соединиться. Попробуй ещё раз.');

function open(id?: string): Promise<Peer> {
  return import('peerjs').then(({ Peer }) => new Promise<Peer>((ok, bad) => {
    const p = id ? new Peer(id, options()) : new Peer(options()), t = setTimeout(() => { p.destroy(); bad(said('network')); }, 15_000);
    p.once('open', () => { clearTimeout(t); p.off('error', fail); ok(p); }); const fail = (e: { type: string }) => { clearTimeout(t); p.destroy(); bad(Object.assign(said(e.type), { type: e.type })); }; p.on('error', fail);
  }), () => { throw said('network'); });
}
function wire<O, I>(c: DataConnection): Wire<O, I> {
  let shut = false; const w: Wire<O, I> = { send: (m) => { if (c.open) c.send(m); }, close: () => { shut = true; c.close(); }, onmsg: () => {}, onclose: () => {} };
  const end = () => { if (!shut) { shut = true; w.onclose(); } }; c.on('data', (m) => { if (!shut) w.onmsg(m as I); }); c.on('close', end); c.on('error', end); c.on('iceStateChanged', (s) => { if (s === 'failed' || s === 'closed') end(); }); return w;
}
/** часы комнаты в отдельном потоке: фоновая вкладка хозяина не останавливает партию */
function clock(f: (dt: number) => void): () => void {
  let last = performance.now(); const go = () => { const t = performance.now(), d = t - last; last = t; f(d); };
  try { const url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' })), w = new Worker(url); URL.revokeObjectURL(url); w.onmessage = go; return () => w.terminate(); } catch { const i = setInterval(go, 50); return () => clearInterval(i); }
}
const token = () => { const K = 'joker-blitz/seat'; try { let t = sessionStorage.getItem(K); if (!t) sessionStorage.setItem(K, (t = crypto.randomUUID?.() ?? makeCode() + makeCode() + makeCode())); return t; } catch { return makeCode() + makeCode() + makeCode(); } };

export interface Room { code: string; guest: RoomGuest; host: RoomHost | null; close(): void }
export async function createRoom(params: Params): Promise<Room> {
  let peer!: Peer, code = ''; for (let i = 0; ; i++) { code = makeCode(); try { peer = await open(PREFIX + code); break; } catch (e) { if ((e as { type?: string }).type !== 'unavailable-id' || i > 4) throw e; } }
  const host = new RoomHost(code, params); peer.on('connection', (c) => { c.on('open', () => host.accept(wire<ToGuest, ToHost>(c))); });
  let over = false; peer.on('error', () => {}); peer.on('disconnected', () => { setTimeout(() => { if (!over && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000); }); // без посредника текущая партия продолжается, но новые игроки не войдут
  const stop = clock((d) => host.tick(d)); const guest = new RoomGuest(async () => { const [a, b] = pair<ToHost, ToGuest>(); host.accept(b); return a; }, token());
  const bye = () => host.close(); addEventListener('pagehide', bye);
  return { code, guest, host, close: () => { if (over) return; over = true; removeEventListener('pagehide', bye); host.close(); guest.stop(); stop(); setTimeout(() => peer.destroy(), 600); } };
}
export async function joinRoom(code: string): Promise<Room> {
  let peer: Peer | null = null;
  const dial = async () => { if (!peer || peer.destroyed || peer.disconnected) { peer?.destroy(); peer = await open(); } const p = peer; return new Promise<Wire<ToHost, ToGuest>>((ok, bad) => { const c = p.connect(PREFIX + code, { reliable: true, serialization: 'json' }), t = setTimeout(() => { off(); c.close(); bad(new Error('Комната найдена, но соединиться напрямую не вышло. Попробуйте другую сеть.')); }, 15_000), fail = (e: { type: string }) => { off(); bad(said(e.type)); }, off = () => { clearTimeout(t); p.off('error', fail); }; p.on('error', fail); c.once('open', () => { off(); ok(wire<ToHost, ToGuest>(c)); }); }); };
  const guest = new RoomGuest(dial, token()); const bye = () => peer?.destroy(); addEventListener('pagehide', bye);
  return { code, guest, host: null, close: () => { removeEventListener('pagehide', bye); guest.leave(); setTimeout(() => peer?.destroy(), 600); } };
}
