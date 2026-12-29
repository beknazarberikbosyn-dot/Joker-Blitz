import type { Sound } from '../audio/audio';
import { CODE_LEN, TURNS, cleanCode, cleanName, type Lobby, type Params } from '../net/protocol';
import { EMOTES, SKINS, type Emote, type Skin } from '../skins';
import { XMAS } from '../edition';
import { esc } from '../util';
import { CROWN, EMOTE_ICON, SKIN_ICON } from './icons';

export interface LobbyHandlers { create(p: Params): Promise<void>; join(code: string): Promise<void>; name(n: string): void; skin(s: Skin): void; ready(on: boolean): void; params(p: Params): void; start(): void; kick(id: string): void; leave(): void; emote(e: Emote): void }
const KEY = 'joker-blitz/room';
const seg = (k: string, title: string, o: readonly (readonly [string | number | boolean, string])[], cur: unknown, off: (v: unknown) => boolean = () => false) => `<div class="seg"><span>${title}</span><div>${o.map(([v, l]) => `<button type="button" data-p="${k}" data-v="${v}" class="${v === cur ? 'on' : ''}" ${off(v) ? 'disabled' : ''}>${l}</button>`).join('')}</div></div>`;
const paramsHtml = (p: Params, min = 2, locked = false) => seg('seats', 'Игроков', [2, 3, 4, 5, 6, 7, 8].map((n) => [n, String(n)] as const), p.seats, (v) => locked || (v as number) < min) + seg('length', 'Партия', [['full', '12 минут'], ['quick', '5 минут']], p.length, () => locked) + seg('turn', 'На ход', TURNS.map((n) => [n, `${n} с`] as const), p.turn, () => locked) + seg('bots', 'Свободные места', [[false, 'Пустые'], [true, 'Займут боты']], p.bots, () => locked);
const change = (p: Params, b: HTMLElement): Params => { const k = b.dataset.p!, v = b.dataset.v!; return { ...p, [k]: k === 'bots' ? v === 'true' : k === 'length' ? v : Number(v) }; };

