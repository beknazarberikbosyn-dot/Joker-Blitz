import { CONFIG, type MatchLength } from '../engine/config';
import type { Command, GameEvent, View } from '../engine/types';
import type { Edition } from '../edition';
import type { Emote, Skin } from '../skins';

/** Меняется при любой несовместимой правке сообщений: игроки со старой вкладкой получат понятный отказ. */
export const PROTO = 2;
export const TURNS = [15, 25, 40] as const;
export interface Params { seats: number; length: MatchLength; turn: number; bots: boolean }
export interface Member { id: string; name: string; skin: Skin; ready: boolean; host: boolean; bot: boolean; online: boolean }
export interface Lobby { code: string; params: Params; members: Member[]; phase: 'lobby' | 'match' }
/** Поза: s — номер соперника слева направо, на которого смотрит игрок (дробный между двумя), y — поворот сверх крайнего, p — вверх-вниз, l и w — наклон тела. null — игрок не управляет головой. */
export type Pose = { s: number; y: number; p: number; l: number; w: number } | null;
export type ToHost =
  | { t: 'hello'; v: number; token: string; name: string; skin: Skin; ed: Edition; /** возвращается после обрыва, а не заходит заново */ again: boolean } | { t: 'prof'; name?: string; skin?: Skin; ready?: boolean } | { t: 'params'; p: Params } | { t: 'start' } | { t: 'kick'; id: string }
  | { t: 'cmd'; c: Command } | { t: 'emote'; e: Emote } | { t: 'pose'; p: Pose } | { t: 'ping' } | { t: 'bye' };
export type ToGuest =
  | { t: 'welcome'; id: string; lobby: Lobby; view: View | null } | { t: 'deny'; why: string; /** комната в другом оформлении */ ed?: Edition } | { t: 'lobby'; lobby: Lobby } | { t: 'note'; text: string }
  | { t: 'start'; lobby: Lobby; view: View } | { t: 'ev'; e: GameEvent; v: View } | { t: 'sync'; v: View } | { t: 'res'; why: string }
  | { t: 'emote'; id: string; e: Emote } | { t: 'pose'; id: string; p: Pose } | { t: 'closed'; why: string } | { t: 'ping' };
/** Двусторонний канал. В игре это WebRTC, у хозяина комнаты петля внутри вкладки, в тестах пара в памяти. */
export interface Wire<Out, In> { send(m: Out): void; close(): void; onmsg: (m: In) => void; onclose: () => void }

export const cleanName = (s: unknown) => [...String(s ?? '').toUpperCase().replace(/[^\p{L}\p{N}]/gu, '')].slice(0, CONFIG.nicknameMax).join('');
/** буквы кода одинаково выглядят в латинице и кириллице, поэтому раскладка клавиатуры не важна */
const ABC = 'ABCEHKMPTX2345679', CYR: Record<string, string> = { А: 'A', В: 'B', С: 'C', Е: 'E', Н: 'H', К: 'K', М: 'M', Р: 'P', Т: 'T', Х: 'X' };
export const CODE_LEN = 5;
export const makeCode = () => [...crypto.getRandomValues(new Uint32Array(CODE_LEN))].map((x) => ABC[x % ABC.length]).join('');
export const cleanCode = (s: string) => [...s.toUpperCase()].map((c) => CYR[c] ?? c).filter((c) => ABC.includes(c)).slice(0, CODE_LEN).join('');
export function pair<A, B>(): [Wire<A, B>, Wire<B, A>] {
  let open = true; const a: Wire<A, B> = { send: (m) => { if (open) b.onmsg(structuredClone(m)); }, close: () => { if (open) { open = false; b.onclose(); } }, onmsg: () => {}, onclose: () => {} };
  const b: Wire<B, A> = { send: (m) => { if (open) a.onmsg(structuredClone(m)); }, close: () => { if (open) { open = false; a.onclose(); } }, onmsg: () => {}, onclose: () => {} }; return [a, b];
}
