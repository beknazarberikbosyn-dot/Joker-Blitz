import * as THREE from 'three';
import { Sound } from './audio/audio';
import { JesterBot } from './engine/bot';
import { cardName, isJoker, itemById, QUESTS } from './engine/cards';
import { CONFIG } from './engine/config';
import { MatchServer } from './engine/match';
import { priceOf, shopCheck } from './engine/shop';
import { needsTarget } from './engine/cards';
import type { Card, Command, GameEvent, ItemId, PublicPlayer, Result, View } from './engine/types';
import { Party } from './party';
import { Avatar, loadSkins, type Actor } from './scene/avatar';
import { CardMesh, preloadFaces } from './scene/cards';
import { JokerSlot, RoyalDrum } from './scene/drums';
import { Finale } from './scene/finale';
import { Hand } from './scene/hand';
import { Jester } from './scene/jester';
import { Rig } from './scene/rig';
import { JESTER_POS, Stage, TABLE_Y } from './scene/stage';
import { DECK, TableTop, type Side } from './scene/table';
import { by } from './edition';
import { onSettings, settings } from './settings';
import { pages } from './ui/doodles';
import { ICON } from './ui/icons';
import { UI } from './ui/ui';
import { clamp, ease, esc, pick, tw } from './util';

const SOLO = 'me', FOE = 'jester';
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** откуда приходит партия: сервер в этой же вкладке или комната по сети */
export interface Link { me: string; view(): View; command(c: Command): Result }
const QUIPS_CLASSIC = {
  hit: ['Ай! Это были мои монеты!', 'Запомню. У меня хорошая память на обиды.', 'Щипок? Я ждал удара.'],
  gain: ['Звенят, родимые!', 'Казна любит шутов.', 'Монетка к монетке…'],
  raid: ['Твой кошелёк слишком тяжёлый, помогаю.', 'Не смотри так, это всего лишь карта.', 'Оп! И монет меньше.'],
  joker: ['А вот и моя родня!', 'Ну что, проверим твои пальцы?', 'Обожаю этот момент!'],
  first: ['Ха! Слишком медленно!', 'Моргнул? Проиграл.', 'Мои колокольчики быстрее твоих рук.'],
  late: ['Невозможно! Кнопка скользкая!', 'Ладно, крути свои барабаны.', 'Быстрый… Подозрительно быстрый.'],
  slotBad: ['Ха-ха! Сто монет ветру!', 'Барабаны сегодня честные. К сожалению для тебя.'],
  slotGood: ['Везение дурака!', 'Хм. Барабаны тебя полюбили.'],
  crownMe: ['Мой король… пока что.', 'Тяжела? Скоро полегчает.'],
  crownFoe: ['Кланяйся королю шутов!', 'Она мне идёт, правда?'],
  think: ['Так-так-так…', 'Дай подумать… Уже подумал.', 'Смотри внимательно.'],
  shield: ['Щит? Как скучно.', 'Спрятался, значит.'],
};

const QUIPS: typeof QUIPS_CLASSIC = by(QUIPS_CLASSIC, {
  hit: ['Ай! Это были деньги на подарки!', 'Уголёк тебе в носок, а не подарок!', 'Снежком и то не так больно.'],
  gain: ['Звенят, как бубенцы!', 'Как раз на имбирный пряник.', 'Дед Мороз, спасибо!'],
  raid: ['Это я на гирлянды беру.', 'Рождество время делиться. Вот и поделись.', 'Оп! И в мой мешок.'],
  joker: ['А вот и моя родня из-под ёлки!', 'Пальцы не замёрзли?', 'Лучший подарок за вечер!'],
  first: ['Ха! Ты примёрз к стулу?', 'Моргнул? Подарок мой.', 'Мои бубенцы быстрее твоих варежек.'],
  late: ['Невозможно! Кнопка обледенела!', 'Ладно, крути свои барабаны.', 'Быстрый… Какао перепил?'],
  slotBad: ['Ха-ха! Сто монет в метель!', 'Барабаны сегодня честные. Прямо как эльфы.'],
  slotGood: ['Рождественское чудо, не иначе!', 'Хм. Кто-то хорошо вёл себя весь год.'],
  crownMe: ['Мой король… до боя курантов.', 'Тяжела? Скоро полегчает.'],
  crownFoe: ['Кланяйся королю рождественской ночи!', 'К моим бубенцам идёт, правда?'],
  think: ['Так-так-так…', 'Дай подумать… Уже подумал.', 'Слышишь? Метель шепчет мне твои карты.'],
  shield: ['Спрятался в сугроб?', 'Щит? Как скучно.'],
});

/** Связывает сервер правил, 3D-сцену, звук и интерфейс. Сцена реагирует на события, сама ничего не решает. */
export class Game {
  stage: Stage; snd = new Sound(); ui: UI; rig!: Rig; table!: TableTop; hand!: Hand; jester!: Jester; party!: Party; finale!: Finale; slot!: JokerSlot; drum!: RoyalDrum;
  link: Link | null = null; srv: MatchServer | null = null; bot: JesterBot | null = null; paused = false; /** автотесты двигают время сами */ manual = false; mode: 'load' | 'menu' | 'intro' | 'lobby' | 'play' | 'over' = 'load';
  private clock = 0; private cue = 0; private seq = 0; private shown = 0; private liveT = 0; private last = 0; private ndc = new THREE.Vector2(9, 9); private ray = new THREE.Raycaster(); private react: 'off' | 'wait' | 'go' | 'done' = 'off'; private quipT = 0; private quality = settings.quality; private overHot = false; private touch = false; private openAt = 0; private drag: { x: number; y: number; far: boolean } | null = null; private keys = new Set<string>(); private hero: Avatar | null = null;
  constructor(private canvas: HTMLCanvasElement) { this.stage = new Stage(canvas); this.ui = new UI(this.snd); }