/** Окна «Создать игру» и «Присоединиться», а затем лобби комнаты. */
export class LobbyUI {
  h!: LobbyHandlers; private panel: HTMLElement; private dlg: HTMLElement; private p: Params = { seats: 4, length: 'full', turn: 25, bots: false }; private l: Lobby | null = null; private me = ''; private typing = false; private noteT = 0;
  constructor(root: HTMLElement, private snd: Sound) {
    try { this.p = { ...this.p, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Params>) }; } catch { /* приватный режим */ }
    this.dlg = document.createElement('div'); this.dlg.className = 'modal'; this.dlg.hidden = true; this.panel = document.createElement('section'); this.panel.className = 'lobby'; this.panel.hidden = true; this.panel.setAttribute('aria-label', 'Комната'); root.append(this.panel, this.dlg);
    this.panel.innerHTML = `<header><div><small>Код комнаты</small><output class="code"></output></div><div class="share"><button data-l="code">Копировать код</button><button data-l="link">Ссылка</button></div></header>
      <ol class="folk"></ol>
      <form class="nick"><label>Никнейм<input maxlength="8" autocomplete="off" spellcheck="false" enterkeyhint="done"></label><em aria-live="polite"></em></form>
      <div class="skins" role="radiogroup" aria-label="Образ">${SKINS.map(([k, n]) => `<button data-skin="${k}" role="radio"><i>${SKIN_ICON[k]}</i>${n}</button>`).join('')}</div>
      <details class="rules"><summary></summary><div></div></details>
      <footer><button data-l="leave">Выйти</button><button data-l="go" class="pri"></button></footer>`;
    this.panel.addEventListener('click', (e) => this.click(e)); const i = this.nick, f = this.panel.querySelector('form')!;
    i.oninput = () => { i.value = cleanName(i.value); this.typing = true; }; const done = () => { if (!this.typing) return; this.typing = false; if (i.value) this.h.name(i.value); else this.show(this.l!, this.me); }; i.onblur = done; f.onsubmit = (e) => { e.preventDefault(); i.blur(); };
  }
  private get nick() { return this.panel.querySelector<HTMLInputElement>('.nick input')!; }
  get open() { return !this.dlg.hidden; }
  close() { if (this.dlg.hidden || this.dlg.dataset.busy) return false; this.dlg.hidden = true; return true; }
  private window(html: string) { this.dlg.hidden = false; delete this.dlg.dataset.busy; this.dlg.innerHTML = `<form class="win" role="dialog" aria-modal="true">${html}</form>`; const f = this.dlg.querySelector('form')!; f.querySelector<HTMLButtonElement>('[data-x=back]')!.onclick = () => { this.close(); }; return f; }
  private async busy(f: HTMLFormElement, text: string, go: () => Promise<void>) {
    const er = f.querySelector('em')!, all = [...f.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input')], was = all.map((x) => x.disabled); this.dlg.dataset.busy = '1'; all.forEach((x) => (x.disabled = true)); er.className = 'wait'; er.textContent = text;
    try { await go(); delete this.dlg.dataset.busy; this.dlg.hidden = true; } catch (e) { delete this.dlg.dataset.busy; all.forEach((x, i) => (x.disabled = was[i]!)); er.className = ''; er.textContent = e instanceof Error ? e.message : 'Не получилось. Попробуй ещё раз.'; }
  }
  create() {
    const f = this.window(`<h2>Создать игру</h2><div class="opts"></div><p class="hint">После создания появится код. Продиктуй его друзьям или отправь ссылку. Игра идёт через твой браузер: пока партия не закончена, не закрывай эту вкладку.</p><em></em><div class="foot"><button type="button" data-x="back">Назад</button><button class="pri">Создать и получить код</button></div>`), o = f.querySelector<HTMLElement>('.opts')!; const draw = () => { o.innerHTML = paramsHtml(this.p); }; draw();
    o.onclick = (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-p]'); if (b) { this.p = change(this.p, b); draw(); } }; f.onsubmit = (e) => { e.preventDefault(); try { localStorage.setItem(KEY, JSON.stringify(this.p)); } catch { /* приватный режим */ } void this.busy(f, 'Открываем комнату…', () => this.h.create(this.p)); };
  }
  join(code = '') {
    const f = this.window(`<h2>Присоединиться к игре</h2><label class="codein">Код комнаты<input name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="${CODE_LEN + 3}" placeholder="${'•'.repeat(CODE_LEN)}"></label><p class="hint">Код из ${CODE_LEN} знаков даёт тот, кто создал игру. Раскладка клавиатуры не важна.</p><em></em><div class="foot"><button type="button" data-x="back">Назад</button><button class="pri">Войти</button></div>`), i = f.querySelector('input')!, er = f.querySelector('em')!; i.value = cleanCode(code); i.oninput = () => { i.value = cleanCode(i.value); er.textContent = ''; };
    f.onsubmit = (e) => { e.preventDefault(); if (i.value.length < CODE_LEN) { er.textContent = `В коде ${CODE_LEN} знаков.`; i.focus(); return; } void this.busy(f, 'Ищем комнату…', () => this.h.join(i.value)).then(() => { if (!this.dlg.hidden) i.focus(); }); }; setTimeout(() => i.focus(), 60);
  }
  // ------------------------------------------------------------ лобби
  hide() { this.panel.hidden = true; }
  show(l: Lobby, me: string) {
    this.l = l; this.me = me; const my = l.members.find((m) => m.id === me); if (!my) return; const q = <T extends HTMLElement>(s: string) => this.panel.querySelector<T>(s)!; this.panel.hidden = false; q('.code').textContent = l.code; if (!this.typing) this.nick.value = my.name;
    q('.folk').innerHTML = l.members.map((m) => `<li class="${m.id === me ? 'own' : ''}"><i>${SKIN_ICON[m.skin]}</i><b>${esc(m.name)}</b><span class="${m.host || m.ready ? 'ok' : ''}">${m.host ? `${CROWN}хозяин` : m.ready ? 'готов' : 'выбирает'}</span>${my.host && !m.host ? `<button data-kick="${m.id}" aria-label="Убрать ${esc(m.name)}">×</button>` : ''}</li>`).join('') + Array(Math.max(0, l.params.seats - l.members.length)).fill(`<li class="free"><i></i><b>${l.params.bots ? 'Место для бота' : 'Свободное место'}</b></li>`).join('');
    this.panel.querySelectorAll<HTMLButtonElement>('[data-skin]').forEach((b) => { const on = b.dataset.skin === my.skin; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    q('summary').textContent = `${l.params.length === 'full' ? '12 минут' : '5 минут'}, ${l.params.turn} с на ход, игроков: ${l.params.seats}${l.params.bots ? ' с ботами' : ''}`; q('.rules div').innerHTML = paramsHtml(l.params, Math.max(2, l.members.length), !my.host) + (my.host ? '' : '<p class="hint">Параметры меняет хозяин комнаты.</p>');
    const go = q<HTMLButtonElement>('[data-l=go]'), wait = l.members.filter((m) => !m.host && !m.ready).length, few = l.members.length + (l.params.bots ? l.params.seats - l.members.length : 0) < 2; go.disabled = my.host && (few || wait > 0); go.textContent = my.host ? (few ? 'Ждём игроков' : wait ? `Не готовы: ${wait}` : 'Начать партию') : my.ready ? 'Не готов' : 'Готов'; go.classList.toggle('done', !my.host && my.ready);
  }
  note(t: string) { const e = this.panel.querySelector<HTMLElement>('.nick em')!; e.textContent = t; clearTimeout(this.noteT); this.noteT = window.setTimeout(() => { e.textContent = ''; }, 4000); if (this.l) this.show(this.l, this.me); }
  private async copy(b: HTMLElement, text: string) { const was = b.dataset.t ?? (b.dataset.t = b.textContent!); let ok = true; try { await navigator.clipboard.writeText(text); } catch { ok = false; } b.textContent = ok ? 'Скопировано' : text; setTimeout(() => { b.textContent = was; }, ok ? 1600 : 6000); }
  private click(e: Event) {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b || b.disabled || !this.l) return; const my = this.l.members.find((m) => m.id === this.me); if (!my) return;
    if (b.dataset.skin) this.h.skin(b.dataset.skin as Skin); else if (b.dataset.kick) this.h.kick(b.dataset.kick); else if (b.dataset.p) this.h.params(change(this.l.params, b));
    else if (b.dataset.l === 'code') void this.copy(b, this.l.code); else if (b.dataset.l === 'link') void this.copy(b, `${location.origin}${location.pathname}?join=${this.l.code}${XMAS ? '&edition=xmas' : ''}`); else if (b.dataset.l === 'leave') this.h.leave(); else if (b.dataset.l === 'go') { this.snd.token(); if (my.host) this.h.start(); else this.h.ready(!my.ready); }
  }
}
export const emoteBar = () => `<div class="emotes" role="toolbar" aria-label="Жесты">${EMOTES.map(([k, n, , key]) => `<button data-emote="${k}" title="${n} (${key})" aria-label="${n}">${EMOTE_ICON[k]}</button>`).join('')}</div>`;
