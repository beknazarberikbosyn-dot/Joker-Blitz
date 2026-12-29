export const SKINS = [['king', 'Король'], ['queen', 'Королева'], ['knight', 'Рыцарь'], ['bishop', 'Епископ'], ['exec', 'Палач'], ['peasant', 'Крестьянин']] as const;
export type Skin = (typeof SKINS)[number][0];
export const isSkin = (x: unknown): x is Skin => SKINS.some(([k]) => k === x);
/** жесты, которые видят остальные игроки: клип, подпись, клавиша */
export const EMOTES = [['hello', 'Привет', 'KeyZ', 'Z'], ['laugh', 'Смех', 'KeyX', 'X'], ['thumb', 'Отлично', 'KeyC', 'C'], ['clap', 'Аплодисменты', 'KeyV', 'V'], ['threat', 'Угроза', 'KeyB', 'B'], ['think', 'Задуматься', 'KeyN', 'N'], ['bow', 'Поклон', 'KeyM', 'M'], ['point', 'Это ты!', 'Comma', ',']] as const;
export type Emote = (typeof EMOTES)[number][0];
export const isEmote = (x: unknown): x is Emote => EMOTES.some(([k]) => k === x);