  private get me() { return this.link?.me ?? SOLO; }
  private get online() { return this.party.on; }
  side(id: string): Side { if (id === this.me) return 'me'; const i = this.online ? this.party.seats.indexOf(id) : 1; return i === 1 ? 'foe' : 'p' + i; }
  /** кто сидит на этом месте; у себя самого и у вышедшего никого нет */
  private actor(id: string): Actor | null { return id === this.me ? null : this.online ? this.party.actor(id) : this.jester; }
  private foes(): Actor[] { return this.online ? [...this.party.avatars.values()] : [this.jester]; }
  private who(v: View, id: string): PublicPlayer { return v.players.find((p) => p.id === id)!; }
  private eyes(id: string) { return this.actor(id)?.headTop() ?? this.rig.seat.position.clone(); }
  // ------------------------------------------------------------ загрузка и меню
  async boot() {
    try { await Promise.all([this.stage.load((k) => this.ui.progress(k)), document.fonts.load('800 100px "Alegreya SC"', 'ДЖОКЕР JESTER'), document.fonts.load('400 24px Neucha', 'Ход')]); } catch (e) { console.error(e); document.querySelector('.load p')!.textContent = by('Не удалось загрузить тронный зал. Обнови страницу.', 'Не удалось загрузить дом Санты. Обнови страницу.'); return; }
    preloadFaces(); this.rig = new Rig(this.stage); this.table = new TableTop(this.stage, this.snd); this.hand = new Hand(this.stage, this.snd); this.jester = new Jester(this.stage, this.snd); this.slot = new JokerSlot(this.stage, this.snd); this.drum = new RoyalDrum(this.stage, this.snd); this.finale = new Finale(this.stage, this.rig); this.party = new Party(this); this.hand.place(this.rig.seat);
    this.table.menuCards(); void this.stage.menuLight(true); this.input(); this.ui.onMenu(() => void this.begin()); this.mode = 'menu';
    this.ui.h = { draw: () => this.cmd({ c: 'draw' }), play: () => this.play(), party: () => this.party.role, emote: (e) => this.party.emote(e), discard: () => { const c = this.hand.selected?.card; if (c) this.cmd({ c: 'discard', card: c.id }); }, pass: () => this.cmd({ c: 'pass' }), react: () => this.hit(), royal: () => this.royal(), buy: (id) => this.buy(id), canBuy: (id) => { const v = this.link!.view(); return v.turn !== v.me || v.phase !== 'turn' ? { ok: false, why: 'Сейчас не твой ход' } : shopCheck(v, id); }, coins: () => this.who(this.link!.view(), this.me).coins, price: (id) => priceOf(this.who(this.link!.view(), this.me).fx, id), shopToggled: (on) => { if (this.mode === 'play' && this.react === 'off') void this.rig.look(on ? 0.10 : 0, on ? -0.03 : 0, on ? -3 : 0, 0.8); }, pause: (on) => { this.paused = on && this.mode !== 'menu' && !this.online; }, quit: () => void this.quit() };
    onSettings(() => { if (settings.quality !== this.quality) { this.quality = settings.quality; this.stage.resize(); } if (this.bot) this.bot.level = settings.level; });
    this.last = performance.now(); const loop = (t: number) => { const dt = Math.min(0.1, (t - this.last) / 1000); this.last = t; if (!this.manual) { this.step(dt); this.stage.render(dt); } requestAnimationFrame(loop); };
    this.step(0.016); this.stage.render(0.016); requestAnimationFrame((t) => { this.last = t; loop(t); }); this.ui.loaded(); this.ui.menu(true); const code = new URLSearchParams(location.search).get('join'); if (code) this.ui.room.join(code);
  }
  /** один шаг логики и анимации, без рендера */
  step(dt: number) {
    if (!this.paused) { this.clock += dt; if (this.srv && this.mode === 'play') { this.srv.tick(dt * 1000); this.bot?.tick(); } tw.update(dt); }
    this.table.update(dt); this.hand.update(dt); if (this.jester.root.visible) this.jester.update(dt); this.hero?.update(dt); this.steer(dt); this.party.update(dt); this.finale.update(dt); this.drum.update(dt); this.rig.update(dt);
    if (this.mode === 'play') this.overlay(dt); else if (this.mode === 'intro') this.ui.cloudAt(this.jester.mouth().project(this.stage.camera));
  }
  private overlay(dt: number) {
    const cam = this.stage.camera, link = this.link!, v = link.view(), me = v.me; if ((this.liveT -= dt) <= 0) { this.liveT = 0.08; this.ui.live(v, this.hand.selected?.card ?? null); }
    if (this.online) this.ui.foesAt([...this.party.avatars].map(([id, a]) => ({ id, p: a.headTop().add(v3(0, id === this.king ? 0.24 : 0.13, 0)).project(cam) }))); else { this.ui.foeAt(JESTER_POS.clone().add(v3(0.95, 0.62, 0)).project(cam)); this.ui.quipAt(this.jester.mouth().add(v3(0.30, 0.02, 0)).project(cam)); } this.ui.reactAt(this.react === 'off' ? null : this.table.buttonPos('me').project(cam), this.react === 'off' ? 'wait' : this.react);
    const c = this.hand.enabled && this.react === 'off' && !this.ui.aiming ? this.hand.selected ?? this.hand.hover : null; this.ui.tip(c?.card ?? null, c ? this.hand.tip(c) : undefined, { sel: c === this.hand.selected, full: this.who(v, me).cards >= CONFIG.handLimit, mine: v.phase === 'turn' && v.turn === me, stage: v.stage });
  }

