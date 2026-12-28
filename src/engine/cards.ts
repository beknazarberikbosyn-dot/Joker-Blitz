import type { Card, ItemId, QuestId, Suit, Sym, SlotOutcome } from './types';
export const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
export const SUIT_CHAR: Record<Suit, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };
export const SUIT_GEN: Record<Suit, string> = { S: 'пик', H: 'червей', D: 'бубен', C: 'крестей' };
export const rankLabel = (r: number) => (r === 1 ? 'Т' : r === 11 ? 'В' : r === 12 ? 'Д' : r === 13 ? 'К' : String(r));
const RANK_NAME: Record<number, string> = { 1: 'Туз', 11: 'Валет', 12: 'Дама', 13: 'Король' };
export const isJoker = (c: Card) => c.suit === null;
export const cardName = (c: Card) => (c.suit === null ? 'Джокер' : `${RANK_NAME[c.rank] ?? c.rank} ${SUIT_GEN[c.suit]}`);
export const cardShort = (c: Card) => (c.suit === null ? 'Джокер' : rankLabel(c.rank) + SUIT_CHAR[c.suit]);
/** индекс ячейки в текстурном атласе (11 колонок x 5 рядов) */
export const cardCell = (c: Card) => (c.suit === null ? 52 + c.rank : SUITS.indexOf(c.suit) * 13 + (c.rank - 1));
export const BACK_CELL = 54;

export function makeDeck(jokers: number, idFrom = 0): Card[] {
  const d: Card[] = [];
  for (const suit of SUITS) for (let rank = 1; rank <= 13; rank++) d.push({ id: idFrom++, suit, rank });
  for (let i = 0; i < jokers; i++) d.push({ id: idFrom++, suit: null, rank: i % 2 });
  return d;
}

/** Числовая сила карт. Опорные точки из правил: 7♠ = 30 монет, 8♦ = 50 монет, 9♥ = щит, 10♣ = сброс карты соперника. */
export const POWER = {
  spade: (r: number) => (r === 1 ? 150 : r === 13 ? 100 : r === 12 ? 80 : r === 11 ? 0 : 5 * (r - 1)),
  diamond: (r: number) => (r === 1 ? 250 : r === 13 ? 150 : r === 12 ? 100 : r === 11 ? 40 : r >= 6 ? 10 * (r - 3) : 5 * r),
  heal: (r: number) => (r === 1 ? 400 : r === 13 ? 150 : r === 12 ? 100 : r === 11 ? 0 : r >= 6 ? 5 * (r - 5) : 10 * r),
};
export const needsTarget = (c: Card) => c.suit === 'S' || c.suit === 'C';

export function describe(c: Card): string {
  const r = c.rank;
  switch (c.suit) {
    case null: return 'Выложите на стол: все игроки борются за кнопку, победитель запускает суперигру JOKER SLOT.';
    case 'S':
      if (r === 1) return `Украсть у соперника ${POWER.spade(1)} монет.`;
      if (r === 11) return 'Помеха: кнопка соперника сработает с задержкой.';
      if (r === 13) return `Соперник теряет ${POWER.spade(13)} монет и случайную карту.`;
      return `Соперник теряет ${POWER.spade(r)} монет.`;
    case 'H':
      if (r === 1) return `Двойной щит, вернуть до ${POWER.heal(1)} потерянных монет, снять помехи.`;
      if (r === 11) return 'Замок: ваши карты нельзя украсть или сбросить 3 раунда.';
      if (r === 13) return `Двойной щит и вернуть до ${POWER.heal(13)} потерянных монет.`;
      if (r === 12) return `Щит и вернуть до ${POWER.heal(12)} потерянных монет.`;
      if (r >= 6) return `Щит от следующей атаки и вернуть до ${POWER.heal(r)} потерянных монет.`;
      return `Вернуть до ${POWER.heal(r)} потерянных монет (минимум 5).`;
    case 'D':
      if (r === 11) return `Получить ${POWER.diamond(11)} монет и скидку 50% на следующую покупку.`;
      return `Получить ${POWER.diamond(r)} монет.`;
    case 'C':
      if (r === 1) return 'Попытка украсть корону. Если соперник без короны, украсть у него 2 карты.';
      if (r === 11) return 'Соперник пропускает следующий ход.';
      if (r === 12) return 'Украсть случайную карту соперника.';
      if (r === 13) return 'Соперник сбрасывает 2 случайные карты.';
      if (r >= 9) return 'Соперник сбрасывает случайную карту.';
      if (r >= 6) return 'Обменять случайную свою карту на случайную карту соперника.';
      return `Подсмотреть карты соперника: ${r - 1}.`;
  }
}

