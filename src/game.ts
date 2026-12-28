import * as THREE from 'three';
import { Sound } from './audio/audio';
import { JesterBot } from './engine/bot';
import { cardName, isJoker, itemById, QUESTS } from './engine/cards';
import { CONFIG } from './engine/config';
import { MatchServer } from './engine/match';
import type { Card, Command, GameEvent, ItemId, View } from './engine/types';
import { CardMesh, preloadFaces } from './scene/cards';
import { JokerSlot, RoyalDrum } from './scene/drums';
import { Hand } from './scene/hand';
import { Jester } from './scene/jester';
import { Rig } from './scene/rig';
import { JESTER_POS, Stage, TABLE_Y } from './scene/stage';
import { DECK, TableTop, type Side } from './scene/table';
import { onSettings, settings } from './settings';
import { pages } from './ui/doodles';
import { ICON } from './ui/icons';
import { UI } from './ui/ui';
import { ease, esc, pick, tw } from './util';

const ME = 'me', FOE = 'jester';
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const side = (id: string): Side => (id === ME ? 'me' : 'foe');
const QUIPS = {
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

/** Связывает сервер правил, 3D-сцену, звук и интерфейс. Сцена реагирует на события, сама ничего не решает. */
export class Game {
  stage: Stage; snd = new Sound(); ui: UI; rig!: Rig; table!: TableTop; hand!: Hand; jester!: Jester; slot!: JokerSlot; drum!: RoyalDrum;
  srv: MatchServer | null = null; bot: JesterBot | null = null; paused = false; /** автотесты двигают время сами */ manual = false; mode: 'load' | 'menu' | 'intro' | 'play' | 'over' = 'load';
  private clock = 0; private cue = 0; private seq = 0; private shown = 0; private liveT = 0; private last = 0; private ndc = new THREE.Vector2(9, 9); private ray = new THREE.Raycaster(); private react: 'off' | 'wait' | 'go' | 'done' = 'off'; private quipT = 0; private quality = settings.quality; private overHot = false; private touch = false;
  constructor(private canvas: HTMLCanvasElement) { this.stage = new Stage(canvas); this.ui = new UI(this.snd); }

  // ------------------------------------------------------------ загрузка и меню
  async boot() {
    try { await Promise.all([this.stage.load((k) => this.ui.progress(k)), document.fonts.load('800 100px "Alegreya SC"', 'ДЖОКЕР JESTER'), document.fonts.load('400 24px Neucha', 'Ход')]); } catch (e) { console.error(e); document.querySelector('.load p')!.textContent = 'Не удалось загрузить тронный зал. Обнови страницу.'; return; }
    preloadFaces(); this.rig = new Rig(this.stage); this.table = new TableTop(this.stage, this.snd); this.hand = new Hand(this.stage, this.snd); this.jester = new Jester(this.stage, this.snd); this.slot = new JokerSlot(this.stage, this.snd); this.drum = new RoyalDrum(this.stage, this.snd); this.hand.place(this.rig.seat);
    this.table.menuCards(); void this.stage.menuLight(true); this.input(); this.ui.onMenu(() => void this.begin()); this.mode = 'menu';
    this.ui.h = { draw: () => this.cmd({ c: 'draw' }), play: () => this.play(), discard: () => { const c = this.hand.selected?.card; if (c) this.cmd({ c: 'discard', card: c.id }); }, pass: () => this.cmd({ c: 'pass' }), react: () => this.hit(), royal: () => this.cmd({ c: 'royal' }), buy: (id) => { if (this.cmd({ c: 'buy', item: id })) this.ui.shop(false); }, canBuy: (id) => this.srv!.view(ME).turn !== ME || this.srv!.phase !== 'turn' ? { ok: false, why: 'Сейчас не твой ход' } : this.srv!.canBuy(ME, id), coins: () => this.srv!.get(ME).coins, price: (id) => this.srv!.price(this.srv!.get(ME), id), shopToggled: (on) => { if (this.mode === 'play' && this.react === 'off') void this.rig.look(on ? 0.10 : 0, on ? -0.03 : 0, on ? -3 : 0, 0.8); }, pause: (on) => { this.paused = on && this.mode !== 'menu'; }, quit: () => void this.quit() };
    onSettings(() => { if (settings.quality !== this.quality) { this.quality = settings.quality; this.stage.resize(); } if (this.bot) this.bot.level = settings.level; });
    this.last = performance.now(); const loop = (t: number) => { const dt = Math.min(0.1, (t - this.last) / 1000); this.last = t; if (!this.manual) { this.step(dt); this.stage.render(dt); } requestAnimationFrame(loop); };
    this.step(0.016); this.stage.render(0.016); requestAnimationFrame((t) => { this.last = t; loop(t); }); this.ui.loaded(); this.ui.menu(true);
  }
  /** один шаг логики и анимации, без рендера */
  step(dt: number) {
    if (!this.paused) { this.clock += dt; if (this.srv && this.mode === 'play') { this.srv.tick(dt * 1000); this.bot?.tick(); } tw.update(dt); }
    this.table.update(dt); this.hand.update(dt); this.jester.update(dt); this.drum.update(dt); this.rig.update(dt);
    if (this.mode === 'play') this.overlay(dt); else if (this.mode === 'intro') this.ui.cloudAt(this.jester.mouth().project(this.stage.camera));
  }
  private overlay(dt: number) {
    const cam = this.stage.camera, srv = this.srv!; if ((this.liveT -= dt) <= 0) { this.liveT = 0.08; this.ui.live(srv.view(ME), this.hand.selected?.card ?? null); }
    this.ui.foeAt(JESTER_POS.clone().add(v3(0.95, 0.62, 0)).project(cam)); this.ui.quipAt(this.jester.mouth().add(v3(0.30, 0.02, 0)).project(cam)); this.ui.reactAt(this.react === 'off' ? null : this.table.buttonPos('me').project(cam), this.react === 'off' ? 'wait' : this.react);
    const c = this.hand.enabled && this.react === 'off' ? this.hand.selected ?? this.hand.hover : null; const v = srv.view(ME); this.ui.tip(c?.card ?? null, c ? this.hand.tip(c) : undefined, { sel: c === this.hand.selected, full: v.players.find((p) => p.id === ME)!.cards >= CONFIG.handLimit, mine: v.phase === 'turn' && v.turn === ME, stage: v.stage });
  }

  // ------------------------------------------------------------ вступление
  private async begin() {
    if (this.mode !== 'menu') return; this.mode = 'intro'; this.snd.unlock(); this.ui.menu(false); this.jester.look(v3(0, 3, 0), 6); void this.table.gather(); void this.stage.menuLight(false, 3); void tw.wait(2.6).then(() => this.table.match(true)); await tw.wait(0.5); await this.rig.flyToSeat();
    this.jester.look(this.rig.seat.position, 6); this.ui.speech(true); void this.jester.act('invite'); this.say('А, свежая кровь за королевским столом! Я Джестер. Как мне тебя объявить?'); this.ui.askName((name) => void this.tutorial(name));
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
    this.srv = new MatchServer([{ id: ME, name }, { id: FOE, name: 'JESTER', bot: true }], { length: settings.length, seed: Math.floor(Math.random() * 2 ** 31) }); this.bot = new JesterBot(this.srv, FOE, settings.level); this.cue = this.clock; this.seq = this.shown = 0; this.mode = 'play'; this.react = 'off'; this.hand.enabled = true; this.hand.dim(false); this.ui.hud(true);
    this.srv.on(ME, (e, v) => this.event(e, v)); this.table.setCoins('me', CONFIG.coinsStart); this.table.setCoins('foe', CONFIG.coinsStart); this.srv.start();
  }
  private wipe() { tw.clear(); this.srv = null; this.bot = null; this.react = 'off'; this.paused = false; this.ui.hud(false); this.ui.speech(false); this.hand.clear(); this.jester.reset(); this.slot.reset(); this.drum.reset(); this.table.reset(); this.rig.reset(); this.snd.setTension(0); void this.stage.mood('normal', 0.01); }
  private async quit() {
    this.mode = 'over'; this.srv = null; this.ui.hud(false); this.ui.speech(false); await this.stage.fade(1, 0.6); this.wipe(); this.rig.menu(); this.table.menuCards(); void this.stage.menuLight(true); await this.stage.fade(0, 0.7); this.mode = 'menu'; this.ui.menu(true);
  }
  private async again(name: string) { this.mode = 'over'; await this.stage.fade(1, 0.5); this.wipe(); this.table.match(true); this.startMatch(name); void this.stage.fade(0, 0.6); }

  // ------------------------------------------------------------ ввод
  private cmd(c: Command): boolean { if (!this.srv || this.mode !== 'play' || this.paused) return false; const r = this.srv.send(ME, c); if (!r.ok) { this.ui.toast(r.why, 'bad', 1700); return false; } return true; }
  private play() { const c = this.hand.selected?.card; if (!c) { this.ui.toast('Сначала выбери карту', 'info', 1400); return; } this.cmd(isJoker(c) ? { c: 'joker', card: c.id } : { c: 'play', card: c.id }); }
  private hit() { if (this.react === 'off' || this.react === 'done' || !this.srv) return; const r = this.srv.send(ME, { c: 'react' }); if (r.ok) this.react = 'done'; }
  private at(e: PointerEvent) { this.touch = e.pointerType === 'touch'; this.ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); }
  private hot(): 'deck' | 'cart' | 'button' | null { this.ray.setFromCamera(this.ndc, this.stage.camera); const near = (p: THREE.Vector3, r: number) => this.ray.ray.distanceToPoint(p) < r; if (near(this.table.buttonPos('me'), 0.08)) return 'button'; if (near(DECK.clone().add(v3(0, 0.03, 0)), 0.075)) return 'deck'; if (near(this.table.cart.position.clone().add(v3(0, 0.12, 0)), 0.15)) return 'cart'; return null; }
  private input() {
    const c = this.canvas;
    c.addEventListener('pointermove', (e) => { this.at(e); if (this.mode !== 'play' || this.paused || this.touch) return; const h = this.hand.pick(this.ndc); this.hand.setHover(h); const hot = !h && this.hot(); this.overHot = !!hot; c.style.cursor = h || this.overHot ? 'pointer' : ''; });
    c.addEventListener('pointerleave', () => this.hand?.setHover(null));
    c.addEventListener('pointerdown', (e) => { this.at(e); if (this.mode !== 'play' || this.paused) return; const h = this.hand.pick(this.ndc); if (h && this.react === 'off') { if (this.hand.selected === h) this.play(); else { this.hand.selected = h; this.snd.card(0.5); } return; } const hot = this.hot(); if (hot === 'button') this.hit(); else if (hot === 'deck') this.cmd({ c: 'draw' }); else if (hot === 'cart') this.ui.shop(!this.ui.shopOpen); else { this.hand.selected = null; if (this.ui.shopOpen) this.ui.shop(false); } });
    window.addEventListener('keydown', (e) => {
      if (e.repeat || (e.target as HTMLElement).tagName === 'INPUT') return; if (e.code === 'Escape') { if (this.ui.close()) return; if (this.ui.shopOpen) this.ui.shop(false); else if (this.mode === 'play') this.ui.settings(true); return; }
      if (this.mode !== 'play' || this.ui.modalOpen) return; const k = e.code.replace('Numpad', 'Digit');
      if (k === 'Space') { e.preventDefault(); this.hit(); } else if (k === 'Digit1') this.cmd({ c: 'draw' }); else if (k === 'Digit2' || k === 'Enter') { if (k === 'Enter' && (e.target as HTMLElement).tagName === 'BUTTON') return; this.play(); } else if (k === 'Digit3') this.ui.shop(!this.ui.shopOpen); else if (k === 'Digit4') this.cmd({ c: 'pass' }); else if (k === 'Digit5') this.cmd({ c: 'royal' }); else if (k === 'Delete' || k === 'Backspace') this.ui.h.discard();
      else if (k === 'ArrowLeft' || k === 'ArrowRight') { const l = this.hand.cards; if (!l.length) return; const i = this.hand.selected ? l.indexOf(this.hand.selected) : k === 'ArrowRight' ? -1 : l.length; this.hand.selected = l[(i + (k === 'ArrowRight' ? 1 : -1) + l.length) % l.length]!; this.snd.hover(); }
    });
    window.addEventListener('blur', () => { if (this.mode === 'play' && this.srv?.phase !== 'over' && !this.ui.modalOpen && document.hidden) this.ui.settings(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'play' && !this.ui.modalOpen) this.ui.settings(true); });
  }

  // ------------------------------------------------------------ события сервера -> представление
  private base() { return this.srv?.stage === 3 ? 'finale' as const : 'normal' as const; }
  private quip(k: keyof typeof QUIPS, chance = 0.6) { if (this.clock < this.quipT || Math.random() > chance) return; this.quipT = this.clock + 7; const t = pick(QUIPS[k]); this.ui.quip(t); this.jester.speaking = 1.1; this.snd.babble(1.1); }
  /** события одного действия раскладываются по времени: карта -> удар -> монеты */
  private event(e: GameEvent, v: View) {
    const now = this.clock, seq = ++this.seq; const instant = e.t === 'reactionOpen' || e.t === 'press' || e.t === 'falseStart' || e.t === 'reactionResult' || e.t === 'slot'; if (instant) this.cue = Math.max(this.cue, now); const wait = instant ? 0 : Math.max(0, this.cue - now);
    const go = () => { if (seq > this.shown) { this.shown = seq; this.ui.update(v); } this.show(e, v); }; if (wait < 0.01) go(); else void tw.wait(wait).then(go);
    const gap: Partial<Record<GameEvent['t'], number>> = { play: 'player' in e && e.player === ME ? 0.8 : 1.35, discard: 0.45, steal: 0.5, coins: 0.35, buy: 0.75, blocked: 0.5, fx: 0.15, swap: 0.4, slotEnd: 0.5, crown: 0.4, deal: 0 }; this.cue = Math.max(this.cue, now) + (gap[e.t] ?? 0);
  }
  private name(id: string) { return id === ME ? esc(this.srv!.get(ME).name) : 'Джестер'; }
  private show(e: GameEvent, v: View) {
    const { ui, snd, table: T, hand: H, jester: J, rig: R, stage: S } = this; const mine = 'player' in e && e.player === ME;
    switch (e.t) {
      case 'start': snd.gong(); ui.banner('BLITZ START', 'Набирай карты и монеты'); J.setLoop('idle'); break;
      case 'deal': { for (let i = 0; i < e.count; i++) { const d = 0.25 + i * 0.24 + (mine ? 0 : 0.12); if (mine) void H.add(e.cards![i]!, T.deckTop(), T.deckQ(), d); else void J.addCard(T.deckTop(), T.deckQ(), d); void tw.wait(d).then(() => { snd.card(0.7); T.deckSize(v.deck + e.count - i); }); } break; }
      case 'turn': J.setLoop(mine ? 'watch' : 'idle'); if (mine) { snd.token(); ui.toast('Твой ход', 'info', 1300); J.look(R.seat.position, 3); } else { this.quip('think', 0.25); J.look(v3(0, TABLE_Y, 0.1), 2); } break;
      case 'draw': if (mine) { void H.add(e.card!, T.deckTop(), T.deckQ()); snd.card(1); if (v.players.find((p) => p.id === ME)!.cards >= CONFIG.handLimit) ui.toast('Рука полна: в следующий ход сыграй или сбрось карту', 'info', 2600); } else { void J.act('draw'); void tw.wait(0.45).then(() => { snd.card(0.8); void J.addCard(T.deckTop(), T.deckQ()); }); } T.deckSize(v.deck); if (!e.auto) ui.log(`${this.name(e.player)}: карта из колоды`); break;
      case 'play': this.lay(e.player, e.card, false); ui.toast(`<b>${mine ? '' : 'Джестер: '}${cardName(e.card)}</b>${e.text}`, mine ? 'good' : 'bad', 2900); ui.log(`${this.name(e.player)}: ${cardName(e.card)}`); void tw.wait(1.8).then(() => { if (this.srv) ui.update(this.srv.view(ME)); }); break;
      case 'discard': this.lay(e.player, e.card, false, true); if (e.forced) snd.hit(); ui.log(`${this.name(e.player)}: в сброс ${cardName(e.card)}`); if (mine && e.forced) ui.toast(`Карта потеряна: ${cardName(e.card)}`, 'bad'); break;
      case 'steal': if (e.to === ME) { const c = J.takeCard(); c.setCard(e.card); this.toHand(c); ui.toast(`Украдена карта: ${cardName(e.card!)}`, 'good'); J.mood('sad'); } else { this.toFoe(e.card!); ui.toast(`Джестер украл карту: ${cardName(e.card!)}`, 'bad'); J.mood('evil'); } snd.card(1); break;
      case 'swap': { const lost = e.a === ME ? e.gave! : e.got!, won = e.a === ME ? e.got! : e.gave!; const c = J.takeCard(); this.toFoe(lost); c.setCard(won); this.toHand(c); ui.toast(`Обмен: ${cardName(lost)} на ${cardName(won)}`, 'info', 2800); break; }
      case 'peek': if (mine && e.cards) { J.peek(e.cards, 5); ui.toast(`У Джестера: ${e.cards.map(cardName).join(', ')}`, 'good', 5000); J.mood('wow', 3); } else { J.mood('evil', 3); J.look(H.center(), 3); ui.toast('Джестер подсмотрел твои карты', 'bad'); } break;
      case 'coins': this.coins(e.player, e.delta, e.reason, v); break;
      case 'fx': if (e.fx === 'heal' || !e.on) break; S.flash(e.fx === 'shield' || e.fx === 'lock' || e.fx === 'guard' ? '#7fb0ff' : '#b06cff', 2.2, 0.9, T.coinSpot(side(e.player)).add(v3(0, 0.4, 0))); snd.token(); ui.log(`${this.name(e.player)}: ${({ shield: 'щит поднят', lock: 'карты под замком', antijoker: 'антиджокер готов', slow: 'кнопка замедлена', luck: 'удача короля', discount: 'скидка 50%', skip: 'пропустит ход', guard: 'стража у короны' } as Record<string, string>)[e.fx]}`); if (!mine && e.fx === 'shield') J.mood('grin'); break;
      case 'blocked': snd.block(); S.flash('#8fc0ff', 5, 0.7, T.coinSpot(side(e.player)).add(v3(0, 0.35, 0))); ui.toast({ shield: 'Щит отразил атаку', lock: 'Замок удержал карты', guard: 'Стража отстояла корону', antijoker: 'Антиджокер спас от штрафа' }[e.by], mine ? 'good' : 'bad'); if (mine) this.quip('shield', 0.5); else J.mood('grin'); break;
      case 'buy': this.bought(e.item, e.player); ui.log(`${this.name(e.player)}: ${itemById(e.item).name}`); if (!mine) ui.toast(`<b>Джестер купил: ${itemById(e.item).name}</b>${itemById(e.item).text}`, 'bad', 2600); break;
      case 'pass': ui.log(`${this.name(e.player)}: ${e.timeout ? 'время вышло' : 'пас'}`); if (mine && e.timeout) ui.toast('Время хода вышло', 'bad'); break;
      case 'skip': ui.toast(mine ? 'Ты пропускаешь ход' : 'Джестер пропускает ход', mine ? 'bad' : 'good'); if (!mine) void J.act('lose'); break;
      case 'joker': {
        ui.shop(false); H.dim(true); H.selected = null; H.setHover(null); H.enabled = false; this.react = 'wait'; snd.joker(); if (!mine) void J.act('joker', 0.1); else J.mood('wow', 3); this.lay(e.player, e.card, true); void S.mood('slot', 0.9); void R.look(-0.04, -0.045, -4, 0.9); void tw.wait(mine ? 0.85 : 1.1).then(() => { S.flash('#b03cff', 9, 1.1); R.shake(0.006); }); ui.banner('ДЖОКЕР!', 'Жди сигнала. Нажмёшь раньше: штраф', 1700); this.quip('joker', mine ? 0.4 : 0.9); break;
      }
      case 'reactionOpen': this.react = 'go'; T.arm(true); snd.arm(); S.flash('#ff2a18', 5, 0.8, v3(0, 1.2, 0)); if (e.slowed.includes(ME)) ui.toast('Твоя кнопка замедлена', 'bad', 1500); break;
      case 'falseStart': if (mine) { ui.toast(`Фальстарт: +${CONFIG.reaction.falseStart / 1000} с`.replace('.', ','), 'bad'); snd.hit(); T.press('me'); } break;
      case 'press': T.press(side(e.player)); if (!mine) void J.act('press', 0.06); else R.shake(0.004); break;
      case 'reactionResult': {
        T.arm(false); this.react = 'off'; const t = (id: string) => (e.ms[id] === undefined ? '—' : `${(e.ms[id]! / 1000).toFixed(2).replace('.', ',')} с`);
        if (!e.winner) { ui.toast('Никто не нажал. Игра продолжается', 'info'); this.calm(); break; } ui.toast(`<b>${e.winner === ME ? 'Ты первый!' : 'Джестер быстрее!'}</b>${this.name(ME)} ${t(ME)}, Джестер ${t(FOE)}`, e.winner === ME ? 'good' : 'bad', 2600); this.quip(e.winner === ME ? 'late' : 'first', 0.8); J.mood(e.winner === ME ? 'sad' : 'grin'); break;
      }
      case 'slot': void (async () => { void S.mood('slot', 1); void R.look(0, 0.33, -8, 1.7); J.look(v3(0, 2.3, -0.7), 8); await this.slot.lower(); await this.slot.spin(e.reels); if (e.outcome !== 'none' && e.outcome !== 'pair') { S.flash('#ffd070', 14, 1.4, v3(0, 2.2, 0.2)); R.shake(0.008); } })(); break;
      case 'slotEnd': {
        const N = { crown: ['КОРОНА!', 'Четыре джокера'], four: ['Четыре одинаковых', `+${e.delta} монет`], three: ['Три одинаковых', `+${e.delta} монет`], pair: ['Без награды', 'Ставка осталась при своих'], none: ['Ничего не совпало', e.saved ? 'Антиджокер спас от штрафа' : '−100 монет'] }[e.outcome] as [string, string]; ui.banner(N[0], `${this.name(e.player)}: ${N[1]}`, 2400);
        const good = e.outcome === 'crown' || e.outcome === 'four' || e.outcome === 'three'; if (e.outcome === 'four' || e.outcome === 'crown') snd.big(); else if (good) snd.win(); else if (e.outcome === 'none') snd.lose(); if (good !== mine && e.outcome !== 'pair') { void J.act('win'); this.quip('slotBad', mine ? 0.8 : 0); } else if (good) { void J.act(mine ? 'lose' : 'win'); this.quip('slotGood', 0.7); } else if (!mine && e.outcome === 'none') void J.act('lose');
        void tw.wait(0.9).then(() => { void this.slot.raise(); if (e.outcome !== 'crown' || v.players.find((p) => p.id === e.player)!.king) this.calm(); else { H.dim(false); H.enabled = true; } }); break;
      }
      case 'crown': {
        void T.crownTo(e.to === ME ? () => (e.reason === 'drum' ? v3(-0.62, 1.30, 0.30) : v3(-0.46, 0.90, 0.36)) : () => J.headTop().add(v3(0, 0.02, 0))); snd.fanfare(); void S.mood('crown', 0.9); S.flash('#ffd070', 10, 2); if (e.reason === 'drum') { void J.act(e.to === ME ? 'bow' : 'crown'); J.mood(e.to === ME ? 'sad' : 'grin', 6); void R.look(0, e.to === ME ? -0.02 : 0.04, e.to === ME ? 0 : -10, 1.6); break; }
        ui.banner(e.reason === 'theft' ? 'Корона украдена!' : 'Новый король', this.name(e.to), 3000); void R.look(0, 0.05, -4, 1); void J.act(e.to === FOE ? 'crown' : 'cheer'); this.quip(e.to === ME ? 'crownMe' : 'crownFoe', 1); void tw.wait(3.6).then(() => this.calm()); break;
      }
      case 'crownDefended': ui.toast(e.king === ME ? 'Попытка украсть корону провалилась' : 'Корона осталась у Джестера', e.king === ME ? 'good' : 'bad'); snd.block(); void J.act(e.king === ME ? 'lose' : 'laugh'); break;
      case 'royal': ui.banner('Воля короля', `${this.name(e.target)} пропустит ход`); snd.fanfare(); void J.act(mine ? 'lose' : 'point'); break;
      case 'token': snd.token(); ui.log(`${this.name(e.player)}: +${e.n} жетон (${e.reason.toLowerCase()})`); break;
      case 'quest': if (mine) ui.toast(`<b>Задание выполнено</b>${QUESTS[e.quest].text}`, 'good', 2800); break;
      case 'stage':
        if (e.n === 2) { snd.gong(); ui.banner('JOKER RUSH', 'Джокеры проснулись. Кнопка наготове!', 3200); S.flash('#a040ff', 8, 1.6); void J.act('joker'); snd.laugh(); snd.setTension(0.4); }
        if (e.n === 3) { snd.gong(); ui.shop(false); ui.banner('ROYAL SHOWDOWN', 'Лавка закрыта. Королевский барабан ждёт', 3600); snd.setTension(1); void S.mood('finale', 2); void J.act('point'); J.look(v3(0, 2.6, -5.6), 4); void R.look(0, 0.20, -2, 1.4); void this.drum.rise(v.players.map((p) => p.name.toUpperCase())).then(() => { if (this.srv?.phase !== 'drum' && this.react === 'off' && this.srv?.phase !== 'slot') void R.look(0, 0.04); }); }
        break;
      case 'reshuffle': T.clearPile(); snd.card(1); ui.log('Сброс перемешан в колоду'); break;
      case 'drum': { ui.shop(false); ui.hush(); J.fold = true; H.dim(true); H.selected = null; H.enabled = false; ui.banner('Королевский барабан', 'Чьё имя выпадет, тот и король', 2400); void R.look(0, 0.24, -14, 2); J.setLoop('watch'); J.look(v3(0, 2.6, -5.6), 14); void this.drum.final(e.entries, e.entries.findIndex((x) => x.player === e.winner)).then(() => { snd.big(); S.flash('#ffd070', 16, 1.6, v3(0, 2.6, -4.4)); }); break; }
      case 'end': { const w = this.srv!.get(e.winner), name = this.srv!.get(ME).name; void tw.wait(4.2).then(() => { if (this.mode !== 'play') return; this.mode = 'over'; ui.hud(false); ui.result(e.winner === ME, w.name, v, (a) => { if (a === 'again') void this.again(name); else void this.quit(); }); }); break; }
    }
  }
  /** возврат к обычному виду после события */
  private calm() { if (this.srv && (this.srv.phase === 'drum' || this.srv.phase === 'over')) return; void this.stage.mood(this.base(), 1.4); void this.rig.look(0, this.srv?.stage === 3 ? 0.04 : 0, 0, 1.3); this.hand.dim(false); this.hand.enabled = true; }
  private lay(player: string, card: Card, joker: boolean, soft = false) {
    if (player === ME) { const c = this.hand.take(card.id); if (c) void this.table.land(c, { from: 'me', joker }); return; }
    if (!joker && !soft) void this.jester.act('play', 0.12); const c = this.jester.takeCard(); this.jester.look(v3(0, TABLE_Y, 0.1), 1.5); const d = joker ? 0.25 : soft ? 0 : 0.45; void tw.wait(d).then(() => { c.setCard(card); void this.table.land(c, { from: 'foe', joker }); });
  }
  private toHand(c: CardMesh) { const p = c.position.clone(), q = c.quaternion.clone(), k = c.card!; tw.kill(c); c.removeFromParent(); void this.hand.add(k, p, q); }
  private toFoe(card: Card) { const c = this.hand.take(card.id); if (!c) return; const p = c.position.clone(), q = c.quaternion.clone(); tw.kill(c); c.removeFromParent(); void this.jester.addCard(p, q); }
  private coins(id: string, delta: number, reason: string, v: View) {
    if (!delta) return; const s = side(id), spot = this.table.coinSpot(s), other = this.table.coinSpot(s === 'me' ? 'foe' : 'me'), bank = v3(0, 1.5, -1.0), total = v.players.find((p) => p.id === id)!.coins; const paid = reason === 'JOKER SLOT' ? v3(0, 2.1, -0.6) : reason === 'Кража' || reason === 'Налог' ? other : bank;
    if (delta > 0) void this.table.flyCoins(paid, spot, delta).then(() => this.table.setCoins(s, total)); else { this.table.setCoins(s, total); void this.table.flyCoins(spot, this.table.cart.position.clone().add(v3(0, 0.1, 0)), -delta); }
    this.ui.float(spot.clone().add(v3(0, 0.10, 0)).project(this.stage.camera), `${delta > 0 ? '+' : '−'}${Math.abs(delta)}`, delta > 0); this.ui.log(`${this.name(id)}: ${delta > 0 ? '+' : '−'}${Math.abs(delta)} (${reason.toLowerCase()})`);
    const buy = /щит|замок|антиджокер|перчатки|проклятие|замедление|удача|перемешивание|билет|стража/i.test(reason) && delta < 0; if (id === FOE) { if (delta < 0 && !buy) { this.snd.hit(); if (delta <= -60) void this.jester.act('lose'); else this.jester.mood('sad'); this.quip('hit', 0.6); } else if (delta > 0) { this.jester.mood('grin'); this.quip(reason === 'Кража' ? 'raid' : 'gain', 0.35); if (delta >= 150) void this.jester.act('win'); } } else if (delta < 0 && !buy) { this.snd.hit(); this.rig.shake(0.003); this.jester.mood('evil'); this.quip('raid', 0.4); }
  }
  /** купленный предмет вылетает из тележки к владельцу */
  private bought(item: ItemId, player: string) {
    const img = new Image(), c = document.createElement('canvas'); c.width = c.height = 192; const g = c.getContext('2d')!, t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; g.fillStyle = '#1b0f16'; g.strokeStyle = '#e0b45c'; g.lineWidth = 7; g.beginPath(); g.arc(96, 96, 88, 0, 7); g.fill(); g.stroke();
    img.onload = () => { g.drawImage(img, 41, 41, 110, 110); t.needsUpdate = true; }; img.src = 'data:image/svg+xml,' + encodeURIComponent(ICON[item].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="110" height="110" ').replace('currentColor', '#f6d58c'));
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })), a = this.table.cart.position.clone().add(v3(0, 0.18, 0)), b = this.table.coinSpot(side(player)).add(v3(0, 0.12, 0)); this.stage.scene.add(s); this.snd.win(); void tw.run(1.3, (k) => { const u = ease.io(Math.max(0, (k - 0.35) / 0.65)); s.position.lerpVectors(a, b, u); s.position.y += 0.22 * Math.min(1, k * 4) * (1 - u) + Math.sin(Math.PI * u) * 0.12; s.scale.setScalar(0.17 * Math.min(1, k * 5) * (1 - 0.6 * u)); s.material.opacity = k > 0.9 ? (1 - k) * 10 : 1; }, ease.lin).then(() => { s.removeFromParent(); s.material.dispose(); t.dispose(); });
  }
}