  // ------------------------------------------------------------ вступление
  private async begin() {
    if (this.mode !== 'menu') return; this.mode = 'intro'; this.snd.unlock(); this.ui.menu(false); this.jester.look(v3(0, 3, 0), 6); void this.table.gather(); void this.stage.menuLight(false, 3); void tw.wait(2.6).then(() => this.table.match(true)); await tw.wait(0.5); await this.rig.flyToSeat();
    this.jester.look(this.rig.seat.position, 6); this.ui.speech(true); void this.jester.act('invite'); this.say(by('А, свежая кровь за королевским столом! Я Джестер. Как мне тебя объявить?', 'О, гость с мороза! Санта пустил меня погреться, а я расставил карты. Я Джестер. Как мне тебя объявить?')); this.ui.askName((name) => void this.tutorial(name));
  }
  private say(text: string) { const d = this.ui.type(text); this.snd.babble(d); this.jester.speaking = d; this.jester.setLoop('talk'); }
  private async tutorial(name: string) {
    if (settings.tutorial) {
      void this.rig.look(-0.17, 0.06, -5, 1.2);
      const P = pages(name); await new Promise<void>((done) => { let i = 0; const show = () => { const p = P[i]!; this.ui.cloud(p); this.say(p.text); if (p.act) void this.jester.act(p.act, 0.3); this.jester.mood(i % 3 === 1 ? 'evil' : 'grin', 2.5); this.jester.look(this.rig.seat.position, 5); this.ui.nav(i, P.length, (a) => { if (a === 'skip' || (a === 'next' && i === P.length - 1)) { done(); return; } i += a === 'back' ? -1 : 1; this.snd.card(0.6); show(); }); }; show(); });
    }
    this.jester.speaking = 0; this.jester.setLoop('watch'); this.ui.speech(false); void this.jester.act('point'); this.jester.look(v3(0, 2.6, -5.6), 5); void this.rig.look(0, 0.24, -3, 1.4); await this.drum.intro(); await tw.wait(0.9); void this.rig.look(0, 0, 0, 2.2); await this.drum.sink(); this.startMatch(name);
  }
  private startMatch(name: string) {
    void loadSkins().catch(() => {}); this.srv = new MatchServer([{ id: SOLO, name }, { id: FOE, name: 'JESTER', bot: true }], { length: settings.length, seed: Math.floor(Math.random() * 2 ** 31) }); this.bot = new JesterBot(this.srv, FOE, settings.level); const srv = this.srv; srv.on(SOLO, (e, v) => this.event(e, v)); this.deal({ me: SOLO, view: () => srv.view(SOLO), command: (c) => srv.send(SOLO, c) }, srv.view(SOLO)); srv.start();
  }
  /** стол готов к партии: дальше сцену ведут события */
  deal(link: Link, v: View) {
    this.link = link; this.king = ''; this.cue = this.clock; this.seq = this.shown = 0; this.mode = 'play'; this.react = 'off'; this.hand.enabled = true; this.hand.dim(false); this.ui.hud(true); this.table.match(true); if (v.round || v.phase !== 'deal') this.restore(v); else for (const p of v.players) if (p.connected) this.table.setCoins(this.side(p.id), CONFIG.coinsStart);
  }
  private king = '';
  /** собрать сцену по одному снимку: после обрыва связи или возвращения из фоновой вкладки */
  restore(v: View) {
    tw.clear(); this.stage.level0(); this.cue = this.clock; this.shown = this.seq; this.slot.reset(); this.drum.reset(); this.react = 'off'; this.table.arm(false); this.hand.clear(); for (const c of this.who(v, v.me).hand ?? []) this.hand.put(c); this.table.restore(v.discard, v.deck); this.table.unshrink();
    this.king = ''; for (const p of v.players) { const a = this.actor(p.id); if (!p.connected) { if (a) this.party.gone(p.id); this.table.vacate(this.side(p.id)); continue; } if (a instanceof Avatar) { a.setCards(p.cards); a.crown(p.king); } this.table.setCoins(this.side(p.id), p.coins); if (p.king) { this.king = p.id; this.table.setCrown(this.crownSpot(p.id, 'slot')); } }
    this.ui.update(v); this.snd.setTension(v.stage === 3 ? 1 : v.stage === 2 ? 0.4 : 0); void this.rig.look(0, 0, 0, 0.01); void this.stage.mood(v.stage === 3 ? 'finale' : 'normal', 0.01); this.hand.dim(false); this.hand.enabled = true;
    if (v.stage === 3 && v.phase !== 'drum') void this.drum.rise(v.players.filter((p) => p.connected).map((p) => p.name.toUpperCase())); if (v.phase === 'arming') this.react = 'wait'; if (v.phase === 'reaction') { this.react = 'go'; this.openAt = performance.now(); this.table.arm(true); } if (v.phase === 'over') { const w = v.players.find((p) => p.king); if (w) this.finish(w.id, v); }
  }
  wipe() { tw.clear(); this.stage.level0(); this.finale.leave(); this.hero?.dispose(); this.hero = null; this.link = null; this.srv = null; this.king = ''; this.rig.wide = 0; this.jester.root.visible = true; this.bot = null; this.react = 'off'; this.paused = false; this.ui.hud(false); this.ui.speech(false); this.hand.clear(); this.jester.reset(); this.slot.reset(); this.drum.reset(); this.table.reset(); this.table.layout(null); this.table.match(false); this.stage.duel(); this.rig.reset(); this.snd.setTension(0); void this.stage.mood('normal', 0.01); }
  async fadeOut(d = 0.6) { if (this.mode === 'menu') this.ui.menu(false); if (this.mode !== 'lobby') this.mode = 'over'; this.srv = null; this.ui.close(); this.ui.hud(false); this.ui.speech(false); await this.stage.fade(1, d); }
  async quit() {
    this.mode = 'over'; this.srv = null; this.ui.room.hide(); this.ui.emotes('off'); this.ui.hud(false); this.ui.speech(false); await this.stage.fade(1, 0.6); this.party.leave(); this.wipe(); this.rig.menu(); this.table.menuCards(); void this.stage.menuLight(true); await this.stage.fade(0, 0.7); this.mode = 'menu'; this.ui.menu(true);
  }
  private async again(name: string) { this.mode = 'over'; await this.stage.fade(1, 0.5); this.wipe(); this.rig.sit(); this.startMatch(name); void this.stage.fade(0, 0.6); }

