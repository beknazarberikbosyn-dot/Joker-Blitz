import { JesterBot } from '../engine/bot';
import { CONFIG } from '../engine/config';
import { MatchServer } from '../engine/match';
import type { Command } from '../engine/types';
import { EDITION, type Edition } from '../edition';
import { isEmote, isSkin, skinsOf, type Skin } from '../skins';
import { PROTO, TURNS, cleanName, type Lobby, type Member, type Params, type Pose, type ToGuest, type ToHost, type Wire } from './protocol';

type HostWire = Wire<ToGuest, ToHost>;
interface Seat extends Member { token: string; wire: HostWire | null; heard: number; lost: number }
const BOTS = ['ГАСТОН', 'ОДЕТТА', 'БАЛДУР', 'ИЗОЛЬДА', 'МАРТИН', 'УРСУЛА', 'ФОМА', 'БЕРТА'];
const XBOTS = ['ПУРГА', 'ОРЕШЕК', 'СНЕЖКА', 'ВАРЕЖКА', 'ИМБИРЬ', 'СОСУЛЬКА', 'КОРИЦА', 'ФОНАРИК'];
const num = (x: unknown, a: number, b: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : 0);

/**
 * Комната на стороне хозяина: лобби, места и сервер матча. Всем входящим сообщениям не доверяет.
 * Сам хозяин подключён таким же каналом, как и гости, поэтому правила для всех одни.
 */
export class RoomHost {
  seats: Seat[] = []; phase: Lobby['phase'] = 'lobby'; srv: MatchServer | null = null; private bots: JesterBot[] = []; private now = 0; private nextSync = 0; private n = 0; private closed = false;
  /** сколько ждать пропавшего игрока, мс */
  static GRACE = 45_000; static SILENCE = 20_000; static LAG = 300;
  constructor(readonly code: string, public params: Params, readonly edition: Edition = EDITION) { this.params = this.clean(params); }

  private get skins() { return skinsOf(this.edition); }
  private clean(p: Params): Params { return { seats: Math.round(num(p?.seats, 2, 8)) || 2, length: p?.length === 'quick' ? 'quick' : 'full', turn: (TURNS as readonly number[]).includes(p?.turn) ? p.turn : 25, bots: !!p?.bots }; }
  lobby(): Lobby { return { code: this.code, phase: this.phase, params: this.params, members: this.seats.map(({ id, name, skin, ready, host, bot, online }) => ({ id, name, skin, ready, host, bot, online })) }; }
  private all(m: ToGuest, except?: Seat) { for (const s of this.seats) if (s !== except) s.wire?.send(m); }
  private share() { this.all({ t: 'lobby', lobby: this.lobby() }); }

