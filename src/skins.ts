import { EDITION, type Edition } from './edition';
const CLASSIC = [['king', 'Король'], ['queen', 'Королева'], ['knight', 'Рыцарь'], ['bishop', 'Епископ'], ['exec', 'Палач'], ['peasant', 'Крестьянин']] as const;
const FESTIVE = [['santa', 'Санта'], ['elf', 'Эльф'], ['deer', 'Олень'], ['snowman', 'Снеговик'], ['grump', 'Бурчун'], ['krampus', 'Крампус'], ['bear', 'Медведь']] as const;
export type Skin = (typeof CLASSIC)[number][0] | (typeof FESTIVE)[number][0];
export const skinsOf = (e: Edition): readonly (readonly [Skin, string])[] => (e === 'xmas' ? FESTIVE : CLASSIC);
/** образы текущей редакции */
export const SKINS = skinsOf(EDITION);
export const isSkin = (x: unknown, e: Edition = EDITION): x is Skin => skinsOf(e).some(([k]) => k === x);
/** жесты, которые видят остальные игроки: клип, подпись, клавиша */
export const EMOTES = [['hello', 'Привет', 'KeyZ', 'Z'], ['laugh', 'Смех', 'KeyX', 'X'], ['thumb', 'Отлично', 'KeyC', 'C'], ['clap', 'Аплодисменты', 'KeyV', 'V'], ['threat', 'Угроза', 'KeyB', 'B'], ['think', 'Задуматься', 'KeyN', 'N'], ['bow', 'Поклон', 'KeyM', 'M'], ['point', 'Это ты!', 'Comma', ',']] as const;
export type Emote = (typeof EMOTES)[number][0];
export const isEmote = (x: unknown): x is Emote => EMOTES.some(([k]) => k === x);
