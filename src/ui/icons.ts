import type { ItemId, Suit } from '../engine/types';
const i = (p: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
export const ICON: Record<ItemId, string> = {
  shield: i('<path d="M12 3l7.5 2.5v5.6c0 4.8-3.200 7.900-7.500 9.900-4.300-2-7.500-5.100-7.500-9.900V5.500z"/><path d="M12 7v9M8.500 11h7"/>'),
  lock: i('<rect x="5" y="10.500" width="14" height="10" rx="1.500"/><path d="M8 10.500V7.500a4 4 0 018 0v3M12 14.500v2.500"/>'),
  antijoker: i('<path d="M5 9c0-4 3-5.500 7-1.500C16 3.500 19 5 19 9l-2 5H7z"/><path d="M8 17h8M4 20L20 4"/>'),
  gloves: i('<path d="M7 21v-6l-2.500-4c-.6-1 .8-2 1.600-1L8 12V5.500a1.300 1.300 0 012.600 0V10 4.300a1.300 1.300 0 012.600 0V10 5.300a1.300 1.300 0 012.600 0V11 7.500a1.200 1.200 0 012.400 0V15l-1.700 3v3z"/>'),
  curse: i('<path d="M12 3a7.500 7.500 0 00-4.500 13.500V20h9v-3.500A7.500 7.500 0 0012 3z"/><circle cx="9" cy="11" r="1.600"/><circle cx="15" cy="11" r="1.600"/><path d="M11 20v-2.500M13 20v-2.500"/>'),
  slow: i('<path d="M7 3h10M7 21h10M8 3c0 5 3 6 4 9 1-3 4-4 4-9M8 21c0-5 3-6 4-9 1 3 4 4 4 9"/>'),
  luck: i('<path d="M12 12c-2-5-8-5-7-1 .7 2.500 4 2 7 1zM12 12c5-2 5-8 1-7-2.500.7-2 4-1 7zM12 12c2 5 8 5 7 1-.7-2.500-4-2-7-1zM12 12c-5 2-5 8-1 7 2.500-.7 2-4 1-7z"/>'),
  reshuffle: i('<path d="M4 7h4l8 10h4M4 17h4l2.500-3M13.500 10L16 7h4M18 4.500L20.500 7 18 9.500M18 14.500l2.500 2.500-2.500 2.500"/>'),
  ticket: i('<path d="M4 7h16v3a2 2 0 000 4v3H4v-3a2 2 0 000-4z"/><path d="M9 14.500l-.8-4 2 1.500L12 9l1.800 3 2-1.500-.8 4z"/>'),
  guard: i('<path d="M5 20L19 5M19 20L5 5M4 16l4 4M20 16l-4 4"/><path d="M9.500 6l1 1.500L12 5l1.500 2.500 1-1.500v3.500h-5z"/>'),
  tax: i('<path d="M9 7c-3 2-5 5-5 8 0 4 3 5 8 5s8-1 8-5c0-3-2-6-5-8M8.500 4h7L15 7H9z"/><path d="M12 10.500v6M10 15.500c1 1.200 4 1.200 4-.5s-4-1.300-4-2.800 3-1.700 4-.5"/>'),
};
export const CROWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4.500 17L3 7.500l5 4L12 5l4 6.500 5-4L19.500 17zM4.500 18.500h15V20h-15z"/></svg>';
export const COIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.500" fill="#c8923a" stroke="#f3d27e" stroke-width="1.500"/><path fill="#5a3508" d="M7.300 15.500L6.500 9.500l3 2.500L12 8l2.500 4 3-2.500-.8 6z"/></svg>';
export const suitSvg = (s: Suit | 'J') => ({ S: '♠', H: '♥', D: '♦', C: '♣', J: 'J' })[s];
export const FX: Record<string, [string, string]> = { shield: [ICON.shield, 'Щит'], lock: [ICON.lock, 'Замок'], antijoker: [ICON.antijoker, 'Антиджокер'], slow: [ICON.slow, 'Замедление кнопки'], luck: [ICON.luck, 'Удача короля'], discount: [COIN, 'Скидка 50%'], skip: [i('<path d="M5 6l7 6-7 6zM13 6l7 6-7 6z"/>'), 'Пропуск хода'], guard: [ICON.guard, 'Королевская стража'] };
