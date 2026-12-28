/** Все балансные значения в одном месте. Стартовые числа для тестирования, а не окончательный баланс. */
export const CONFIG = {
  handStart: 6,
  handLimit: 8,
  coinsStart: 500,
  jokersStart: 4,
  jokersRush: 4, // подмешиваются в колоду в начале JOKER RUSH
  nicknameMax: 8,
  turnMs: 25_000,
  resolveMs: 1900, // пауза после действия, чтобы его успели увидеть
  /** секунды: BLITZ START, JOKER RUSH, ROYAL SHOWDOWN */
  stages: { full: [240, 390, 90], quick: [75, 165, 50] } as Record<MatchLength, [number, number, number]>,
  reaction: { armMin: 1700, armMax: 3400, window: 5000, falseStart: 600, slow: 700 },
  slotMs: 9500,
  slot: {
    /** вероятности исходов суперигры; внутри исхода символы равновероятны */
    odds: { crown: 0.04, four: 0.08, three: 0.26, none: 0.24, pair: 0.38 },
    four: 500,
    three: 200,
    lose: -100,
    luck: 1.5,
  },
  king: { perRound: 25, stealChance: 0.6 },
  drum: { base: 10, ticket: 5, token: 1, crown: 5, ms: 15_500 },
  itemCooldownTurns: 3,
  ticketMax: 3,
  lockRounds: 3,
};
export type MatchLength = 'full' | 'quick';
export type Difficulty = 'easy' | 'normal' | 'hard';
export const BOT_REACTION: Record<Difficulty, [number, number]> = { easy: [980, 260], normal: [690, 180], hard: [470, 110] };
