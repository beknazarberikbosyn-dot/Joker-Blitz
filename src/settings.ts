import { EDITION } from './edition';
import { SKINS, isSkin, type Skin } from './skins';
import type { Difficulty, MatchLength } from './engine/config';
export interface Settings { master: number; music: number; sfx: number; quality: 'low' | 'mid' | 'high'; length: MatchLength; level: Difficulty; motion: boolean; tutorial: boolean; name: string; skin: Skin; /** последний образ в каждой редакции */ worn: Record<string, Skin> }
const KEY = 'joker-blitz/settings', D: Settings = { master: 0.8, music: 0.5, sfx: 0.9, quality: 'high', length: 'full', level: 'normal', motion: true, tutorial: true, name: '', skin: 'king', worn: {} };
const load = (): Settings => { try { return { ...D, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) }; } catch { return { ...D }; } };
export const settings = load(); { const w = settings.worn[EDITION] ?? settings.skin; settings.skin = isSkin(w) ? w : SKINS[0]![0]; }
const subs: (() => void)[] = [];
export const onSettings = (f: () => void) => { subs.push(f); };
export function setSetting<K extends keyof Settings>(k: K, v: Settings[K]) { settings[k] = v; if (k === 'skin') settings.worn = { ...settings.worn, [EDITION]: v as Skin }; try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* приватный режим */ } subs.forEach((f) => f()); }
