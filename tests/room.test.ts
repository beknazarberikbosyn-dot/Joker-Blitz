import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RoomHost } from '../src/net/host';
import { RoomGuest, type GuestEvents } from '../src/net/guest';
import { PROTO, cleanCode, makeCode, pair, type Params, type ToGuest, type ToHost, type Wire } from '../src/net/protocol';
import type { GameEvent } from '../src/engine/types';
import { isSkin, skinsOf } from '../src/skins';

const P: Params = { seats: 3, length: 'quick', turn: 15, bots: false };
let clock = 0; beforeEach(() => { clock = 0; vi.useFakeTimers(); vi.stubGlobal('window', globalThis); });
const player = async (h: RoomHost, name: string, token = name) => {
  const log: GameEvent[] = [], notes: string[] = [], said: string[] = [], wires: Wire<ToHost, ToGuest>[] = []; let up = true;
  const g = new RoomGuest(async () => { if (!up) throw new Error('нет сети'); const [a, b] = pair<ToHost, ToGuest>(); wires.push(a); h.accept(b); return a; }, token, () => clock);
  g.on = { lobby() {}, start() { said.push('start'); }, event: (e) => log.push(e), resync: () => said.push('resync'), emote: (id, e) => said.push(`${id}:${e}`), pose: (id, p) => said.push(`${id}:${p?.s}`), note: (t) => notes.push(t), refuse: (t) => notes.push(t), link: (s) => said.push(s), closed: (w) => said.push('closed ' + w) } satisfies GuestEvents;
  await g.join(name, 'king'); return { g, log, notes, said, cut: () => { const w = wires.at(-1)!; w.close(); w.onclose(); }, net: (on: boolean) => { up = on; } };
};
const run = async (h: RoomHost, ms: number, step = 50) => { for (let t = 0; t < ms; t += step) { clock += step; h.tick(step); await vi.advanceTimersByTimeAsync(step); } };

describe('код комнаты', () => {
  it('читается в любой раскладке', () => { expect(cleanCode(' авс-ен ')).toBe('ABCEH'); for (let i = 0; i < 50; i++) { const c = makeCode(); expect(cleanCode(c)).toBe(c); expect(c).toHaveLength(5); } });
});
describe('лобби', () => {
  it('ник до 8 знаков и уникален, скины расходятся, лишним отказано', async () => {
    const h = new RoomHost('ABCEH', P), a = await player(h, 'БЕКА'), b = await player(h, 'БЕКА', 't2'); expect(b.g.lobby.members.map((m) => m.name)).toEqual(['БЕКА', 'БЕКА2']); expect(new Set(b.g.lobby.members.map((m) => m.skin)).size).toBe(2);
    b.g.send({ t: 'prof', name: 'длинныйникнейм', skin: 'exec' }); expect(a.g.lobby.members[1]).toMatchObject({ name: 'ДЛИННЫЙН', skin: 'exec' }); b.g.send({ t: 'prof', name: 'бека' }); expect(b.notes[0]).toContain('занят');
    await player(h, 'В'); await expect(player(h, 'Г')).rejects.toThrow('нет свободных');
  });
  it('параметры и старт только у хозяина, все должны быть готовы', async () => {
    const h = new RoomHost('ABCEH', P), a = await player(h, 'A'); a.g.send({ t: 'start' }); expect(a.notes[0]).toContain('ещё один'); const b = await player(h, 'B');
    b.g.params({ ...P, seats: 8 }); expect(h.params.seats).toBe(3); a.g.params({ ...P, seats: 99, turn: 7 }); expect(h.params).toMatchObject({ seats: 8, turn: 25 });
    b.g.send({ t: 'start' }); expect(h.phase).toBe('lobby'); a.g.send({ t: 'start' }); expect(a.notes.at(-1)).toContain('B'); b.g.send({ t: 'prof', ready: true }); a.g.send({ t: 'start' }); expect(h.phase).toBe('match'); expect(b.said).toContain('start');
    await expect(player(h, 'C')).rejects.toThrow('уже идёт');
  });
  it('жесты и поза приходят остальным, мусор отсеивается', async () => {
    const h = new RoomHost('ABCEH', P), a = await player(h, 'A'), b = await player(h, 'B'); a.g.send({ t: 'emote', e: 'clap' }); a.g.send({ t: 'emote', e: 'boom' as never }); a.g.send({ t: 'pose', p: { s: 99, y: 0, p: 0, l: 0, w: 0 } }); a.g.send(null as never); expect(b.said).toEqual(['p1:clap', 'p1:7']); expect(a.said).toEqual([]);
  });
});
describe('матч по сети', () => {
  const two = async (p = P) => { const h = new RoomHost('ABCEH', p), a = await player(h, 'A'), b = await player(h, 'B'); b.g.send({ t: 'prof', ready: true }); a.g.send({ t: 'start' }); await run(h, 5500); return { h, a, b }; };
  it('рука видна только владельцу, команды доходят до сервера, отказ объясняется', async () => {
    const { h, a, b } = await two(); expect(h.srv!.phase).toBe('turn'); expect(b.log.find((e) => e.t === 'deal' && e.player === a.g.id)).toMatchObject({ cards: null }); expect(b.g.view().players[0]!.hand).toBeNull();
    const [cur, other] = a.g.view().turn === a.g.id ? [a, b] : [b, a]; other.g.command({ c: 'draw' }); expect(other.notes[0]).toContain('не ваш ход'); cur.g.command({ c: 'draw' }); expect(cur.g.view().players.find((p) => p.id === cur.g.id)!.cards).toBe(7);
  });
  it('вернувшийся после обрыва получает своё место, пропавший насовсем выходит', async () => {
    const { h, a, b } = await two(); b.cut(); expect(a.g.lobby.members[1]!.online).toBe(false); await run(h, 3000); expect(b.said).toContain('back'); expect(b.said).toContain('resync'); expect(a.g.lobby.members[1]!.online).toBe(true); expect(h.srv!.get(b.g.id).connected).toBe(true);
    b.net(false); b.cut(); await run(h, RoomHost.GRACE + 2000); expect(a.log.some((e) => e.t === 'leave')).toBe(true); expect(a.log.some((e) => e.t === 'end')).toBe(true); expect(h.phase).toBe('lobby'); expect(b.said.at(-1)).toContain('closed');
  });
  it('партия с ботами доигрывается и возвращает людей в лобби', async () => {
    const h = new RoomHost('ABCEH', { ...P, seats: 8, bots: true }), a = await player(h, 'A'); a.g.send({ t: 'start' }); expect(h.srv!.players).toHaveLength(8); await run(h, 420_000, 100); expect(a.log.at(-1)!.t).toBe('end'); expect(h.phase).toBe('lobby'); expect(h.seats.map((s) => s.name)).toEqual(['A']); expect(a.log.some((e) => e.t === 'joker')).toBe(true);
  });
  it('задержка сети не решает исход реакции, но и выдумать время нельзя', async () => {
    const { h, a, b } = await two(), s = h.srv!; s.phase = 'reaction'; Object.assign(s, { openAt: s.now - 500 }); a.g.command({ c: 'react' }); b.g.command({ c: 'react', ms: 380 }); await run(h, 400); expect(a.log.find((e) => e.t === 'reactionResult')).toMatchObject({ winner: b.g.id, ms: { [b.g.id]: 380 } });
    s.phase = 'reaction'; Object.assign(s, { openAt: s.now - 1500, pressed: new Map(), pressRaw: new Map() }); b.g.command({ c: 'react', ms: 1 }); await run(h, 50); expect((s as never as { pressRaw: Map<string, number> }).pressRaw.get(b.g.id)).toBeGreaterThan(850);
  });
  it('хозяин закрыл комнату: гости узнают причину', async () => { const { h, b } = await two(); h.close(); expect(b.said.at(-1)).toContain('Хозяин'); });
});