export interface ItemDef { id: ItemId; name: string; text: string; price: number; group: 'defence' | 'attack' | 'special' | 'royal'; target?: boolean }
export const ITEMS: ItemDef[] = [
  { id: 'shield', name: 'Щит', text: 'Блокирует одну атаку', price: 100, group: 'defence' },
  { id: 'lock', name: 'Замок', text: 'Карты нельзя украсть или сбросить 3 раунда', price: 150, group: 'defence' },
  { id: 'antijoker', name: 'Антиджокер', text: 'Спасает от штрафа суперигры', price: 200, group: 'defence' },
  { id: 'gloves', name: 'Воровские перчатки', text: 'Украсть у соперника 100 монет', price: 150, group: 'attack', target: true },
  { id: 'curse', name: 'Проклятие', text: 'Соперник теряет случайную карту', price: 200, group: 'attack', target: true },
  { id: 'slow', name: 'Замедление', text: 'Кнопка соперника сработает позже', price: 250, group: 'attack', target: true },
  { id: 'luck', name: 'Удача короля', text: 'Выигрыш следующей суперигры ×1,5', price: 200, group: 'special' },
  { id: 'reshuffle', name: 'Перемешивание', text: 'Заменить случайную карту на новую', price: 150, group: 'special' },
  { id: 'ticket', name: 'Королевский билет', text: 'Больше шанс в Королевском барабане', price: 300, group: 'special' },
  { id: 'guard', name: 'Королевская стража', text: 'Отразит одну кражу короны', price: 150, group: 'royal' },
  { id: 'tax', name: 'Королевский налог', text: 'Собрать по 150 монет с соперников', price: 100, group: 'royal' },
];
export const itemById = (id: ItemId) => ITEMS.find((i) => i.id === id)!;

export const QUESTS: Record<QuestId, { text: string; need: number }> = {
  spades: { text: 'Сыграть 3 карты пик', need: 3 }, hearts: { text: 'Сыграть 2 карты червей', need: 2 }, diamonds: { text: 'Сыграть 3 карты бубен', need: 3 }, clubs: { text: 'Сыграть 2 карты крестей', need: 2 },
  react: { text: 'Дважды первым нажать кнопку', need: 2 }, rich: { text: 'Накопить 900 монет', need: 900 }, shop: { text: 'Купить 2 предмета', need: 2 }, raid: { text: 'Отнять у соперника 200 монет', need: 200 },
};

/** Правила суперигры. Джокер не заменяет масть. */
export function slotOutcome(r: Sym[]): SlotOutcome {
  const n: Partial<Record<Sym, number>> = {};
  for (const s of r) n[s] = (n[s] ?? 0) + 1;
  if (n.J === 4) return 'crown';
  const best = Math.max(...SUITS.map((s) => n[s] ?? 0));
  if (best === 4) return 'four';
  if (best === 3) return 'three';
  return Object.values(n).some((k) => k! >= 2) ? 'pair' : 'none'; // пары, две пары и три джокера: без награды и без штрафа
}
export const shortName = (n: string) => [...n.toUpperCase()].slice(0, 4).join('');
