import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/engine/config';
import { POWER, describe as text, makeDeck, slotOutcome } from '../src/engine/cards';
import { MatchServer } from '../src/engine/match';
import { JesterBot } from '../src/engine/bot';
import type { Card, GameEvent, Sym } from '../src/engine/types';

const mk = (seed = 1, len: 'full' | 'quick' = 'quick') => { const s = new MatchServer([{ id: 'a', name: 'BEKA' }, { id: 'j', name: 'JESTER', bot: true }], { seed, length: len }); const log: GameEvent[] = []; s.on('a', (e) => log.push(e)); return { s, log }; };
const run = (s: MatchServer, ms: number, step = 20) => { for (let t = 0; t < ms; t += step) s.tick(step); };
const toTurn = (s: MatchServer, id: string) => { for (let i = 0; i < 5000 && !(s.phase === 'turn' && s.view(id).turn === id); i++) { const v = s.view('a'); if (s.phase === 'turn' && v.turn !== id) s.send(v.turn, s.get(v.turn).hand.length >= 8 ? { c: 'discard', card: s.get(v.turn).hand[0]!.id } : { c: 'pass' }); s.tick(50); } };
const give = (s: MatchServer, id: string, suit: Card['suit'], rank: number) => { const c = { id: 9000 + Math.floor(Math.random() * 1e6), suit, rank }; s.get(id).hand.push(c); return c; };
const rush = (s: MatchServer) => { while (s.stage < 2) s.tick(500); };