  accept(w: HostWire) {
    let seat: Seat | null = null; const deny = (why: string, ed?: Edition) => { w.send({ t: 'deny', why, ...(ed && { ed }) }); w.close(); };
    w.onmsg = (m) => {
      if (this.closed || !m || typeof m !== 'object') return;
      if (!seat) { if (m.t !== 'hello') return; if (m.v === PROTO && m.ed !== this.edition) { deny(this.edition === 'xmas' ? 'Эта комната в рождественском оформлении.' : 'Эта комната в классическом оформлении.', this.edition); return; } const r = this.join(m, w); if (typeof r === 'string') deny(r); else seat = r; return; }
      if (seat.wire !== w) return; seat.heard = this.now; this.handle(seat, m);
    };
    w.onclose = () => { if (seat && seat.wire === w) this.drop(seat); };
  }
  private join(m: Extract<ToHost, { t: 'hello' }>, w: HostWire): Seat | string {
    if (m.v !== PROTO) return 'У вас разные версии игры. Обновите страницу и попробуйте снова.';
    const token = String(m.token ?? '').slice(0, 64), back = token ? this.seats.find((s) => s.token === token && !s.bot) : undefined;
    if (back && (m.again || !back.wire) && (this.phase === 'lobby' || this.srv?.get(back.id)?.connected)) { const old = back.wire; back.wire = w; back.online = true; back.heard = this.now; if (old) { old.onclose = () => {}; old.close(); } w.send({ t: 'welcome', id: back.id, lobby: this.lobby(), view: this.phase === 'match' ? this.srv!.view(back.id) : null }); this.share(); return back; }
    if (this.phase === 'match') return 'Партия уже идёт. Дождись следующей или попроси хозяина начать заново.';
    if (this.seats.length >= this.params.seats) return 'За столом нет свободных мест.';
    let name = cleanName(m.name) || 'ГОСТЬ'; if (this.taken(name)) { const base = [...name].slice(0, CONFIG.nicknameMax - 1).join(''); for (let i = 2; this.taken(name); i++) name = base + i; }
    const used = new Set(this.seats.map((s) => s.skin)), want: Skin = isSkin(m.skin, this.edition) ? m.skin : this.skins[0]![0], skin = used.has(want) ? this.skins.find(([k]) => !used.has(k))?.[0] ?? want : want;
    const s: Seat = { id: 'p' + ++this.n, name, skin, ready: false, host: !this.seats.length, bot: false, online: true, token: back ? '' : token, wire: w, heard: this.now, lost: 0 }; this.seats.push(s); w.send({ t: 'welcome', id: s.id, lobby: this.lobby(), view: null }); this.share(); return s;
  }
  private taken(name: string, but?: Seat) { return this.seats.some((s) => s !== but && s.name === name); }
  private handle(s: Seat, m: ToHost) {
    switch (m.t) {
      case 'prof': {
        if (this.phase !== 'lobby') return;
        if (m.name !== undefined) { const n = cleanName(m.name); if (!n) s.wire!.send({ t: 'note', text: 'Впиши от 1 до 8 букв или цифр' }); else if (this.taken(n, s)) s.wire!.send({ t: 'note', text: `Никнейм ${n} уже занят` }); else s.name = n; }
        if (isSkin(m.skin, this.edition)) s.skin = m.skin; if (typeof m.ready === 'boolean') s.ready = m.ready; this.share(); return;
      }
      case 'params': if (s.host && this.phase === 'lobby') { this.params = this.clean(m.p); this.params.seats = Math.max(this.params.seats, this.seats.length); this.share(); } return;
      case 'start': if (s.host) { const why = this.start(); if (why) s.wire!.send({ t: 'note', text: why }); } return;
      case 'kick': { const x = this.seats.find((q) => q.id === m.id); if (s.host && x && !x.host && this.phase === 'lobby') { x.wire?.send({ t: 'closed', why: 'Хозяин комнаты освободил твоё место.' }); this.remove(x); } return; }
      case 'cmd': { if (!this.srv || this.phase !== 'match') return; const c = m.c as Command | undefined; if (!c || typeof c.c !== 'string') return; if (c.c === 'leave') { this.drop(s, true); return; } if (c.c === 'react') { this.srv.send(s.id, { c: 'react', ms: typeof c.ms === 'number' && Number.isFinite(c.ms) ? c.ms : undefined }); return; } const r = this.srv.send(s.id, c); if (r && !r.ok) s.wire?.send({ t: 'res', why: r.why }); return; }
      case 'emote': if (isEmote(m.e)) this.all({ t: 'emote', id: s.id, e: m.e }, s); return;
      case 'pose': { const p = m.p as Pose; this.all({ t: 'pose', id: s.id, p: p && typeof p === 'object' ? { s: num(p.s, 0, 7), y: num(p.y, -2, 2), p: num(p.p, -1, 1), l: num(p.l, -1, 1), w: num(p.w, -1, 1) } : null }, s); return; }
      case 'bye': this.drop(s, true); return;
    }
  }
  /** игрок пропал: в матче ждём возвращения, в лобби сразу освобождаем место */
  private drop(s: Seat, forever = false) {
    if (!this.seats.includes(s)) return; const w = s.wire; s.wire = null; s.online = false; s.lost = this.now; if (w) { w.onclose = () => {}; w.close(); }
    if (this.phase === 'lobby') { this.remove(s); return; } if (forever) { this.quit(s); return; } this.share();
  }
  private quit(s: Seat) { s.token = ''; s.online = false; s.lost = Infinity; this.srv?.send(s.id, { c: 'leave' }); this.share(); }
  private remove(s: Seat) { this.seats = this.seats.filter((x) => x !== s); const w = s.wire; s.wire = null; if (w) { w.onclose = () => {}; w.close(); } this.share(); }

