import type { Game } from './game';
import type { GameEvent, View } from './engine/types';
import { createRoom, joinRoom, type Room } from './net/room';
import type { Lobby, Params, Pose } from './net/protocol';
import { Avatar, loadSkins } from './scene/avatar';
import { CAM, decodeGaze, encodeGaze, lobbyAngles, matchAngles, spot } from './scene/seats';
import { setEdition, type Edition } from './edition';
import { settings, setSetting } from './settings';
import { EMOTES, SKINS, type Emote, type Skin } from './skins';
import { clamp, esc } from './util';
import * as THREE from 'three';

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), EYE = v3(0, 1.62, 1.25);

/** Игра с друзьями: комната, персонажи за столом, их взгляды и жесты. Ход партии показывает Game, как и в дуэли. */
export class Party {
  room: Room | null = null; avatars = new Map<string, Avatar>(); scene: 'none' | 'lobby' | 'match' | 'court' = 'none'; /** места по порядку хода, первое моё */ seats: string[] = []; private skins = new Map<string, Skin>(); private spots: THREE.Vector3[] = []; private queue: [GameEvent, View][] = []; private poses = new Map<string, Pose>();
  private keys = new Set<string>(); private look = { yaw: 0, pitch: 0 }; private lookT = 0; private sent = ''; private sendT = 0; private lastEmote = 0; private fate = ''; private gen = 0;
  constructor(private g: Game) {
    g.ui.room.h = { create: (p) => this.create(p), join: (c) => this.join(c), name: (n) => { setSetting('name', n); this.guest?.send({ t: 'prof', name: n }); }, skin: (s) => { setSetting('skin', s); this.guest?.send({ t: 'prof', skin: s }); }, ready: (on) => this.guest?.send({ t: 'prof', ready: on }), params: (p) => this.guest?.params(p), start: () => this.guest?.send({ t: 'start' }), kick: (id) => this.guest?.send({ t: 'kick', id }), leave: () => void this.g.quit(), emote: (e) => this.emote(e) };
    addEventListener('keydown', (e) => { if (!this.on || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).tagName === 'INPUT') return; const em = EMOTES.find((x) => x[2] === e.code); if (em) this.emote(em[0]); });
    addEventListener('beforeunload', (e) => { if (this.room?.host && this.scene === 'match') e.preventDefault(); });
  }
  get on() { return this.scene !== 'none'; }
  get guest() { return this.room?.guest ?? null; }
  get me() { return this.guest?.id ?? ''; }
  get role(): false | 'host' | 'guest' { return !this.on ? false : this.room?.host ? 'host' : 'guest'; }

  // ------------------------------------------------------------ вход
  private create(p: Params) { return this.enter(() => createRoom(p)); }
  private join(code: string) { return this.enter(() => joinRoom(code)); }
  private async enter(open: () => Promise<Room>) {
    this.g.snd.unlock(); let r: Room | null = null;
    try {
      [, r] = await Promise.all([loadSkins().catch(() => { throw new Error('Не загрузились персонажи. Проверь интернет и попробуй ещё раз.'); }), open().then((x) => (r = x))]); const G = r.guest;
      G.on = { lobby: (l) => this.refresh(l), start: (l, v) => void this.begin(l, v), event: (e, v) => { if (this.ready) this.g.event(e, v); else this.queue.push([e, v]); }, resync: (v) => { this.queue = []; if (this.scene === 'match') this.g.restore(v); else if (v.phase !== 'over') void this.begin(G.lobby, v); }, emote: (id, e) => this.shown(id, e), pose: (id, p2) => { this.poses.set(id, p2); this.apply(id); }, note: (t) => { if (this.scene === 'lobby') this.g.ui.room.note(t); }, refuse: (w) => this.g.refused(w), link: (s) => this.g.ui.link(s === 'lost' ? 'Связь потеряна, возвращаемся за стол…' : ''), closed: (w) => this.closed(w) };
      const l = await G.join(settings.name, settings.skin); this.room = r; const u = new URL(location.href); if (u.searchParams.has('join')) { u.searchParams.delete('join'); u.searchParams.delete('edition'); history.replaceState(null, '', u); }
      const v = G.hasView ? G.view() : null; if (v && l.phase === 'match') await this.begin(l, v); else await this.toLobby();
    } catch (e) { const c = (r as Room | null)?.code, ed = (e as { ed?: Edition }).ed; (r as Room | null)?.close(); this.room = null; if (c && ed) { setEdition(ed, c); await new Promise(() => {}); } throw e; } // комната в другом оформлении: переключаемся и заходим снова
  }
  private closed(why: string) { this.g.ui.link(''); this.room?.close(); this.room = null; this.fate = why; if (this.scene !== 'court') void this.g.quit().then(() => this.g.ui.notice('Комната закрыта', why)); }
  /** полностью покинуть комнату */
  leave() { this.room?.close(); this.room = null; this.clear(); this.scene = 'none'; this.fate = ''; this.g.ui.room.hide(); this.g.ui.emotes('off'); this.g.ui.link(''); this.g.ui.offline.clear(); }
  private clear() { this.avatars.forEach((a) => a.dispose()); this.avatars.clear(); this.poses.clear(); this.spots = []; this.seats = []; this.queue = []; this.ready = false; this.keys.clear(); this.sent = ''; }

  // ------------------------------------------------------------ лобби
  async toLobby() {
    if (!this.room) { const why = this.fate; await this.g.quit(); if (why) this.g.ui.notice('Комната закрыта', why); return; }
    const g = this.g, id = ++this.gen; await g.fadeOut(); if (id !== this.gen || !this.room) return; this.clear(); g.wipe(); g.mode = 'lobby'; this.scene = 'lobby'; g.jester.root.visible = false; g.table.layout([]); void g.stage.menuLight(false); this.refresh(this.guest!.lobby); g.ui.emotes('lobby'); g.stage.light([[0.9, 3.5, 1.7], [0, 1.0, -1.85], 0.62, 1.9]); void g.stage.fade(0, 0.7);
  }
  private frame() { const tall = innerWidth < innerHeight || innerWidth < 760; this.g.rig.cut(EYE, tall ? -0.42 : -0.10, tall ? 0 : 0.23, 0.5); }
  private refresh(l: Lobby) {
    const g = this.g; g.ui.offline = new Set(l.members.filter((m) => !m.online).map((m) => m.id)); if (this.scene !== 'lobby') return; const me = this.me, order = [...l.members.filter((m) => m.id === me), ...l.members.filter((m) => m.id !== me)], ang = lobbyAngles(order.length); if (!this.avatars.size) this.frame();
    for (const [id, a] of this.avatars) { const m = order.find((x) => x.id === id); if (!m || m.skin !== a.skin) { a.dispose(); this.avatars.delete(id); if (m) g.snd.card(1); } }
    order.forEach((m, i) => { let a = this.avatars.get(m.id); const s = spot(ang[i]!); if (!a) { a = new Avatar(g.stage, g.snd, m.skin, 'sit'); this.avatars.set(m.id, a); a.place(s.pos, s.ry); if (i) { g.snd.token(); void a.act('invite'); } } else a.place(s.pos, s.ry); a.gear(order.length < 6); this.apply(m.id); });
    this.seats = order.map((m) => m.id); this.watchers(EYE); g.stage.party(ang, order.length > 3); g.stage.light([[0.9, 3.5, 1.7], [0, 1.0, -1.7], 0.5 + Math.min(0.4, order.length * 0.07), 1.9]); g.ui.room.show(l, me);
  }
  /** без дела игроки поглядывают друг на друга и на камеру */
  private watchers(eye: THREE.Vector3) { for (const [id, a] of this.avatars) a.around = () => [eye, ...[...this.avatars].filter(([k]) => k !== id).map(([, x]) => x.head())]; }

  // ------------------------------------------------------------ партия
  private ready = false;
  private async begin(l: Lobby, v: View) {
    const g = this.g, id = ++this.gen; this.ready = false; this.queue = []; g.ui.room.hide(); g.ui.emotes('off'); await g.fadeOut(0.5); if (id !== this.gen || !this.room) return; let kept = this.queue; const fresh = this.guest!.view(); if (fresh.round) { v = fresh; kept = []; } this.clear(); this.queue = kept; g.wipe(); this.scene = 'match'; g.jester.root.visible = false;
    const i = v.players.findIndex((p) => p.id === this.me), order = [...v.players.slice(i), ...v.players.slice(0, i)], foes = order.slice(1), at = matchAngles(foes.length).map((a) => spot(a)); this.seats = order.map((p) => p.id); this.spots = [CAM.clone(), ...at.map((s) => s.pos)]; this.skins = new Map(l.members.map((m) => [m.id, m.skin]));
    foes.forEach((p, k) => { if (!p.connected) return; const a = new Avatar(g.stage, g.snd, this.skins.get(p.id) ?? SKINS[SKINS.length - 1]![0]); a.place(at[k]!.pos, at[k]!.ry); a.gear(foes.length < 6); this.avatars.set(p.id, a); }); this.watchers(CAM);
    g.stage.party(matchAngles(foes.length), foes.length > 2); g.table.layout(foes.map((p, k) => ({ side: g.side(p.id), btn: at[k]!.btn, coin: at[k]!.coin }))); g.rig.sit(); g.rig.wide = g.stage.camera.aspect < 1.2 && foes.length > 1 ? 10 : foes.length > 4 ? 9 : foes.length > 2 ? 3 : 0; g.deal(this.guest!, v); g.ui.emotes('game'); this.refresh(l);
    this.ready = true; for (const [e, w] of this.queue.splice(0)) g.event(e, w); void g.stage.fade(0, 0.7);
  }
  /** по кому щёлкнули, когда выбирают цель */
  at(ndc: THREE.Vector2) { const c = this.g.stage.camera, k = c.aspect; let best = '', d = 0.16; for (const [id, a] of this.avatars) { const h = a.head(); for (const y of [0, -0.25, -0.45]) { const p = h.clone().add(v3(0, y, 0)).project(c); if (p.z > 1) continue; const q = Math.hypot((p.x - ndc.x) * k, p.y - ndc.y); if (q < d) { d = q; best = id; } } } return best; }
  bearing(id: string) { const p = this.spots[this.seats.indexOf(id)]; return p ? Math.atan2(p.x, CAM.z - p.z) : 0; }
  actor(id: string) { return this.avatars.get(id) ?? null; }
  skin(id: string): Skin { return this.skins.get(id) ?? SKINS[0]![0]; }
  gone(id: string) { this.avatars.get(id)?.dispose(); this.avatars.delete(id); }
  /** под затемнением: все, кого видно в финале */
  court(winner: string): { win: Avatar; rest: Avatar[] } {
    this.scene = 'court'; this.g.ui.emotes('off'); const mk = (id: string) => { const a = this.avatars.get(id) ?? new Avatar(this.g.stage, this.g.snd, this.skin(id)); a.setCards(0); a.control(null); a.crown(false); this.avatars.set(id, a); return a; }; const all = this.seats.filter((id) => id === winner || id === this.me || this.avatars.has(id)); return { win: mk(winner), rest: all.filter((id) => id !== winner).map(mk) };
  }

  // ------------------------------------------------------------ жесты и поза
  emote(e: Emote) { const now = performance.now(); if (!this.guest || now - this.lastEmote < 700 || (this.scene !== 'lobby' && this.scene !== 'match')) return; this.lastEmote = now; this.guest.send({ t: 'emote', e }); if (this.scene === 'lobby') this.shown(this.me, e); else { this.g.ui.emoted(e); if (e === 'laugh') this.g.snd.laugh(); else if (e === 'clap') this.g.snd.clap(); } }
  private shown(id: string, e: Emote) { this.avatars.get(id)?.emote(e); if (this.scene === 'match' && id !== this.me) { this.g.ui.bubble(id, e); const p = this.guest!.view().players.find((x) => x.id === id); if (p) this.g.ui.log(`${esc(p.name)}: ${EMOTES.find((x) => x[0] === e)![1].toLowerCase()}`); } }
  private apply(id: string) { const a = this.avatars.get(id), p = this.poses.get(id) ?? null; if (!a || this.scene === 'court') return; if (!p) { a.control(null); return; } const k = this.seats.indexOf(id); a.control({ yaw: this.scene === 'match' && k > 0 ? decodeGaze(p, k, this.spots) : p.y, pitch: p.p, lean: p.l, fwd: p.w }); }
  /** в лобби голова идёт за курсором */
  cursor(x: number, y: number) { if (this.scene !== 'lobby') return; const h = this.avatars.get(this.me)?.head().project(this.g.stage.camera); if (!h) return; this.look = { yaw: clamp(-(x - h.x) * 1.15, -1.1, 1.1), pitch: clamp((y - h.y) * 0.7, -0.55, 0.5) }; this.lookT = 3.5; }
  update(dt: number) {
    for (const a of this.avatars.values()) a.update(dt); if (!this.guest || (this.scene !== 'lobby' && this.scene !== 'match')) return;
    const h = this.g.rig.head; let p: Pose; this.lookT -= dt; const r = (x: number) => Math.round(x * 50) / 50;
    if (this.scene === 'lobby') { const lean = -h.lean, busy = this.lookT > 0 || lean || h.fwd; p = busy ? { s: 0, y: this.look.yaw, p: this.look.pitch, l: h.lean, w: h.fwd } : null; this.avatars.get(this.me)?.control(p ? { yaw: p.y, pitch: p.p, lean: p.l, fwd: p.w } : null); }
    else { const quiet = Math.abs(h.yaw) + Math.abs(h.pitch) < 0.04 && !h.lean && !h.fwd; const g = encodeGaze(h.yaw, this.seats.length - 1); p = quiet ? null : { ...g, p: h.pitch - 0.05, l: h.lean, w: h.fwd }; }
    if ((this.sendT -= dt) <= 0) { const q = p && { s: r(p.s), y: r(p.y), p: r(p.p), l: r(p.l), w: r(p.w) }, k = JSON.stringify(q); if (k !== this.sent) { this.sent = k; this.sendT = 0.09; this.guest.send({ t: 'pose', p: q }); } }
  }
}