describe('корона', () => {
  it('четыре джокера у действующего короля дают монеты вместо второй короны', () => {
    const { s, log } = mk(5); s.start(); rush(s); toTurn(s, 'a'); s.king = 'a'; s.rollReels = () => ['J', 'J', 'J', 'J'] as Sym[]; const before = s.get('a').coins, j = give(s, 'a', null, 0); s.send('a', { c: 'joker', card: j.id });
    for (let i = 0; i < 1000 && s.phase !== 'slot'; i++) { s.tick(20); if (s.phase === 'reaction') s.send('a', { c: 'react' }); }
    run(s, CONFIG.slotMs + 100); expect(s.king).toBe('a'); expect(s.get('a').coins).toBe(before + CONFIG.slot.four); expect(log.some((e) => e.t === 'crown')).toBe(false);
  });
});
describe('старт', () => {
  it('2–8 игроков, 6 карт, равные монеты, корона ничья', () => {
    expect(() => new MatchServer([{ id: 'a', name: 'A' }])).toThrow(); expect(() => new MatchServer([{ id: 'a', name: 'ДЛИННЫЙНИК' }, { id: 'b', name: 'B' }])).toThrow(); expect(() => new MatchServer([{ id: 'a', name: 'x' }, { id: 'b', name: 'X' }])).toThrow();
    const { s } = mk(); s.start(); expect(s.players.map((p) => p.hand.length)).toEqual([6, 6]); expect(new Set(s.players.map((p) => p.coins)).size).toBe(1); expect(s.king).toBeNull(); expect(makeDeck(4)).toHaveLength(56);
  });
  it('чужие карты не уходят клиенту', () => { const { s, log } = mk(); s.start(); expect(s.view('a').players[1]!.hand).toBeNull(); expect(log.find((e) => e.t === 'deal' && e.player === 'j')).toMatchObject({ cards: null, count: 6 }); });
});
describe('ход', () => {
  it('лимит 8 карт: нельзя брать и пасовать, можно сбросить', () => { const { s } = mk(); s.start(); toTurn(s, 'a'); give(s, 'a', 'S', 2); give(s, 'a', 'S', 3); while (s.get('a').hand.length > 8) s.get('a').hand.pop(); expect(s.send('a', { c: 'draw' }).ok).toBe(false); expect(s.send('a', { c: 'pass' }).ok).toBe(false); expect(s.send('a', { c: 'discard', card: s.get('a').hand[0]!.id }).ok).toBe(true); expect(s.get('a').hand).toHaveLength(7); });
  it('одна обычная карта за ход', () => { const { s } = mk(); s.start(); toTurn(s, 'a'); const x = give(s, 'a', 'D', 8), y = give(s, 'a', 'D', 9); expect(s.send('a', { c: 'play', card: x.id }).ok).toBe(true); expect(s.get('a').coins).toBe(550); expect(s.send('a', { c: 'play', card: y.id }).ok).toBe(false); });
  it('7♠ отнимает 30, щит 9♥ блокирует', () => { const { s } = mk(); s.start(); expect(POWER.spade(7)).toBe(30); toTurn(s, 'a'); s.send('a', { c: 'play', card: give(s, 'a', 'S', 7).id }); expect(s.get('j').coins).toBe(470); toTurn(s, 'j'); s.send('j', { c: 'play', card: give(s, 'j', 'H', 9).id }); expect(s.get('j').fx.shield).toBe(1); toTurn(s, 'a'); const b = s.get('j').coins; s.send('a', { c: 'play', card: give(s, 'a', 'S', 13).id }); expect(s.get('j').coins).toBe(b); expect(s.get('j').fx.shield).toBe(0); });
  it('баланс не уходит в минус', () => { const { s } = mk(); s.start(); s.get('j').coins = 20; toTurn(s, 'a'); s.send('a', { c: 'play', card: give(s, 'a', 'S', 12).id }); expect(s.get('j').coins).toBe(0); });
  it('пустая колода пополняется из сброса, карты не теряются', () => { const { s } = mk(3); s.start(); const n = () => s.deck.length + s.pile.length + s.players.reduce((k, p) => k + p.hand.length, 0); expect(n()).toBe(56); s.pile = s.deck.splice(0); toTurn(s, 'a'); s.get('a').hand.length > 7 && s.get('a').hand.pop(); expect(s.send('a', { c: 'draw' }).ok).toBe(true); expect(n()).toBe(56); });
  it('у каждой карты есть описание', () => { for (const c of makeDeck(2)) expect(text(c).length).toBeGreaterThan(8); });
});
describe('джокер и реакция', () => {
  const arm = (seed = 5) => { const m = mk(seed); m.s.start(); rush(m.s); toTurn(m.s, 'a'); const c = give(m.s, 'a', null, 0); expect(m.s.send('a', { c: 'joker', card: c.id }).ok).toBe(true); return m; };
  it('запечатан до JOKER RUSH', () => { const { s } = mk(); s.start(); toTurn(s, 'a'); expect(s.send('a', { c: 'joker', card: give(s, 'a', null, 0).id }).ok).toBe(false); });
  it('побеждает раннее серверное время', () => { const { s, log } = arm(); while (s.phase === 'arming') s.tick(20); run(s, 100); s.send('j', { c: 'react' }); s.send('a', { c: 'react' }); s.tick(1); expect(log.find((e) => e.t === 'reactionResult')).toMatchObject({ winner: 'j' }); expect(s.phase).toBe('slot'); });
  it('замедление и фальстарт добавляют штраф', () => { const { s, log } = arm(); s.send('a', { c: 'react' }); while (s.phase === 'arming') s.tick(20); s.send('a', { c: 'react' }); run(s, 300); s.send('j', { c: 'react' }); run(s, 400); expect(log.find((e) => e.t === 'reactionResult')).toMatchObject({ winner: 'j' }); });
  it('5 секунд без нажатия: суперигра сгорает, ход продолжается', () => { const { s, log } = arm(); while (s.phase === 'arming') s.tick(20); run(s, 5100); expect(log.find((e) => e.t === 'reactionResult')).toMatchObject({ winner: null }); expect(s.phase).toBe('turn'); expect(s.view('a').turn).toBe('a'); });
});
describe('JOKER SLOT', () => {
  it('таблица результатов', () => { const o = (x: string) => slotOutcome([...x] as Sym[]); expect(o('JJJJ')).toBe('crown'); expect(o('HHHH')).toBe('four'); expect(o('HHHJ')).toBe('three'); expect(o('HHSS')).toBe('pair'); expect(o('HHSJ')).toBe('pair'); expect(o('JJJH')).toBe('pair'); expect(o('SHDJ')).toBe('none'); expect(o('SHDC')).toBe('none'); });
  it('частоты соответствуют конфигу', () => { const { s } = mk(9); const n: Record<string, number> = {}; for (let i = 0; i < 20000; i++) { const k = slotOutcome(s.rollReels()); n[k] = (n[k] ?? 0) + 1; } for (const [k, p] of Object.entries(CONFIG.slot.odds)) expect(n[k]! / 20000).toBeCloseTo(p, 1); });
});
describe('магазин и финал', () => {
  it('повторная покупка недоступна, пока эффект активен; в финале закрыт', () => { const { s } = mk(); s.start(); toTurn(s, 'a'); s.get('a').coins = 5000; expect(s.send('a', { c: 'buy', item: 'shield' }).ok).toBe(true); expect(s.get('a').coins).toBe(4900); toTurn(s, 'a'); expect(s.send('a', { c: 'buy', item: 'shield' }).ok).toBe(false); expect(s.canBuy('a', 'tax').ok).toBe(false); while (s.stage < 3) s.tick(500); expect(s.canBuy('a', 'luck').ok).toBe(false); });
  it('ушедший игрок исключается из барабана', () => { const s = new MatchServer(['a', 'b', 'c'].map((x) => ({ id: x, name: x })), { seed: 2, length: 'quick' }); let d: GameEvent | null = null; s.on('a', (e) => { if (e.t === 'drum') d = e; }); s.start(); s.send('b', { c: 'leave' }); run(s, 400_000, 100); expect((d as unknown as { entries: { player: string }[] }).entries.map((e) => e.player)).toEqual(['a', 'c']); expect(s.phase).toBe('over'); });
  it('200 полных партий бот против бота доигрываются без нарушений', () => {
    const wins: Record<string, number> = { a: 0, j: 0 }; let crowns = 0, slots = 0;
    for (let g = 0; g < 200; g++) {
      const { s, log } = mk(100 + g, 'full'); const bots = [new JesterBot(s, 'a', 'normal'), new JesterBot(s, 'j', 'normal')]; s.start();
      for (let i = 0; i < 20000 && s.phase !== 'over'; i++) { s.tick(50); bots.forEach((b) => b.tick()); for (const p of s.players) { if (p.coins < 0) throw new Error('минус'); if (p.hand.length > 8) throw new Error('больше 8 карт'); } }
      expect(s.phase).toBe('over'); expect(s.winner).toBe(s.king); wins[s.winner!]!++; crowns += log.filter((e) => e.t === 'crown' && e.reason === 'slot').length; slots += log.filter((e) => e.t === 'slot').length;
      expect(s.now / 60000).toBeGreaterThan(10); expect(s.now / 60000).toBeLessThan(15);
    }
    console.log({ wins, slotsPerGame: slots / 200, crownsPerGame: crowns / 200 }); expect(wins.a).toBeGreaterThan(60); expect(wins.j).toBeGreaterThan(60); expect(slots / 200).toBeGreaterThan(3);
  }, 60_000);
});
