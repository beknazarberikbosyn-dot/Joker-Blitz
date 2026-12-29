import { BOT_REACTION, CONFIG, type Difficulty } from './config';
import { POWER, isJoker } from './cards';
import type { MatchServer } from './match';
import type { Card, GameEvent, ItemId, View } from './types';

/** Джестер-соперник. Видит только то, что видел бы живой игрок: собственную руку и публичное состояние. */
export class JesterBot {
  private actAt = Infinity; private pressAt = Infinity; private aim = '';
  constructor(private srv: MatchServer, readonly id: string, public level: Difficulty) { srv.on(id, (e, v) => this.onEvent(e, v)); }
  private onEvent(e: GameEvent, v: View) {
    const r = this.srv.rng;
    if (e.t === 'turn') this.actAt = e.player === this.id ? this.srv.now + r.range(1500, 3400) + (v.phase === 'turn' && v.turnLeft > v.turnMs ? 1500 : 0) : Infinity;
    if (e.t === 'joker') this.actAt = Infinity;
    if (e.t === 'reactionOpen') { const [m, s] = BOT_REACTION[this.level]; this.pressAt = this.srv.now + Math.max(240, r.gauss(m, s)); }
    if (e.t === 'reactionResult') this.pressAt = Infinity;
  }
  tick() {
    if (this.srv.now >= this.pressAt) { this.pressAt = Infinity; this.srv.send(this.id, { c: 'react' }); }
    if (this.srv.now >= this.actAt) { this.actAt = Infinity; this.act(); }
  }
  private value(c: Card, v: View): number {
    const me = v.players.find((p) => p.id === this.id)!, foe = v.players.find((p) => p.id === this.aim)!; const r = c.rank, sh = foe.fx.shield ? 0.25 : 1;
    switch (c.suit) {
      case 'S': return (r === 11 ? (v.stage === 2 && !foe.fx.slow ? 70 : 10) : Math.min(foe.coins, POWER.spade(r)) * (r === 1 ? 2 : 1) + (r === 13 ? 40 : 0)) * sh;
      case 'H': return r === 11 ? (me.fx.lock ? 0 : 45) : (r === 1 || r >= 6 ? (me.fx.shield ? 5 : 55) : 8) + (r === 1 || r === 13 ? 40 : 0);
      case 'D': return POWER.diamond(r) * 0.95 + (r === 11 ? 25 : 0);
      case 'C': if (r === 1) return foe.king ? 600 : 110 * sh; if (r === 11) return 75 * sh; if (r === 12) return 70 * sh; if (r === 13) return 90 * sh; if (r >= 9) return 50 * sh; return r >= 6 ? 22 : 6;
      default: return 0;
    }
  }
  private act() {
    const s = this.srv, r = s.rng, v = s.view(this.id), me = v.players.find((p) => p.id === this.id)!, hand = me.hand!, sharp = this.level === 'hard' ? 0.95 : this.level === 'normal' ? 0.8 : 0.55;
    // цель: за большим столом чаще король и богатые, но не всегда один и тот же
    const foes = v.players.filter((p) => p.id !== this.id && p.connected); if (!foes.length) return; this.aim = (foes.length > 1 ? r.weighted(foes.map((p) => [p, 60 + p.coins * (p.king ? 2 : 1)] as [typeof p, number])) : foes[0]!).id;
    const go = (c: Parameters<MatchServer['send']>[1]) => s.send(this.id, c.c === 'play' || c.c === 'buy' || c.c === 'royal' ? { ...c, target: this.aim } : c).ok;
    if (me.royalReady && r.next() < 0.6) go({ c: 'royal' });
    const j = hand.find(isJoker); if (j && v.stage > 1 && r.next() < 0.85 && go({ c: 'joker', card: j.id })) return;
    if (v.stage < 3 && r.next() < 0.32) {
      const want: ItemId[] = me.king && !me.fx.guard ? ['guard', 'tax', 'shield'] : r.shuffle<ItemId>(['shield', 'gloves', 'curse', 'slow', 'luck', 'ticket', 'antijoker']);
      for (const it of want) { const c = s.canBuy(this.id, it); if (c.ok && me.coins - s.price(me, it) > 120 && go({ c: 'buy', item: it })) return; }
    }
    const best = hand.filter((c) => !isJoker(c)).map((c) => ({ c, v: this.value(c, v) * (sharp + r.next() * (1 - sharp) * 2) })).sort((a, b) => b.v - a.v);
    const full = hand.length >= CONFIG.handLimit;
    if (best[0] && (full || best[0].v > 42 || hand.length >= 6 || r.next() < 0.35) && !(hand.length <= 2 && best[0].v < 60) && go({ c: 'play', card: best[0].c.id })) return;
    if (!full && go({ c: 'draw' })) return;
    if (full && go({ c: 'discard', card: (best.at(-1)?.c ?? hand[0]!).id })) return;
    go({ c: 'pass' });
  }
}