  // ------------------------------------------------------------ ввод
  private cmd(c: Command): boolean { if (!this.link || this.mode !== 'play' || this.paused) return false; const r = this.link.command(c); if (!r.ok) { this.ui.toast(r.why, 'bad', 1700); return false; } return true; }
  /** отказ, пришедший по сети с опозданием */
  refused(why: string) { if (this.mode === 'play' && this.react === 'off') this.ui.toast(why, 'bad', 1700); }
  private myTurn() { const v = this.link?.view(); return !!v && v.phase === 'turn' && v.turn === v.me; }
  /** в дуэли цель одна; за большим столом спрашиваем, на кого действует карта */
  private aim(title: string, go: (target: string) => void) {
    const v = this.link?.view(); if (!v || this.mode !== 'play') return; const list = v.players.filter((p) => p.id !== v.me && p.connected); if (list.length < 2 || !this.myTurn()) { if (list[0]) go(list[0].id); return; }
    this.ui.shop(false); this.ui.aim(title, list.map((p) => ({ id: p.id, name: p.name, note: `${p.king ? 'король, ' : ''}${p.coins} монет, карт: ${p.cards}` })), (id) => { if (id) go(id); });
  }
  private play() {
    const c = this.hand.selected?.card; if (!c) { this.ui.toast('Сначала выбери карту', 'info', 1400); return; } if (isJoker(c)) { this.cmd({ c: 'joker', card: c.id }); return; }
    if (needsTarget(c)) this.aim(`${cardName(c)}: против кого?`, (target) => this.cmd({ c: 'play', card: c.id, target })); else this.cmd({ c: 'play', card: c.id });
  }
  private buy(id: ItemId) { const it = itemById(id); if (it.target) this.aim(`${it.name}: против кого?`, (target) => { if (this.cmd({ c: 'buy', item: id, target })) this.ui.shop(false); }); else if (this.cmd({ c: 'buy', item: id })) this.ui.shop(false); }
  private royal() { const v = this.link?.view(); if (v && this.who(v, v.me).royalReady) this.aim('Кто пропустит ход?', (target) => this.cmd({ c: 'royal', target })); }
  private hit() { if (this.react === 'off' || this.react === 'done' || !this.link) return; const go = this.react === 'go', r = this.link.command(this.online ? { c: 'react', ms: go ? performance.now() - this.openAt : -1 } : { c: 'react' }); if (r.ok && go) this.react = 'done'; }
  /** голова и корпус: клавиши поверх перетаскивания */
  private steer(dt: number) {
    const k = this.keys, h = this.rig.head, on = (this.mode === 'play' || this.mode === 'lobby') && !this.ui.modalOpen && !this.paused; const ax = (a: string, b: string) => (on ? Number(k.has(a)) - Number(k.has(b)) : 0);
    h.lean = ax('KeyD', 'KeyA'); h.fwd = ax('KeyW', 'KeyS'); if (this.mode === 'play') { h.yaw = clamp(h.yaw + ax('KeyE', 'KeyQ') * dt * 1.7, -1.35, 1.35); } else if (this.mode === 'over') this.rig.center();
  }
  private at(e: PointerEvent) { this.touch = e.pointerType === 'touch'; this.ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); }
  private hot(): 'deck' | 'cart' | 'button' | null { this.ray.setFromCamera(this.ndc, this.stage.camera); const near = (p: THREE.Vector3, r: number) => this.ray.ray.distanceToPoint(p) < r; if (near(this.table.buttonPos('me'), 0.08)) return 'button'; if (near(DECK.clone().add(v3(0, 0.03, 0)), 0.075)) return 'deck'; if (near(this.table.cart.position.clone().add(v3(0, 0.12, 0)), 0.15)) return 'cart'; return null; }
  private input() {
    const c = this.canvas;
    c.addEventListener('pointermove', (e) => { this.at(e); if (this.mode === 'lobby') this.party.cursor(this.ndc.x, this.ndc.y); if (this.drag && this.mode === 'play') { const d = this.drag, h = this.rig.head, dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.far && Math.abs(dx) + Math.abs(dy) < 6) return; d.far = true; d.x = e.clientX; d.y = e.clientY; const k = 1.5 / Math.max(500, innerHeight); h.yaw = clamp(h.yaw - dx * k, -1.35, 1.35); h.pitch = clamp(h.pitch + dy * k, -0.5, 0.6); c.style.cursor = 'grabbing'; return; } if (this.mode !== 'play' || this.paused || this.touch) return; const h = this.hand.pick(this.ndc); this.hand.setHover(h); const hot = !h && this.hot(); this.overHot = !!hot; c.style.cursor = h || this.overHot ? 'pointer' : ''; });
    c.addEventListener('pointerleave', () => this.hand?.setHover(null)); for (const t of ['pointerup', 'pointercancel'] as const) window.addEventListener(t, () => { if (this.drag) { this.drag = null; c.style.cursor = ''; } }); c.addEventListener('dblclick', () => { if (this.mode === 'play' && !this.hand.pick(this.ndc) && !this.hot()) this.rig.center(); }); window.addEventListener('keyup', (e) => this.keys.delete(e.code)); window.addEventListener('blur', () => this.keys.clear());
    c.addEventListener('pointerdown', (e) => { this.at(e); if (this.mode === 'lobby') this.party.cursor(this.ndc.x, this.ndc.y); if (this.mode !== 'play' || this.paused) return; if (this.ui.aiming) { const id = this.party.at(this.ndc); if (id) { this.ui.aimDone(id); return; } } const h = this.hand.pick(this.ndc); if (h && this.react === 'off') { if (this.hand.selected === h) this.play(); else { this.hand.selected = h; this.snd.card(0.5); } return; } const hot = this.hot(); if (hot === 'button') this.hit(); else if (hot === 'deck') this.cmd({ c: 'draw' }); else if (hot === 'cart') this.ui.shop(!this.ui.shopOpen); else { this.hand.selected = null; if (this.ui.shopOpen) this.ui.shop(false); this.drag = { x: e.clientX, y: e.clientY, far: false }; c.setPointerCapture(e.pointerId); } });
    window.addEventListener('keydown', (e) => {
      if (e.repeat || (e.target as HTMLElement).tagName === 'INPUT') return; if (!e.ctrlKey && !e.metaKey) this.keys.add(e.code); if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey) this.rig.center(); if (e.code === 'Escape') { if (this.ui.close()) return; if (this.ui.shopOpen) this.ui.shop(false); else if (this.mode === 'play') this.ui.settings(true); return; }
      if (this.mode !== 'play' || this.ui.modalOpen) return; const k = e.code.replace('Numpad', 'Digit');
      if (k === 'Space') { e.preventDefault(); this.hit(); } else if (k === 'Digit1') this.cmd({ c: 'draw' }); else if (k === 'Digit2' || k === 'Enter') { if (k === 'Enter' && (e.target as HTMLElement).tagName === 'BUTTON') return; this.play(); } else if (k === 'Digit3') this.ui.shop(!this.ui.shopOpen); else if (k === 'Digit4') this.cmd({ c: 'pass' }); else if (k === 'Digit5') this.royal(); else if (k === 'Delete' || k === 'Backspace') this.ui.h.discard();
      else if (k === 'ArrowLeft' || k === 'ArrowRight') { const l = this.hand.cards; if (!l.length) return; const i = this.hand.selected ? l.indexOf(this.hand.selected) : k === 'ArrowRight' ? -1 : l.length; this.hand.selected = l[(i + (k === 'ArrowRight' ? 1 : -1) + l.length) % l.length]!; this.snd.hover(); }
    });
    window.addEventListener('blur', () => { if (this.mode === 'play' && !this.online && this.srv?.phase !== 'over' && !this.ui.modalOpen && document.hidden) this.ui.settings(true); }); document.addEventListener('visibilitychange', () => { if (this.online) { if (!document.hidden && this.mode === 'play' && this.link) this.restore(this.link.view()); return; } if (document.hidden && this.mode === 'play' && !this.ui.modalOpen) this.ui.settings(true); });
  }

  // ------------------------------------------------------------ события сервера -> представление
  private base() { return this.link?.view().stage === 3 ? 'finale' as const : 'normal' as const; }
  private quip(k: keyof typeof QUIPS, chance = 0.6) { if (this.online || this.clock < this.quipT || Math.random() > chance) return; this.quipT = this.clock + 7; const t = pick(QUIPS[k]); this.ui.quip(t); this.jester.speaking = 1.1; this.snd.babble(1.1); }
  /** события одного действия раскладываются по времени: карта -> удар -> монеты */
  event(e: GameEvent, v: View) {
    if (this.online && document.hidden) { this.shown = ++this.seq; return; } // фоновая вкладка: сцена соберётся заново, когда игрок вернётся
    const now = this.clock, seq = ++this.seq; const instant = e.t === 'reactionOpen' || e.t === 'press' || e.t === 'falseStart' || e.t === 'reactionResult' || e.t === 'slot'; if (instant) this.cue = Math.max(this.cue, now); const wait = instant ? 0 : Math.max(0, this.cue - now);
    const go = () => { if (seq > this.shown) { this.shown = seq; this.ui.update(v); } this.show(e, v); }; if (wait < 0.01) go(); else void tw.wait(wait).then(go);
    const gap: Partial<Record<GameEvent['t'], number>> = { play: 'player' in e && e.player === this.me ? 0.8 : 1.35, discard: 0.45, steal: 0.5, coins: 0.35, buy: 0.75, blocked: 0.5, fx: 0.15, swap: 0.4, slotEnd: 0.5, crown: 0.4, deal: 0 }; this.cue = Math.max(this.cue, now) + (gap[e.t] ?? 0);
  }
  private name(id: string) { return !this.online && id === FOE ? 'Джестер' : esc(this.link!.view().players.find((p) => p.id === id)?.name ?? ''); }
  private crownSpot(id: string, reason: string) { return id === this.me ? () => (reason === 'drum' ? v3(-0.62, 1.30, 0.30) : v3(-0.46, 0.90, 0.36)) : () => (this.actor(id)?.headTop() ?? v3(0, 2, -0.4)).add(v3(0, this.online ? -0.02 : 0.02, 0)); }
  private show(e: GameEvent, v: View) {
    const { ui, snd, table: T, hand: H, rig: R, stage: S } = this, ME = this.me, mine = 'player' in e && e.player === ME, solo = !this.online, J = 'player' in e ? this.actor(e.player) : null, N = 'player' in e ? this.name(e.player) : ''; const all = (f: (a: Actor) => void, but?: Actor | null) => this.foes().forEach((a) => { if (a !== but) f(a); }); const tone = (hurt: string | null) => (mine ? 'good' as const : solo || hurt === ME ? 'bad' as const : 'info' as const);
    switch (e.t) {
      case 'start': snd.gong(); ui.banner('BLITZ START', 'Набирай карты и монеты'); all((a) => a.setLoop('idle')); break;
      case 'deal': { const shift = mine ? 0 : 0.12 + (solo ? 0 : this.party.seats.indexOf(e.player) * 0.03); for (let i = 0; i < e.count; i++) { const d = 0.25 + i * 0.24 + shift; if (mine) void H.add(e.cards![i]!, T.deckTop(), T.deckQ(), d); else void J?.addCard(T.deckTop(), T.deckQ(), d); if (mine || solo) void tw.wait(d).then(() => { snd.card(0.7); T.deckSize(v.deck + e.count - i); }); } break; }
      case 'turn': J?.setLoop('idle'); all((a) => a.look(mine ? R.seat.position : this.eyes(e.player), 3), J); J?.look(v3(0, TABLE_Y, 0.1), 2); if (!solo && v.players.length > 2 && S.camera.aspect < 1.2 && v.stage < 3) void R.look(mine ? 0 : -this.party.bearing(e.player), 0, 0, 0.9); /* на узком экране весь стол не виден: взгляд идёт за тем, кто ходит */ if (mine) { if (solo) this.jester.setLoop('watch'); snd.token(); ui.toast('Твой ход', 'info', 1300); R.center(); } else this.quip('think', 0.25); break;
      case 'draw': if (mine) { void H.add(e.card!, T.deckTop(), T.deckQ()); snd.card(1); if (this.who(v, ME).cards >= CONFIG.handLimit) ui.toast('Рука полна: в следующий ход сыграй или сбрось карту', 'info', 2600); } else { void J?.act('draw'); void tw.wait(0.45).then(() => { snd.card(0.8); void J?.addCard(T.deckTop(), T.deckQ()); }); } T.deckSize(v.deck); if (!e.auto) ui.log(`${N}: карта из колоды`); break;
      case 'play': { this.lay(e.player, e.card, false); const at = !solo && e.target ? ` → ${e.target === ME ? 'ты' : this.name(e.target)}` : ''; ui.toast(`<b>${mine && !at ? '' : `${mine ? 'Ты' : N}${at}: `}${cardName(e.card)}</b>${e.text}`, tone(e.target), 2900); ui.log(`${N}${at}: ${cardName(e.card)}`); if (e.target) { const t = this.actor(e.target); if (t) { t.look(this.eyes(e.player), 2.5); t.mood('wow', 1.2); } J?.look(this.eyes(e.target), 2.5); } void tw.wait(1.8).then(() => { if (this.link) ui.update(this.link.view()); }); break; }
      case 'discard': this.lay(e.player, e.card, false, true); if (e.forced) snd.hit(); ui.log(`${N}: в сброс ${cardName(e.card)}`); if (mine && e.forced) ui.toast(`Карта потеряна: ${cardName(e.card)}`, 'bad'); break;
      case 'steal': {
        const a = this.actor(e.from), b = this.actor(e.to); snd.card(1); if (b) b.mood('evil'); a?.mood('sad');
        if (e.to === ME) { if (a) { const c = a.takeCard(); c.setCard(e.card); this.toHand(c); } else if (e.card) void H.add(e.card, v3(0, 1, -1), T.deckQ()); ui.toast(`Украдена карта: ${cardName(e.card!)}`, 'good'); } else if (e.from === ME) { this.toFoe(e.card!, b); ui.toast(solo ? `Джестер украл карту: ${cardName(e.card!)}` : `${this.name(e.to)} крадёт твою карту: ${cardName(e.card!)}`, 'bad'); } else { this.pass(a, b); ui.log(`${this.name(e.to)} крадёт карту у игрока ${this.name(e.from)}`); } break;
      }
      case 'swap': {
        if (e.a !== ME && e.b !== ME) { this.pass(this.actor(e.a), this.actor(e.b)); this.pass(this.actor(e.b), this.actor(e.a)); ui.log(`${this.name(e.a)} и ${this.name(e.b)} меняются картами`); break; }
        const lost = e.a === ME ? e.gave! : e.got!, won = e.a === ME ? e.got! : e.gave!, o = this.actor(e.a === ME ? e.b : e.a); if (o) { const c = o.takeCard(); this.toFoe(lost, o); c.setCard(won); this.toHand(c); } ui.toast(`Обмен: ${cardName(lost)} на ${cardName(won)}`, 'info', 2800); break;
      }
      case 'peek': { const t = this.actor(e.target); if (mine && e.cards) { t?.peek(e.cards, 5); ui.toast(`${solo ? 'У Джестера' : this.name(e.target)}: ${e.cards.map(cardName).join(', ')}`, 'good', 5000); t?.mood('wow', 3); } else { J?.mood('evil', 3); J?.look(e.target === ME ? H.center() : this.eyes(e.target), 3); if (e.target === ME) ui.toast(`${solo ? 'Джестер подсмотрел' : N + ' видит'} твои карты`, 'bad'); else ui.log(`${N} подсматривает карты игрока ${this.name(e.target)}`); } break; }
      case 'coins': this.coins(e.player, e.delta, e.reason, v); break;
      case 'fx': if (e.fx === 'heal' || !e.on) break; S.flash(e.fx === 'shield' || e.fx === 'lock' || e.fx === 'guard' ? '#7fb0ff' : '#b06cff', 2.2, 0.9, T.coinSpot(this.side(e.player)).add(v3(0, 0.4, 0))); snd.token(); ui.log(`${N}: ${({ shield: 'щит поднят', lock: 'карты под замком', antijoker: 'антиджокер готов', slow: 'кнопка замедлена', luck: 'удача короля', discount: 'скидка 50%', skip: 'пропустит ход', guard: 'стража у короны' } as Record<string, string>)[e.fx]}`); if (e.fx === 'shield') J?.mood('grin'); break;
      case 'blocked': snd.block(); S.flash('#8fc0ff', 5, 0.7, T.coinSpot(this.side(e.player)).add(v3(0, 0.35, 0))); ui.toast(`${solo || mine ? '' : N + ': '}${{ shield: 'Щит отразил атаку', lock: 'Замок удержал карты', guard: 'Стража отстояла корону', antijoker: 'Антиджокер спас от штрафа' }[e.by]}`, mine ? 'good' : solo ? 'bad' : 'info'); if (mine) this.quip('shield', 0.5); else J?.mood('grin'); break;
      case 'buy': { this.bought(e.item, e.player); const at = !solo && e.target ? ` → ${e.target === ME ? 'ты' : this.name(e.target)}` : ''; ui.log(`${N}${at}: ${itemById(e.item).name}`); if (!mine) ui.toast(`<b>${solo ? 'Джестер купил' : N + at}: ${itemById(e.item).name}</b>${itemById(e.item).text}`, tone(e.target), 2600); if (e.target) J?.look(this.eyes(e.target), 2); break; }
      case 'pass': ui.log(`${N}: ${e.timeout ? 'время вышло' : 'пас'}`); if (mine && e.timeout) { ui.toast('Время хода вышло', 'bad'); ui.aimDone(null); } break;
      case 'skip': ui.toast(mine ? 'Ты пропускаешь ход' : `${N} пропускает ход`, mine ? 'bad' : solo ? 'good' : 'info'); void J?.act('lose'); break;
      case 'joker': {
        ui.shop(false); ui.aimDone(null); R.center(); H.dim(true); H.selected = null; H.setHover(null); H.enabled = false; this.react = 'wait'; snd.joker(); void J?.act('joker', 0.1); all((a) => { a.mood('wow', 3); a.look(v3(0, TABLE_Y, 0.1), 3); }, J); this.lay(e.player, e.card, true); void S.mood('slot', 0.9); void R.look(-0.04, -0.045, -4, 0.9); void tw.wait(mine ? 0.85 : 1.1).then(() => { S.flash('#b03cff', 9, 1.1); R.shake(0.006); }); ui.banner('ДЖОКЕР!', 'Жди сигнала. Нажмёшь раньше: штраф', 1700); this.quip('joker', mine ? 0.4 : 0.9); break;
      }
      case 'reactionOpen': this.react = 'go'; this.openAt = performance.now(); T.arm(true); snd.arm(); S.flash('#ff2a18', 5, 0.8, v3(0, 1.2, 0)); if (e.slowed.includes(ME)) ui.toast('Твоя кнопка замедлена', 'bad', 1500); break;
      case 'falseStart': if (mine) { ui.toast(`Фальстарт: +${CONFIG.reaction.falseStart / 1000} с`.replace('.', ','), 'bad'); snd.hit(); T.press('me'); } else if (!solo) ui.log(`${N}: фальстарт`); break;
      case 'press': T.press(this.side(e.player)); if (!mine) void J?.act('press', 0.06); else R.shake(0.004); break;
      case 'reactionResult': {
        T.arm(false); this.react = 'off'; const t = (id: string) => (e.ms[id] === undefined ? '—' : `${(e.ms[id]! / 1000).toFixed(2).replace('.', ',')} с`);
        if (!e.winner) { ui.toast('Никто не нажал. Игра продолжается', 'info'); this.calm(); break; } const won = e.winner === ME, w = this.actor(e.winner);
        if (solo) ui.toast(`<b>${won ? 'Ты первый!' : 'Джестер быстрее!'}</b>${this.name(ME)} ${t(ME)}, Джестер ${t(FOE)}`, won ? 'good' : 'bad', 2600); else ui.toast(`<b>${won ? 'Ты первый!' : `${this.name(e.winner)} быстрее всех!`}</b>${Object.keys(e.ms).sort((a, b) => e.ms[a]! - e.ms[b]!).slice(0, 4).map((id) => `${this.name(id)} ${t(id)}`).join(', ')}`, won ? 'good' : 'bad', 3000);
        this.quip(won ? 'late' : 'first', 0.8); all((a) => a.mood(a === w ? 'grin' : 'sad')); break;
      }
      case 'slot': void (async () => { void S.mood('slot', 1); void R.look(0, 0.33, -8, 1.7); all((a) => a.look(v3(0, 2.3, -0.7), 8)); await this.slot.lower(); await this.slot.spin(e.reels); if (e.outcome !== 'none' && e.outcome !== 'pair') { S.flash('#ffd070', 14, 1.4, v3(0, 2.2, 0.2)); R.shake(0.008); } })(); break;
      case 'slotEnd': {
        const T2 = { crown: ['КОРОНА!', 'Четыре джокера'], four: ['Четыре одинаковых', `+${e.delta} монет`], three: ['Три одинаковых', `+${e.delta} монет`], pair: ['Без награды', 'Ставка осталась при своих'], none: ['Ничего не совпало', e.saved ? 'Антиджокер спас от штрафа' : '−100 монет'] }[e.outcome] as [string, string]; ui.banner(T2[0], `${N}: ${T2[1]}`, 2400);
        const good = e.outcome === 'crown' || e.outcome === 'four' || e.outcome === 'three'; if (e.outcome === 'four' || e.outcome === 'crown') snd.big(); else if (good) snd.win(); else if (e.outcome === 'none') snd.lose();
        if (good) { void J?.act('win'); if (solo && mine) { void this.jester.act('lose'); this.quip('slotGood', 0.7); } else all((a) => a.mood('sad', 2), J); } else if (e.outcome === 'none') { void J?.act('lose'); if (solo && mine) { void this.jester.act('win'); this.quip('slotBad', 0.8); } else if (!solo) { const l = pick(this.foes().filter((a) => a !== J)); if (l) void l.act('laugh'); } }
        void tw.wait(0.9).then(() => { void this.slot.raise(); if (e.outcome !== 'crown' || this.who(v, e.player).king) this.calm(); else { H.dim(false); H.enabled = true; } }); break;
      }
      case 'crown': {
        const w = this.actor(e.to), my = e.to === ME; if (e.from) { const f = this.actor(e.from); if (f instanceof Avatar) f.crown(false); } if (w instanceof Avatar) void tw.wait(1.1).then(() => { if (this.king === e.to) w.crown(true); }); this.king = e.to; void T.crownTo(this.crownSpot(e.to, e.reason)); snd.fanfare(); void S.mood('crown', 0.9); S.flash('#ffd070', 10, 2);
        if (e.reason === 'drum') { if (w) { void w.act('crown'); w.mood('grin', 6); } all((a) => { void a.act(solo ? 'bow' : pick(['bow', 'cheer', 'lose'] as const)); a.mood('sad', 6); }, w); void R.look(0, my ? -0.02 : 0.04, my ? 0 : solo ? -10 : -4, 1.6); break; }
        ui.banner(e.reason === 'theft' ? 'Корона украдена!' : 'Новый король', this.name(e.to), 3000); void R.look(0, 0.05, -4, 1); if (w) void w.act('crown'); all((a) => { if (solo || Math.random() < 0.5) void a.act('cheer'); a.look(this.eyes(e.to), 3); }, w); this.quip(my ? 'crownMe' : 'crownFoe', 1); void tw.wait(3.6).then(() => this.calm()); break;
      }
      case 'crownDefended': ui.toast(e.king === ME ? 'Попытка украсть корону провалилась' : solo ? 'Корона осталась у Джестера' : `${this.name(e.king)} сохраняет корону`, e.king === ME ? 'good' : e.by === ME ? 'bad' : 'info'); snd.block(); void this.actor(e.king)?.act('laugh'); void this.actor(e.by)?.act('lose'); break;
      case 'royal': ui.banner('Воля короля', `${this.name(e.target)} пропустит ход`); snd.fanfare(); void J?.act('point'); J?.look(this.eyes(e.target), 3); void this.actor(e.target)?.act('lose'); break;
      case 'token': snd.token(); ui.log(`${N}: +${e.n} жетон (${e.reason.toLowerCase()})`); break;
      case 'quest': if (mine) ui.toast(`<b>Задание выполнено</b>${QUESTS[e.quest].text}`, 'good', 2800); break;
      case 'stage':
        if (e.n === 2) { snd.gong(); ui.banner('JOKER RUSH', 'Джокеры проснулись. Кнопка наготове!', 3200); S.flash('#a040ff', 8, 1.6); if (solo) { void this.jester.act('joker'); snd.laugh(); } else all((a) => a.mood('wow', 3)); snd.setTension(0.4); }
        if (e.n === 3) { snd.gong(); ui.shop(false); R.center(); ui.banner('ROYAL SHOWDOWN', 'Лавка закрыта. Королевский барабан ждёт', 3600); snd.setTension(1); void S.mood('finale', 2); all((a) => a.look(v3(0, 2.6, -5.6), 4)); if (solo) void this.jester.act('point'); void R.look(0, 0.20, -2, 1.4); const busy = () => { const p = this.link?.view().phase; return p === 'drum' || p === 'slot' || p === undefined; }; void this.drum.rise(v.players.filter((p) => p.connected).map((p) => p.name.toUpperCase())).then(() => { if (!busy() && this.react === 'off') void R.look(0, 0.04); }); }
        break;
      case 'reshuffle': T.clearPile(); snd.card(1); ui.log('Сброс перемешан в колоду'); break;
      case 'leave': { ui.toast(`${N} выходит из-за стола`, 'info', 2600); ui.log(`${N}: вышел из игры`); snd.thud(0.4); if (this.king === e.player) { this.king = ''; T.hideCrown(); } T.vacate(this.side(e.player)); this.party.gone(e.player); break; }
      case 'drum': { ui.shop(false); ui.aimDone(null); ui.hush(); R.center(); all((a) => { a.fold = true; a.setLoop('watch'); a.look(v3(0, 2.6, -5.6), 14); }); H.dim(true); H.selected = null; H.enabled = false; ui.banner('Королевский барабан', 'Чьё имя выпадет, тот и король', 2400); void R.look(0, 0.24, -14, 2); void this.drum.final(e.entries, e.entries.findIndex((x) => x.player === e.winner)).then(() => { snd.big(); S.flash('#ffd070', 16, 1.6, v3(0, 2.6, -4.4)); }); break; }
      case 'end': void tw.wait(this.drum.root.visible ? 4.2 : 2.6).then(() => this.finish(e.winner, v)); break;
    }
  }
  /** последняя сцена у трона, поверх неё итог партии */
  private async finish(winner: string, v: View) {
    if (this.mode !== 'play') return; this.mode = 'over'; const { ui, snd } = this, won = winner === v.me, party = this.online, name = this.who(v, winner).name, mine = this.who(v, v.me).name; ui.hud(false); ui.emotes('off'); ui.close();
    if (!party) await Promise.race([loadSkins().catch(() => null), new Promise((r) => setTimeout(r, 6000))]); await this.stage.fade(1, 0.8);
    try {
      this.slot.reset(); this.drum.reset(); this.hand.clear(); this.table.hideCrown(); this.rig.wide = 0; void this.stage.mood('crown', 0.01);
      if (party) { const c = this.party.court(winner); this.finale.enter(c.win, c.rest); } else { this.jester.clearCards(); this.jester.fold = false; this.jester.setLoop('idle'); const me = (this.hero = new Avatar(this.stage, this.snd, settings.skin)); if (won) this.finale.enter(me, [this.jester]); else { this.finale.enter(this.jester, [me]); this.table.setCrown(() => this.jester.headTop().add(v3(0, 0.02, 0))); } }
    } catch (e) { console.error(e); void this.stage.mood('normal', 0.01); } // без моделей игроков покажем хотя бы итог
    snd.fanfare(); snd.setTension(0); void this.stage.fade(0, 1); await tw.wait(2.2); if (this.mode !== 'over') return;
    ui.result(won, name, v, (a) => { if (a === 'menu') void this.quit(); else if (party) void this.party.toLobby(); else void this.again(mine); }, party);
  }
  /** возврат к обычному виду после события */
  private calm() { const v = this.link?.view(); if (v && (v.phase === 'drum' || v.phase === 'over')) return; void this.stage.mood(this.base(), 1.4); void this.rig.look(0, v?.stage === 3 ? 0.04 : 0, 0, 1.3); this.hand.dim(false); this.hand.enabled = true; }
  private lay(player: string, card: Card, joker: boolean, soft = false) {
    if (player === this.me) { const c = this.hand.take(card.id); if (c) void this.table.land(c, { joker }); return; }
    const a = this.actor(player); if (!a) return; if (!joker && !soft) void a.act('play', 0.12); const d = joker ? 0.25 : soft ? 0 : 0.45, throwIt = () => { const c = a.takeCard(); void tw.wait(this.online ? 0 : d).then(() => { c.setCard(card); void this.table.land(c, { joker }); }); }; a.look(v3(0, TABLE_Y, 0.1), 1.5); if (this.online && d) void tw.wait(d).then(throwIt); else throwIt(); // в руке карта ждёт взмаха, у Джестера сразу взлетает
  }
  private toHand(c: CardMesh) { const p = c.position.clone(), q = c.quaternion.clone(), k = c.card!; tw.kill(c); c.removeFromParent(); void this.hand.add(k, p, q); }
  private toFoe(card: Card, to: Actor | null) { const c = this.hand.take(card.id); if (!c) return; const p = c.position.clone(), q = c.quaternion.clone(); tw.kill(c); c.removeFromParent(); void to?.addCard(p, q); }
  /** карта переходит между соперниками рубашкой к камере */
  private pass(a: Actor | null, b: Actor | null) { if (!a) return; const c = a.takeCard(), p = c.position.clone(), q = c.quaternion.clone(); tw.kill(c); c.removeFromParent(); this.snd.card(0.8); void b?.addCard(p, q); }
  private coins(id: string, delta: number, reason: string, v: View) {
    if (!delta) return; const s = this.side(id), spot = this.table.coinSpot(s), bank = v3(0, 1.5, -1.0), total = this.who(v, id).coins, prev = this.robbed; const paid = reason === 'JOKER SLOT' ? v3(0, 2.1, -0.6) : reason === 'Кража' || reason === 'Налог' ? (prev && prev !== id ? this.table.coinSpot(this.side(prev)) : bank) : bank; if (delta < 0) this.robbed = id;
    if (delta > 0) void this.table.flyCoins(paid, spot, delta).then(() => { if (this.link) this.table.setCoins(s, total); }); else { this.table.setCoins(s, total); void this.table.flyCoins(spot, this.table.cart.position.clone().add(v3(0, 0.1, 0)), -delta); }
    this.ui.float(spot.clone().add(v3(0, 0.10, 0)).project(this.stage.camera), `${delta > 0 ? '+' : '−'}${Math.abs(delta)}`, delta > 0); this.ui.log(`${this.name(id)}: ${delta > 0 ? '+' : '−'}${Math.abs(delta)} (${reason.toLowerCase()})`);
    const buy = /щит|замок|антиджокер|перчатки|проклятие|замедление|удача|перемешивание|билет|стража/i.test(reason) && delta < 0, a = this.actor(id);
    if (a) { if (delta < 0 && !buy) { this.snd.hit(); if (delta <= -60) void a.act('lose'); else a.mood('sad'); this.quip('hit', 0.6); } else if (delta > 0) { a.mood('grin'); this.quip(reason === 'Кража' ? 'raid' : 'gain', 0.35); if (delta >= 150) void a.act('win'); } } else if (id === this.me && delta < 0 && !buy) { this.snd.hit(); this.rig.shake(0.003); if (!this.online) this.jester.mood('evil'); this.quip('raid', 0.4); }
  }
  private robbed = '';
  /** купленный предмет вылетает из тележки к владельцу */
  private bought(item: ItemId, player: string) {
    const img = new Image(), c = document.createElement('canvas'); c.width = c.height = 192; const g = c.getContext('2d')!, t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; g.fillStyle = '#1b0f16'; g.strokeStyle = '#e0b45c'; g.lineWidth = 7; g.beginPath(); g.arc(96, 96, 88, 0, 7); g.fill(); g.stroke();
    img.onload = () => { g.drawImage(img, 41, 41, 110, 110); t.needsUpdate = true; }; img.src = 'data:image/svg+xml,' + encodeURIComponent(ICON[item].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="110" height="110" ').replace('currentColor', '#f6d58c'));
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })), a = this.table.cart.position.clone().add(v3(0, 0.18, 0)), b = this.table.coinSpot(this.side(player)).add(v3(0, 0.12, 0)); this.stage.scene.add(s); this.snd.win(); void tw.run(1.3, (k) => { const u = ease.io(Math.max(0, (k - 0.35) / 0.65)); s.position.lerpVectors(a, b, u); s.position.y += 0.22 * Math.min(1, k * 4) * (1 - u) + Math.sin(Math.PI * u) * 0.12; s.scale.setScalar(0.17 * Math.min(1, k * 5) * (1 - 0.6 * u)); s.material.opacity = k > 0.9 ? (1 - k) * 10 : 1; }, ease.lin).then(() => { s.removeFromParent(); s.material.dispose(); t.dispose(); });
  }
}
