import { CONFIG } from './config';
import { ITEMS, itemById } from './cards';
import type { Effects, ItemId, Result, View } from './types';
const no = (why: string): Result => ({ ok: false, why });
export const priceOf = (fx: Pick<Effects, 'discount'>, id: ItemId) => Math.round(itemById(id).price * (fx.discount ? 0.5 : 1));
/** Проверка покупки по одному только View: и сервер, и клиент по сети получают одинаковый ответ. Чей сейчас ход, проверяет сервер. */
export function shopCheck(v: View, id: ItemId): Result {
  const p = v.players.find((x) => x.id === v.me), it = ITEMS.find((i) => i.id === id); if (!it || !p) return no('Нет такого товара');
  if (v.stage === 3) return no('В финале магазин закрыт');
  if (it.group === 'royal' && !p.king) return no('Только для короля');
  const fx = p.fx, busy: Partial<Record<ItemId, boolean>> = { shield: fx.shield > 0, lock: fx.lock > 0, antijoker: fx.antijoker, luck: fx.luck, guard: fx.guard, slow: v.players.every((x) => x.id === v.me || !x.connected || x.fx.slow) };
  if (busy[id]) return no('Эффект ещё действует');
  if (id === 'ticket' && p.tickets >= CONFIG.ticketMax) return no('Не больше 3 билетов');
  if (v.cooldowns[id]) return no(`Снова через ходов: ${v.cooldowns[id]}`);
  if (id === 'reshuffle' && !p.cards) return no('Нет карт для замены');
  if (p.coins < priceOf(p.fx, id)) return no('Не хватает монет');
  return { ok: true };
}
