import { CONFIG, type MatchLength } from './config';
import { POWER, QUESTS, SUITS, cardName, describe, isJoker, itemById, makeDeck, needsTarget, shortName, slotOutcome } from './cards';
import { Rng } from './rng';
import { priceOf, shopCheck } from './shop';
import type { Card, Command, Effects, GameEvent, ItemId, Phase, PublicPlayer, Quest, QuestId, Result, SlotOutcome, Sym, View } from './types';

interface Player {
  id: string; name: string; bot: boolean; coins: number; hand: Card[]; fx: Effects; tokens: number; tickets: number; quests: Quest[]; lost: number;
  cooldown: Partial<Record<ItemId, number>>; turns: number; royalUsed: boolean; connected: boolean; streak: { suit: string; n: number }; peeked: Set<number>;
}
export type Listener = (ev: GameEvent, view: View) => void;
const OK: Result = { ok: true };
const no = (why: string): Result => ({ ok: false, why });

/**
 * Авторитетный сервер матча. Клиент присылает только команды, все исходы (карты, реакции, суперигры, барабан) решаются здесь.
 * Время подаётся снаружи через tick(ms), поэтому тот же класс можно запустить и в браузере, и за WebSocket.
 */
export class MatchServer {
  now = 0; phase: Phase = 'deal'; stage: 1 | 2 | 3 = 1; round = 0; turnIdx = -1; king: string | null = null; winner: string | null = null;
  players: Player[] = []; deck: Card[] = []; pile: Card[] = [];
  readonly rng: Rng; readonly stages: [number, number, number];
  private listeners = new Map<string, Listener[]>();
  private until = 0; private turnEnd = 0; private pressed = new Map<string, number>(); private pressRaw = new Map<string, number>(); private penalty = new Map<string, number>(); private openAt = 0; private nextId = 0;
  private slotState: { player: string; outcome: SlotOutcome; delta: number } | null = null; private resumeLeft = 0; private started = false; private drumWinner = ''; private readonly turnMs: number; private readonly lag: number;

  constructor(players: { id: string; name: string; bot?: boolean }[], opts: { seed?: number; length?: MatchLength; turnMs?: number; /** сколько ждать опоздавшие по сети нажатия кнопки */ lag?: number } = {}) {
    this.turnMs = opts.turnMs ?? CONFIG.turnMs; this.lag = opts.lag ?? 0;
    if (players.length < 2 || players.length > 8) throw new Error('В игре участвуют от 2 до 8 игроков');
    const names = players.map((p) => p.name.toUpperCase());
    if (new Set(names).size !== names.length) throw new Error('Никнеймы должны быть уникальными');
    if (names.some((n) => ![...n].length || [...n].length > CONFIG.nicknameMax)) throw new Error('Никнейм: от 1 до 8 символов');
    this.rng = new Rng(opts.seed); this.stages = CONFIG.stages[opts.length ?? 'full'];
    this.players = players.map((p) => ({ id: p.id, name: p.name, bot: !!p.bot, coins: CONFIG.coinsStart, hand: [], fx: { shield: 0, lock: 0, antijoker: false, slow: false, luck: false, discount: false, skip: false, guard: false }, tokens: 0, tickets: 0, lost: 0, cooldown: {}, turns: 0, royalUsed: false, connected: true, streak: { suit: '', n: 0 }, peeked: new Set(), quests: this.rng.shuffle(Object.keys(QUESTS) as QuestId[]).slice(0, 3).map((id) => ({ id, need: QUESTS[id].need, have: 0, done: false })) }));
    this.deck = this.rng.shuffle(makeDeck(CONFIG.jokersStart)); this.nextId = this.deck.length;
  }

