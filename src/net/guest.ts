import type { Command, GameEvent, Result, View } from '../engine/types';
import { EDITION } from '../edition';
import type { Emote, Skin } from '../skins';
import { PROTO, type Lobby, type Params, type Pose, type ToGuest, type ToHost, type Wire } from './protocol';

export interface GuestEvents { lobby(l: Lobby): void; start(l: Lobby, v: View): void; event(e: GameEvent, v: View): void; resync(v: View): void; emote(id: string, e: Emote): void; pose(id: string, p: Pose): void; note(text: string): void; refuse(why: string): void; link(state: 'lost' | 'back'): void; closed(why: string): void }
type GuestWire = Wire<ToHost, ToGuest>;

/** Место игрока в комнате. Последний View хранится здесь, таймеры между сообщениями досчитываются по часам. */
export class RoomGuest {
  id = ''; lobby!: Lobby; on!: GuestEvents; private wire: GuestWire | null = null; private v: View | null = null; private at = 0; private heard = 0; private dead = false; private timer = 0; private retrying = false;
  /** dial открывает новый канал к хозяину; нужен, чтобы вернуться после обрыва */
  constructor(private dial: () => Promise<GuestWire>, private token: string, private now: () => number = () => performance.now(), private retryMs = 2500, private giveUpMs = 40_000) {}
  /** входит в комнату; отказ приходит исключением с понятным текстом */
  async join(name: string, skin: Skin): Promise<Lobby> { const v = await this.hello(name, skin, false); this.timer = window.setInterval(() => this.beat(), 2000); this.v = v; return this.lobby; }
  private async hello(name: string, skin: Skin, again: boolean) {
    const w = await this.dial(); if (this.dead) { w.close(); throw new Error('closed'); }
    return new Promise<View | null>((ok, bad) => {
      const t = setTimeout(() => { w.onclose = () => {}; w.close(); bad(new Error('Комната не отвечает. Попробуй ещё раз.')); }, 12_000);
      w.onclose = () => { clearTimeout(t); bad(new Error('Связь оборвалась, не успев установиться.')); };
      w.onmsg = (m) => { if (m.t === 'deny') { clearTimeout(t); w.onclose = () => {}; w.close(); bad(Object.assign(new Error(m.why), { final: true, ed: m.ed })); } else if (m.t === 'welcome') { clearTimeout(t); this.id = m.id; this.lobby = m.lobby; this.wire = w; this.heard = this.now(); w.onmsg = (x) => this.handle(x); w.onclose = () => { if (this.wire === w) void this.lost(); }; if (m.view) this.keep(m.view); ok(m.view); } };
      w.send({ t: 'hello', v: PROTO, token: this.token, name, skin, ed: EDITION, again });
    });
  }
  private keep(v: View) { this.v = v; this.at = this.now(); }
  private handle(m: ToGuest) {
    this.heard = this.now(); if (this.dead) return;
    switch (m.t) {
      case 'lobby': this.lobby = m.lobby; this.on.lobby(m.lobby); break;
      case 'start': this.lobby = m.lobby; this.keep(m.view); this.on.start(m.lobby, m.view); break;
      case 'ev': this.keep(m.v); this.on.event(m.e, m.v); break;
      case 'sync': this.keep(m.v); break;
      case 'res': this.on.refuse(m.why); break;
      case 'note': this.on.note(m.text); break;
      case 'emote': this.on.emote(m.id, m.e); break;
      case 'pose': this.on.pose(m.id, m.p); break;
      case 'closed': this.stop(); this.on.closed(m.why); break;
    }
  }
  private beat() { if (this.retrying) return; this.wire?.send({ t: 'ping' }); if (this.now() - this.heard > 15_000) { const w = this.wire; if (w) { w.onclose = () => {}; w.close(); } void this.lost(); } }
  private async lost() {
    this.wire = null; if (this.dead || this.retrying) return; this.retrying = true; this.on.link('lost'); const until = this.now() + this.giveUpMs; let why = 'Связь с хозяином комнаты потеряна.';
    while (!this.dead && this.now() < until) {
      try { const me = this.lobby.members.find((m) => m.id === this.id), v = await this.hello(me?.name ?? '', me?.skin ?? 'king', true); this.retrying = false; this.on.link('back'); this.on.lobby(this.lobby); if (v) this.on.resync(v); return; } catch (e) { if ((e as { final?: boolean }).final) { why = (e as Error).message; break; } }
      await new Promise((r) => setTimeout(r, this.retryMs));
    }
    if (this.dead) return; this.stop(); this.on.closed(why);
  }
  send(m: ToHost) { this.wire?.send(m); }
  get online() { return !!this.wire; }
  // ---- то же, что умеет сервер в одиночной игре
  get me() { return this.id; }
  get hasView() { return !!this.v; }
  view(): View { const v = this.v!, d = this.now() - this.at; return { ...v, stageLeft: Math.max(0, v.stageLeft - d), totalLeft: Math.max(0, v.totalLeft - d), turnLeft: v.phase === 'turn' ? Math.max(0, v.turnLeft - d) : 0 }; }
  command(c: Command): Result { if (!this.wire) return { ok: false, why: 'Нет связи с комнатой' }; this.wire.send({ t: 'cmd', c }); return { ok: true }; }
  params(p: Params) { this.send({ t: 'params', p }); }
  stop() { this.dead = true; clearInterval(this.timer); }
  leave() { const w = this.wire; if (w) { w.onclose = () => {}; w.send({ t: 'bye' }); setTimeout(() => w.close(), 250); } this.wire = null; this.stop(); }
}