  /** возвращает причину отказа или пустую строку */
  start(): string {
    if (this.phase === 'match') return 'Партия уже идёт'; const people = this.seats.length, free = this.params.seats - people; if (people + (this.params.bots ? free : 0) < 2) return 'Нужен хотя бы ещё один игрок';
    const wait = this.seats.filter((s) => !s.ready && !s.host); if (wait.length) return `Ещё не готовы: ${wait.map((s) => s.name).join(', ')}`;
    if (this.params.bots) for (let i = 0; i < free; i++) { const used = new Set(this.seats.map((s) => s.skin)); this.seats.push({ id: 'p' + ++this.n, name: (this.edition === 'xmas' ? XBOTS : BOTS).find((b) => !this.taken(b))!, skin: this.skins.find(([k]) => !used.has(k))?.[0] ?? this.skins[this.n % this.skins.length]![0], ready: true, host: false, bot: true, online: true, token: '', wire: null, heard: 0, lost: 0 }); }
    this.phase = 'match'; const srv = (this.srv = new MatchServer(this.seats.map((s) => ({ id: s.id, name: s.name, bot: s.bot })), { length: this.params.length, turnMs: this.params.turn * 1000, lag: this.seats.filter((s) => !s.bot).length > 1 ? RoomHost.LAG : 0 }));
    this.bots = this.seats.filter((s) => s.bot).map((s) => new JesterBot(srv, s.id, 'normal')); const lobby = this.lobby();
    for (const s of this.seats) { if (s.bot) continue; srv.on(s.id, (e, v) => s.wire?.send({ t: 'ev', e, v })); s.wire?.send({ t: 'start', lobby, view: srv.view(s.id) }); }
    this.startAt = this.now + 1600; return ''; // время на затемнение и рассадку у всех
  }
  private startAt = 0;
  tick(dt: number) {
    if (this.closed) return; this.now += dt; const srv = this.srv;
    for (const s of [...this.seats]) { if (s.bot) continue; if (s.wire && this.now - s.heard > RoomHost.SILENCE) this.drop(s); else if (!s.wire && this.phase === 'match' && this.now - s.lost > RoomHost.GRACE) this.quit(s); }
    if (srv && this.phase === 'match') {
      if (this.startAt) { if (this.now >= this.startAt) { this.startAt = 0; srv.start(); } }
      else { for (let left = Math.min(dt, 4000); left > 0; left -= 50) { srv.tick(Math.min(50, left)); for (const b of this.bots) b.tick(); } }
      if (srv.phase === 'over') this.finish();
    }
    if (this.now >= this.nextSync) { this.nextSync = this.now + 1000; for (const s of this.seats) s.wire?.send(srv && this.phase === 'match' ? { t: 'sync', v: srv.view(s.id) } : { t: 'ping' }); }
  }
  private finish() { this.phase = 'lobby'; this.srv = null; this.bots = []; this.seats = this.seats.filter((s) => !s.bot && s.wire); for (const s of this.seats) s.ready = false; this.share(); }
  close(why = 'Хозяин закрыл комнату.') { if (this.closed) return; this.all({ t: 'closed', why }); this.closed = true; for (const s of this.seats) { if (s.wire) { s.wire.onclose = () => {}; const w = s.wire; setTimeout(() => w.close(), 300); } } }
}