  // ---------------------------------------------------------------- подписка и представление
  on(playerId: string, fn: Listener) { this.listeners.set(playerId, [...(this.listeners.get(playerId) ?? []), fn]); }
  private emit(ev: GameEvent, priv?: { only: string; hide: Partial<Record<string, null>> }) {
    for (const [pid, fns] of this.listeners) { const e = priv && pid !== priv.only ? ({ ...ev, ...priv.hide } as GameEvent) : ev; const v = this.view(pid); for (const f of fns) f(e, v); }
  }
  weight(p: Player) { const d = CONFIG.drum; return d.base + p.tickets * d.ticket + p.tokens * d.token + (this.king === p.id ? d.crown : 0); }
  view(me: string): View {
    const T = this.stages.map((s) => s * 1000), ends = [T[0]!, T[0]! + T[1]!, T[0]! + T[1]! + T[2]!], cur = this.players[this.turnIdx];
    const pub = (p: Player): PublicPlayer => ({ id: p.id, name: p.name, bot: p.bot, coins: p.coins, cards: p.hand.length, hand: p.id === me ? [...p.hand] : null, fx: { ...p.fx }, tokens: p.tokens, tickets: p.tickets, quests: p.id === me ? p.quests.map((q) => ({ ...q })) : [], king: this.king === p.id, royalReady: this.king === p.id && !p.royalUsed, connected: p.connected, weight: this.weight(p) });
    const mine = this.players.find((p) => p.id === me), cds: View['cooldowns'] = {};
    if (mine) for (const k of Object.keys(mine.cooldown) as ItemId[]) { const l = mine.cooldown[k]! - mine.turns; if (l > 0) cds[k] = l; }
    return { me, phase: this.phase, stage: this.stage, stageLeft: Math.max(0, ends[this.stage - 1]! - this.now), totalLeft: Math.max(0, ends[2]! - this.now), turn: cur?.id ?? '', turnLeft: this.phase === 'turn' ? Math.max(0, this.turnEnd - this.now) : 0, round: this.round, deck: this.deck.length, discard: this.pile.at(-1) ?? null, players: this.players.map(pub), cooldowns: cds, turnMs: this.turnMs, stageMs: T[this.stage - 1]! };
  }
  get(id: string) { return this.players.find((p) => p.id === id)!; }
  private alive() { return this.players.filter((p) => p.connected); }

  // ---------------------------------------------------------------- ход времени
  start() {
    this.started = true; this.emit({ t: 'start' });
    for (const p of this.players) { p.hand = this.deck.splice(0, CONFIG.handStart); this.emit({ t: 'deal', player: p.id, cards: [...p.hand], count: p.hand.length }, { only: p.id, hide: { cards: null } }); }
    this.phase = 'deal'; this.until = this.now + 3200; this.turnIdx = this.rng.int(this.players.length) - 1;
  }
  tick(dt: number) {
    if (!this.started || this.phase === 'over') return;
    this.now += dt; const s1 = this.stages[0] * 1000, s2 = s1 + this.stages[1] * 1000, s3 = s2 + this.stages[2] * 1000;
    const idle = this.phase === 'turn' || this.phase === 'resolve' || this.phase === 'deal';
    if (idle && this.stage === 1 && this.now >= s1) this.enterStage(2);
    else if (idle && this.stage === 2 && this.now >= s2) this.enterStage(3);
    if (idle && this.stage === 3 && this.now >= s3) return this.royalDrum();
    switch (this.phase) {
      case 'deal': case 'resolve': if (this.now >= this.until) this.nextTurn(); break;
      case 'turn': if (this.now >= this.turnEnd) this.timeout(); break;
      case 'arming': if (this.now >= this.until) { this.phase = 'reaction'; this.openAt = this.now; const slowed = this.alive().filter((p) => p.fx.slow); for (const p of slowed) { p.fx.slow = false; this.penalty.set(p.id, (this.penalty.get(p.id) ?? 0) + CONFIG.reaction.slow); } this.emit({ t: 'reactionOpen', slowed: slowed.map((p) => p.id) }); } break;
      case 'reaction': this.checkReaction(); break;
      case 'slot': if (this.now >= this.until) this.finishSlot(); break;
      case 'drum': if (this.now >= this.until) this.finish(); break;
    }
  }
  private enterStage(n: 2 | 3) {
    this.stage = n;
    if (n === 2) { for (let i = 0; i < CONFIG.jokersRush; i++) this.deck.splice(this.rng.int(Math.min(this.deck.length, 26) + 1), 0, { id: this.nextId++, suit: null, rank: i % 2 }); }
    this.emit({ t: 'stage', n });
    if (this.phase === 'turn') this.turnEnd += 3000; else this.until = Math.max(this.until, this.now + 2500);
  }
  private nextTurn() {
    const n = this.players.length;
    for (let i = 0; i < n; i++) {
      this.turnIdx++;
      if (this.turnIdx % n === 0) this.newRound();
      this.turnIdx %= n; const p = this.players[this.turnIdx]!;
      if (!p.connected) continue;
      p.turns++;
      if (p.fx.lock > 0 && --p.fx.lock === 0) this.emit({ t: 'fx', player: p.id, fx: 'lock', on: false });
      if (p.fx.skip) { p.fx.skip = false; this.phase = 'resolve'; this.until = this.now + 1500; this.emit({ t: 'skip', player: p.id }); return; }
      this.phase = 'turn'; this.turnEnd = this.now + this.turnMs; this.emit({ t: 'turn', player: p.id }); return;
    }
  }
  private newRound() {
    this.round++; this.emit({ t: 'round', n: this.round });
    if (this.king && this.round > 1) this.coins(this.get(this.king), CONFIG.king.perRound, 'Доход короля');
  }
  private timeout() {
    const p = this.players[this.turnIdx]!;
    if (p.hand.length >= CONFIG.handLimit) { this.discard(p, this.rng.pick(p.hand.filter((c) => !isJoker(c)).length ? p.hand.filter((c) => !isJoker(c)) : p.hand), true); } else this.emit({ t: 'pass', player: p.id, timeout: true });
    this.endTurn();
  }
  private endTurn(extra = 0) { this.phase = 'resolve'; this.until = this.now + CONFIG.resolveMs + extra; }

