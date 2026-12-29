export type Suit = 'S' | 'H' | 'D' | 'C';
export type Sym = Suit | 'J';
export interface Card { id: number; suit: Suit | null; rank: number } // rank 1..13 (1 = туз), джокер: suit = null, rank 0|1
export type ItemId = 'shield' | 'lock' | 'antijoker' | 'gloves' | 'curse' | 'slow' | 'luck' | 'reshuffle' | 'ticket' | 'guard' | 'tax';
export type QuestId = 'spades' | 'hearts' | 'diamonds' | 'clubs' | 'react' | 'rich' | 'shop' | 'raid';
export interface Quest { id: QuestId; need: number; have: number; done: boolean }
export interface Effects { shield: number; lock: number; antijoker: boolean; slow: boolean; luck: boolean; discount: boolean; skip: boolean; guard: boolean }
export interface PublicPlayer { id: string; name: string; bot: boolean; coins: number; cards: number; hand: Card[] | null; fx: Effects; tokens: number; tickets: number; quests: Quest[]; king: boolean; royalReady: boolean; connected: boolean; weight: number }
export type Phase = 'deal' | 'turn' | 'resolve' | 'arming' | 'reaction' | 'slot' | 'drum' | 'over';
export interface View { me: string; phase: Phase; stage: 1 | 2 | 3; stageLeft: number; totalLeft: number; turn: string; turnLeft: number; round: number; deck: number; discard: Card | null; players: PublicPlayer[]; cooldowns: Partial<Record<ItemId, number>>; turnMs: number; stageMs: number }
export type SlotOutcome = 'crown' | 'four' | 'three' | 'pair' | 'none';
export type GameEvent =
  | { t: 'start' } | { t: 'deal'; player: string; cards: Card[] | null; count: number }
  | { t: 'turn'; player: string } | { t: 'round'; n: number }
  | { t: 'draw'; player: string; card: Card | null; auto?: boolean }
  | { t: 'play'; player: string; card: Card; target: string | null; text: string }
  | { t: 'discard'; player: string; card: Card; forced: boolean }
  | { t: 'steal'; from: string; to: string; card: Card | null }
  | { t: 'swap'; a: string; b: string; got: Card | null; gave: Card | null }
  | { t: 'peek'; player: string; target: string; cards: Card[] | null }
  | { t: 'coins'; player: string; delta: number; reason: string }
  | { t: 'fx'; player: string; fx: keyof Effects | 'heal'; on: boolean }
  | { t: 'blocked'; player: string; by: 'shield' | 'lock' | 'guard' | 'antijoker' }
  | { t: 'buy'; player: string; item: ItemId; target: string | null }
  | { t: 'pass'; player: string; timeout?: boolean } | { t: 'skip'; player: string }
  | { t: 'joker'; player: string; card: Card }
  | { t: 'reactionOpen'; slowed: string[] } | { t: 'falseStart'; player: string } | { t: 'press'; player: string }
  | { t: 'reactionResult'; winner: string | null; ms: Record<string, number> }
  | { t: 'slot'; player: string; reels: Sym[]; outcome: SlotOutcome; delta: number }
  | { t: 'slotEnd'; player: string; outcome: SlotOutcome; delta: number; saved: boolean }
  | { t: 'crown'; to: string; from: string | null; reason: 'slot' | 'theft' | 'drum' } | { t: 'crownDefended'; king: string; by: string }
  | { t: 'royal'; player: string; target: string }
  | { t: 'token'; player: string; n: number; reason: string } | { t: 'quest'; player: string; quest: QuestId }
  | { t: 'stage'; n: 1 | 2 | 3 } | { t: 'reshuffle' }
  | { t: 'leave'; player: string }
  | { t: 'drum'; entries: { player: string; name: string; short: string; weight: number }[]; winner: string }
  | { t: 'end'; winner: string };
export type Command =
  | { c: 'draw' } | { c: 'play'; card: number; target?: string } | { c: 'joker'; card: number } | { c: 'discard'; card: number }
  | { c: 'buy'; item: ItemId; target?: string } | { c: 'pass' } | { c: 'react'; ms?: number } | { c: 'royal'; target?: string } | { c: 'leave' };
export type Result = { ok: true } | { ok: false; why: string };