describe('рождественская редакция', () => {
  /** гость с произвольным приветствием: видит всё, что ответил хозяин */
  const knock = (h: RoomHost, ed: 'classic' | 'xmas', name: string, skin: never) => { const [a, b] = pair<ToHost, ToGuest>(), got: ToGuest[] = []; a.onmsg = (m) => got.push(m); h.accept(b); a.send({ t: 'hello', v: PROTO, token: name, name, skin, ed, again: false }); return { a, got }; };
  it('у редакций разные герои', () => { expect(skinsOf('xmas')).toHaveLength(7); expect(isSkin('santa', 'xmas')).toBe(true); expect(isSkin('santa', 'classic')).toBe(false); expect(isSkin('king', 'xmas')).toBe(false); });
  it('гость из другой редакции получает отказ с её названием', async () => {
    const h = new RoomHost('ABCEH', P, 'xmas'); await expect(player(h, 'A')).rejects.toMatchObject({ ed: 'xmas', final: true }); expect(h.seats).toHaveLength(0);
    const { got } = knock(new RoomHost('ABCEH', P, 'classic'), 'xmas', 'B', 'elf' as never); expect(got[0]).toMatchObject({ t: 'deny', ed: 'classic' });
  });
  it('чужой образ заменяется, боты берут рождественские и за полным столом', () => {
    const h = new RoomHost('ABCEH', { ...P, seats: 8, bots: true }, 'xmas'), { a, got } = knock(h, 'xmas', 'A', 'king' as never); expect(got[0]).toMatchObject({ t: 'welcome' }); expect(h.seats[0]!.skin).toBe('santa');
    a.send({ t: 'prof', skin: 'queen' }); expect(h.seats[0]!.skin).toBe('santa'); a.send({ t: 'prof', skin: 'bear' }); expect(h.seats[0]!.skin).toBe('bear');
    a.send({ t: 'start' }); expect(h.seats).toHaveLength(8); expect(h.seats.every((s) => isSkin(s.skin, 'xmas'))).toBe(true); expect(new Set(h.seats.map((s) => s.skin)).size).toBe(7);
  });
});