  // ---------------------------------------------------------------- команды
  send(pid: string, cmd: Command): Result {
    const p = this.get(pid);
    if (!p || !p.connected || this.phase === 'over') return no('Матч недоступен');
    if (cmd.c === 'leave') return this.leave(p);
    if (cmd.c === 'react') return this.react(p, cmd.ms);
    if (this.phase !== 'turn' || this.players[this.turnIdx] !== p) return no('Сейчас не ваш ход');
    const card = 'card' in cmd ? p.hand.find((c) => c.id === cmd.card) : undefined;
    if ('card' in cmd && !card) return no('Этой карты нет на руке');
    const foes = this.alive().filter((x) => x !== p), target = ('target' in cmd && cmd.target ? foes.find((f) => f.id === cmd.target) : foes[0]) ?? null;
    switch (cmd.c) {
      case 'draw': {
        if (p.hand.length >= CONFIG.handLimit) return no('На руке максимум 8 карт: сыграйте или сбросьте одну');
        this.draw(p); this.endTurn(); return OK;
      }
      case 'pass': if (p.hand.length >= CONFIG.handLimit) return no('На руке 8 карт: сыграйте или сбросьте одну'); this.emit({ t: 'pass', player: p.id }); this.endTurn(-700); return OK;
      case 'discard': if (p.hand.length < CONFIG.handLimit) return no('Сбрасывать можно только при 8 картах'); this.discard(p, card!, false); this.endTurn(-300); return OK;
      case 'play': if (isJoker(card!)) return no('Джокер выкладывается отдельно'); this.play(p, card!, target); return OK;
      case 'joker': {
        if (!isJoker(card!)) return no('Это не джокер');
        if (this.stage === 1) return no('Джокеры оживут в стадии JOKER RUSH');
        this.take(p, card!); this.pile.push(card!); this.resumeLeft = Math.max(8000, this.turnEnd - this.now); this.pressed.clear(); this.pressRaw.clear(); this.penalty.clear();
        this.phase = 'arming'; this.until = this.now + this.rng.range(CONFIG.reaction.armMin, CONFIG.reaction.armMax); this.emit({ t: 'joker', player: p.id, card: card! }); return OK;
      }
      case 'buy': return this.buy(p, cmd.item, target);
      case 'royal': {
        if (this.king !== p.id) return no('Нужна корона'); if (p.royalUsed) return no('Воля короля уже использована'); if (!target) return no('Нет цели');
        p.royalUsed = true; target.fx.skip = true; this.emit({ t: 'royal', player: p.id, target: target.id }); return OK; // не тратит ход
      }
    }
  }
  private take(p: Player, c: Card) { p.hand.splice(p.hand.indexOf(c), 1); p.peeked.delete(c.id); }
  private pull(): Card {
    if (!this.deck.length) { const top = this.pile.pop(); this.deck = this.rng.shuffle(this.pile); this.pile = top ? [top] : []; if (!this.deck.length && top) { this.deck = [top]; this.pile = []; } this.emit({ t: 'reshuffle' }); }
    return this.deck.shift()!;
  }
  private draw(p: Player, auto = false) { const c = this.pull(); if (!c) return; p.hand.push(c); this.emit({ t: 'draw', player: p.id, card: c, auto }, { only: p.id, hide: { card: null } }); }
  private discard(p: Player, c: Card, forced: boolean) { this.take(p, c); this.pile.push(c); this.emit({ t: 'discard', player: p.id, card: c, forced }); }
  private coins(p: Player, delta: number, reason: string, track = true): number {
    const real = delta < 0 ? -Math.min(p.coins, -delta) : Math.round(delta); p.coins += real; if (real < 0 && track) p.lost += -real;
    this.emit({ t: 'coins', player: p.id, delta: real, reason }); const q = p.quests.find((x) => x.id === 'rich' && !x.done); if (q) { q.have = Math.max(q.have, p.coins); this.quest(p, 'rich', 0); } return real;
  }
  private setFx(p: Player, k: keyof Effects, v: number | boolean) { (p.fx as unknown as Record<string, number | boolean>)[k] = v; this.emit({ t: 'fx', player: p.id, fx: k, on: !!v }); }
  private token(p: Player, n: number, reason: string) { p.tokens += n; this.emit({ t: 'token', player: p.id, n, reason }); }
  private quest(p: Player, id: QuestId, add: number) { const q = p.quests.find((x) => x.id === id); if (!q || q.done) return; q.have = Math.min(q.need, q.have + add); if (q.have >= q.need) { q.done = true; this.emit({ t: 'quest', player: p.id, quest: id }); this.token(p, 1, 'Задание выполнено'); } }
  /** щит гасит любую атаку; замок отдельно закрывает карты */
  private guarded(t: Player, cards: boolean): boolean {
    if (cards && t.fx.lock > 0) { this.emit({ t: 'blocked', player: t.id, by: 'lock' }); return true; }
    if (t.fx.shield > 0) { t.fx.shield--; this.emit({ t: 'blocked', player: t.id, by: 'shield' }); return true; }
    return false;
  }
  private loseCard(t: Player) { if (t.hand.length) this.discard(t, this.rng.pick(t.hand), true); }
  private stealCard(from: Player, to: Player) {
    if (!from.hand.length || to.hand.length >= CONFIG.handLimit) return;
    const c = this.rng.pick(from.hand); this.take(from, c); to.hand.push(c);
    for (const [pid, fns] of this.listeners) { const v = this.view(pid); for (const f of fns) f({ t: 'steal', from: from.id, to: to.id, card: pid === from.id || pid === to.id ? c : null }, v); }
  }
  private play(p: Player, c: Card, t: Player | null) {
    const r = c.rank; if (needsTarget(c) && !t) return;
    this.take(p, c); this.pile.push(c); this.emit({ t: 'play', player: p.id, card: c, target: needsTarget(c) ? t!.id : null, text: describe(c) });
    const heal = () => { const v = Math.min(p.lost, POWER.heal(r)); p.lost -= v; const got = Math.max(v, r >= 2 && r <= 5 ? 5 : 0); if (got) this.coins(p, got, 'Восстановление'); };
    const raid = (n: number) => { const l = -this.coins(t!, -n, cardName(c)); this.quest(p, 'raid', l); return l; };
    switch (c.suit) {
      case 'S':
        if (this.guarded(t!, false)) break;
        if (r === 11) this.setFx(t!, 'slow', true); else if (r === 1) { const l = raid(POWER.spade(1)); if (l) this.coins(p, l, 'Кража'); } else { raid(POWER.spade(r)); if (r === 13 && !(t!.fx.lock > 0 && this.guarded(t!, true))) this.loseCard(t!); }
        break;
      case 'H':
        if (r === 11) { p.fx.lock = CONFIG.lockRounds + 1; this.emit({ t: 'fx', player: p.id, fx: 'lock', on: true }); break; }
        if (r === 1 || r >= 6) this.setFx(p, 'shield', Math.max(p.fx.shield, r === 1 || r === 13 ? 2 : 1));
        if (r === 1) { p.fx.slow = false; p.fx.skip = false; }
        heal(); break;
      case 'D': this.coins(p, POWER.diamond(r), cardName(c)); if (r === 11) this.setFx(p, 'discount', true); break;
      case 'C': {
        if (r >= 2 && r <= 5) { const cs = this.rng.shuffle([...t!.hand]).slice(0, r - 1); this.emit({ t: 'peek', player: p.id, target: t!.id, cards: cs }, { only: p.id, hide: { cards: null } }); break; }
        if (r === 1 && this.king === t!.id) { this.tryStealCrown(p, t!); break; }
        if (this.guarded(t!, r !== 11)) break;
        if (r === 11) this.setFx(t!, 'skip', true);
        else if (r === 12) this.stealCard(t!, p); else if (r === 1) { this.stealCard(t!, p); this.stealCard(t!, p); } else if (r === 13) { this.loseCard(t!); this.loseCard(t!); } else if (r >= 9) this.loseCard(t!);
        else if (p.hand.length && t!.hand.length) {
          const a = this.rng.pick(p.hand), b = this.rng.pick(t!.hand); this.take(p, a); this.take(t!, b); p.hand.push(b); t!.hand.push(a);
          for (const [pid, fns] of this.listeners) { const v = this.view(pid), mine = pid === p.id, his = pid === t!.id; for (const f of fns) f({ t: 'swap', a: p.id, b: t!.id, got: mine || his ? b : null, gave: mine || his ? a : null }, v); }
        }
      }
    }
    const qk = ({ S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' } as const)[c.suit!]; this.quest(p, qk, 1);
    p.streak = p.streak.suit === c.suit ? { suit: c.suit!, n: p.streak.n + 1 } : { suit: c.suit!, n: 1 };
    if (p.streak.n === 3) { p.streak.n = 0; this.token(p, 1, 'Комбо: три карты одной масти'); }
    this.endTurn(900);
  }
  private tryStealCrown(p: Player, k: Player) {
    if (k.fx.guard) { k.fx.guard = false; this.emit({ t: 'blocked', player: k.id, by: 'guard' }); this.emit({ t: 'crownDefended', king: k.id, by: p.id }); return; }
    if (this.guarded(k, false)) { this.emit({ t: 'crownDefended', king: k.id, by: p.id }); return; }
    if (this.rng.next() < CONFIG.king.stealChance) this.giveCrown(p, 'theft'); else this.emit({ t: 'crownDefended', king: k.id, by: p.id });
  }
  private giveCrown(p: Player, reason: 'slot' | 'theft' | 'drum') { const from = this.king; if (from === p.id && reason !== 'drum') return; this.king = p.id; if (from !== p.id) { p.royalUsed = false; if (from) this.get(from).fx.guard = false; } this.emit({ t: 'crown', to: p.id, from: from === p.id ? null : from, reason }); }

  // ---------------------------------------------------------------- магазин
  price(p: { fx: Effects }, id: ItemId) { return priceOf(p.fx, id); }
  canBuy(pid: string, id: ItemId): Result { return shopCheck(this.view(pid), id); }
  private buy(p: Player, id: ItemId, t: Player | null): Result {
    const can = this.canBuy(p.id, id); if (!can.ok) return can; const it = itemById(id); if (it.target && !t) return no('Нет цели');
    const cost = this.price(p, id); if (p.fx.discount) p.fx.discount = false; p.cooldown[id] = p.turns + CONFIG.itemCooldownTurns;
    this.emit({ t: 'buy', player: p.id, item: id, target: it.target ? t!.id : null }); this.coins(p, -cost, it.name, false); this.quest(p, 'shop', 1);
    switch (id) {
      case 'shield': this.setFx(p, 'shield', 1); break;
      case 'lock': p.fx.lock = CONFIG.lockRounds + 1; this.emit({ t: 'fx', player: p.id, fx: 'lock', on: true }); break;
      case 'antijoker': case 'luck': case 'guard': this.setFx(p, id, true); break;
      case 'gloves': if (!this.guarded(t!, false)) { const l = -this.coins(t!, -100, 'Воровские перчатки'); if (l) this.coins(p, l, 'Кража'); this.quest(p, 'raid', l); } break;
      case 'curse': if (!this.guarded(t!, true)) this.loseCard(t!); break;
      case 'slow': if (!this.guarded(t!, false)) this.setFx(t!, 'slow', true); break;
      case 'reshuffle': { this.discard(p, this.rng.pick(p.hand), true); this.draw(p, true); break; }
      case 'ticket': p.tickets++; break;
      case 'tax': for (const f of this.alive()) if (f !== p) { const l = -this.coins(f, -150, 'Королевский налог'); if (l) this.coins(p, l, 'Налог'); this.quest(p, 'raid', l); } break;
    }
    this.endTurn(600); return OK;
  }

  // ---------------------------------------------------------------- джокер, реакция, суперигра
  /** ms: время реакции по часам игрока. Сервер принимает его только в пределах сетевой задержки; отрицательное значит «нажал до сигнала» */
  private react(p: Player, ms?: number): Result {
    if (this.phase === 'arming' || (this.phase === 'reaction' && ms !== undefined && ms < 0)) { if (this.penalty.has(p.id)) return no('Рано!'); this.penalty.set(p.id, CONFIG.reaction.falseStart); this.emit({ t: 'falseStart', player: p.id }); return no('Рано!'); }
    if (this.phase !== 'reaction') return no('Кнопка неактивна');
    if (this.pressed.has(p.id)) return no('Уже нажато');
    // побеждает время регистрации на сервере, а не анимация у клиента
    const raw = this.now - this.openAt, own = ms === undefined || !this.lag ? raw : Math.min(raw, Math.max(ms, raw - 2 * this.lag, 0)), t = own + (this.penalty.get(p.id) ?? 0);
    this.pressed.set(p.id, this.openAt + t); this.pressRaw.set(p.id, t); this.emit({ t: 'press', player: p.id }); return OK;
  }
  private checkReaction() {
    const best = [...this.pressed].sort((a, b) => a[1] - b[1])[0];
    if (best && (best[1] + this.lag <= this.now || this.pressed.size === this.alive().length && best[1] <= this.now)) {
      const p = this.get(best[0]); this.emit({ t: 'reactionResult', winner: p.id, ms: Object.fromEntries(this.pressRaw) }); this.quest(p, 'react', 1); this.token(p, 1, 'Победа в реакции'); this.spin(p);
    } else if (this.now >= this.openAt + CONFIG.reaction.window + this.lag) { this.emit({ t: 'reactionResult', winner: null, ms: {} }); this.resumeTurn(); }
  }
  rollReels(): Sym[] {
    const r = this.rng, o = CONFIG.slot.odds, out = r.weighted(Object.entries(o) as [SlotOutcome, number][]), s = r.shuffle([...SUITS]);
    if (out === 'crown') return ['J', 'J', 'J', 'J'];
    if (out === 'four') return [s[0]!, s[0]!, s[0]!, s[0]!];
    if (out === 'three') return r.shuffle<Sym>([s[0]!, s[0]!, s[0]!, r.pick<Sym>([s[1]!, s[2]!, s[3]!, 'J'])]);
    const all = r.shuffle<Sym>([...SUITS, 'J']);
    if (out === 'none') return all.slice(0, 4);
    for (;;) { const x = [0, 1, 2, 3].map(() => r.pick<Sym>([...SUITS, 'J'])); if (slotOutcome(x) === 'pair') return x; }
  }
  private spin(p: Player) {
    const reels = this.rollReels(), outcome = slotOutcome(reels), S = CONFIG.slot, luck = p.fx.luck ? S.luck : 1;
    const delta = outcome === 'four' ? S.four * luck : outcome === 'three' ? S.three * luck : outcome === 'none' ? S.lose : 0;
    this.slotState = { player: p.id, outcome, delta }; this.phase = 'slot'; this.until = this.now + CONFIG.slotMs; this.emit({ t: 'slot', player: p.id, reels, outcome, delta });
  }
  private finishSlot() {
    const { player, outcome, delta } = this.slotState!, p = this.get(player); this.slotState = null; p.fx.luck = false; let saved = false;
    if (outcome === 'none' && p.fx.antijoker) { p.fx.antijoker = false; saved = true; }
    if (!p.connected) { this.emit({ t: 'slotEnd', player, outcome: 'pair', delta: 0, saved: false }); this.resumeTurn(); return; } // победитель вышел, пока крутились барабаны
    this.emit({ t: 'slotEnd', player, outcome, delta: saved ? 0 : delta, saved });
    if (saved) this.emit({ t: 'blocked', player, by: 'antijoker' }); else if (delta) this.coins(p, delta, 'JOKER SLOT');
    if (outcome === 'crown') { if (this.king === p.id) this.coins(p, CONFIG.slot.four, 'Корона уже твоя'); else this.giveCrown(p, 'slot'); } // действующему королю вместо второй короны монеты
    if (outcome === 'three' || outcome === 'four') this.token(p, 1, 'Комбинация в суперигре');
    this.resumeTurn(outcome === 'crown' ? 5200 : 2600);
  }
  /** джокер не тратит ход: владелец хода продолжает */
  private resumeTurn(pause = 1200) { const cur = this.players[this.turnIdx]!; if (!cur.connected) { this.endTurn(); return; } this.phase = 'turn'; this.turnEnd = this.now + this.resumeLeft + pause; this.emit({ t: 'turn', player: cur.id }); }

  // ---------------------------------------------------------------- финал
  private leave(p: Player): Result {
    p.connected = false; this.pile.push(...p.hand); p.hand = []; this.pressed.delete(p.id); this.pressRaw.delete(p.id); this.penalty.delete(p.id); if (this.king === p.id) this.king = null; this.emit({ t: 'leave', player: p.id });
    const rest = this.alive(); if (this.phase === 'drum' || !rest.length) return OK; // барабан уже решил исход
    if (rest.length === 1) { this.drumWinner = rest[0]!.id; this.finish(); } else if (this.phase === 'turn' && this.players[this.turnIdx] === p) this.endTurn(); return OK;
  }
  private royalDrum() {
    const a = this.alive(), w = this.rng.weighted(a.map((p) => [p, this.weight(p)] as [Player, number])); this.drumWinner = w.id; this.phase = 'drum'; this.until = this.now + CONFIG.drum.ms;
    const used = new Set<string>(); const entries = a.map((p, i) => { let s = shortName(p.name); if (used.has(s)) s = [...s].slice(0, 3).join('') + (i + 1); used.add(s); return { player: p.id, name: p.name.toUpperCase(), short: s, weight: this.weight(p) }; });
    this.emit({ t: 'drum', entries, winner: w.id });
  }
  private finish() { const w = this.get(this.drumWinner); this.giveCrown(w, 'drum'); this.winner = w.id; this.phase = 'over'; this.emit({ t: 'end', winner: w.id }); }
}
