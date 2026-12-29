import * as THREE from 'three';
import { CONFIG } from '../engine/config';
import { ITEMS, QUESTS, cardName, describe, isJoker } from '../engine/cards';
import type { Card, ItemId, PublicPlayer, View } from '../engine/types';
import type { Result } from '../engine/types';
import { setSetting, settings, type Settings } from '../settings';
import { el, ease, esc, tw } from '../util';
import type { Sound } from '../audio/audio';
import { doodle, type Page } from './doodles';
import { CASTLE, COIN, CROWN, EMOTE_ICON, FIR, FX, ICON } from './icons';
import { LobbyUI, emoteBar } from './lobby';
import { by, setEdition } from '../edition';
import { SKINS, type Emote } from '../skins';

const LOGO = by('./logo.webp', './logo-xmas.webp');

const STAGE = { 1: ['I', 'BLITZ START'], 2: ['II', 'JOKER RUSH'], 3: ['III', 'ROYAL SHOWDOWN'] } as const;
const mmss = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export interface Handlers { draw(): void; play(): void; discard(): void; pass(): void; react(): void; royal(): void; buy(id: ItemId): void; canBuy(id: ItemId): Result; price(id: ItemId): number; coins(): number; shopToggled(open: boolean): void; pause(on: boolean): void; quit(): void; /** игра с друзьями: паузы нет */ party(): false | 'host' | 'guest'; emote(e: Emote): void }

/** Слой интерфейса поверх 3D-сцены. Ничего не знает о правилах, только показывает View и зовёт обработчики. */
export class UI {
  root = document.getElementById('ui')!; h!: Handlers; private $ = <T extends HTMLElement>(q: string) => this.root.querySelector<T>(q)!; private coins: Record<string, number> = {}; private modal: HTMLElement | null = null; shopOpen = false; private typing = 0; room: LobbyUI; /** кто сейчас без связи */ offline = new Set<string>(); private aimed: ((id: string | null) => void) | null = null;
  constructor(private snd: Sound) {
    this.root.innerHTML = `
      <div class="load"><div class="load-in"><img src="${LOGO}" alt="Joker Blitz" width="520" height="314"><div class="bar"><i></i></div><p>${by('Зажигаем свечи…', 'Наряжаем ёлку…')}</p></div></div>
      <nav class="menu" hidden><img class="logo" src="${LOGO}" alt="Joker Blitz" width="1280" height="772">
        <button data-m="start"><b>Начать игру с Джокером</b><small>${by('Один на один против Джестера', 'Джестер гостит у Санты и ждёт тебя')}</small></button>
        <button data-m="create"><b>Создать игру</b><small>Стол для друзей, от 2 до 8 игроков</small></button>
        <button data-m="join"><b>Присоединиться к игре</b><small>По коду от хозяина комнаты</small></button>
        <button data-m="edition" class="edition">${by(FIR, CASTLE)}<span><b>${by('Christmas Edition', 'Классическая версия')}</b><small>${by('Дом Санты, новые герои и карты', 'Вернуться в тронный зал')}</small></span></button>
        <button data-m="settings"><b>Настройки</b></button><p class="ver">Бета 0.3</p></nav>
      <section class="hud" hidden>
        <header class="stage"><span class="st-n"></span><div><b class="st-t"></b><div class="bar"><i></i></div></div><time></time></header>
        <div class="corner"><button data-a="rules" title="Правила">?</button><button data-a="pause" title="Пауза и настройки (Esc)">II</button></div>
        <ol class="feed" aria-live="polite"></ol>
        <div class="foes"></div>
        <div class="me plate"></div>
        <div class="acts"><div class="turn"><b></b><div class="bar"><i></i></div></div>
          <button data-a="draw"><b>Взять карту</b><kbd>1</kbd></button><button data-a="play"><b>Сыграть</b><kbd>2</kbd></button><button data-a="shop"><b>Магазин</b><kbd>3</kbd></button><button data-a="pass"><b>Передать ход</b><kbd>4</kbd></button><button data-a="royal" class="royal" hidden><b>Воля короля</b><kbd>5</kbd></button></div>
        <button class="react" hidden aria-label="Нажать кнопку реакции"><span>ЖМИ!</span><kbd>ПРОБЕЛ</kbd></button>
        <div class="tip" hidden></div><p class="quip"></p><div class="toast"></div><div class="aim" role="group" aria-label="Выбор цели" hidden></div><div class="banner"></div>
        <aside class="shop" aria-label="Магазин Blitz Cart"></aside>
      </section>
      <div class="cloud" hidden></div><div class="dots"><i></i><i></i><i></i></div>
      <section class="speech" hidden><h2>ДЖЕСТЕР</h2><p></p><form hidden><input maxlength="8" autocomplete="off" spellcheck="false" aria-label="Никнейм" placeholder="Никнейм"><button>Сесть за стол</button><em></em></form><div class="nav"><button data-s="back">Назад</button><span></span><button data-s="skip">Пропустить</button><button data-s="next" class="pri">Дальше</button></div></section>
      ${emoteBar()}<p class="link" role="status" hidden></p>
      <div class="modal" hidden></div>`; this.room = new LobbyUI(this.root, snd);
    this.root.addEventListener('pointerover', (e) => { if ((e.target as HTMLElement).closest('button:not(:disabled)') && !(e.relatedTarget as HTMLElement | null)?.closest?.('button')) this.snd.hover(); });
    this.root.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b || b.disabled) return; if (!b.classList.contains('react')) this.snd.click(); const a = b.dataset.a; if (a === 'draw') this.h.draw(); else if (a === 'play') this.h.play(); else if (a === 'discard') this.h.discard(); else if (a === 'pass') this.h.pass(); else if (a === 'royal') this.h.royal(); else if (a === 'shop') this.shop(!this.shopOpen); else if (a === 'pause') this.settings(true); else if (a === 'rules') this.rules(); else if (b.dataset.emote) this.h.emote(b.dataset.emote as Emote); else if (b.dataset.aim !== undefined) this.aimDone(b.dataset.aim || null); else if (b.dataset.buy) this.h.buy(b.dataset.buy as ItemId); b.blur(); });
    this.$('.react').addEventListener('pointerdown', (e) => { e.preventDefault(); this.h.react(); });
  }
  progress(k: number) { this.$('.load i').style.transform = `scaleX(${k})`; }
  loaded() { const l = this.$('.load'); l.classList.add('gone'); setTimeout(() => l.remove(), 900); }
  /** панель жестов: в лобби по центру снизу, в игре над своей табличкой */
  emotes(where: 'off' | 'lobby' | 'game') { this.$('.emotes').dataset.w = where; }
  link(text: string) { const l = this.$('.link'); l.hidden = !text; l.textContent = text; }
  onMenu(start: () => void) { this.$('[data-m=create]').addEventListener('click', () => this.room.create()); this.$('[data-m=join]').addEventListener('click', () => this.room.join()); this.$('[data-m=start]').addEventListener('click', start); this.$('[data-m=edition]').addEventListener('click', () => setEdition(by('xmas', 'classic'))); this.$('[data-m=settings]').addEventListener('click', () => this.settings(false)); }
  menu(on: boolean) { const m = this.$('.menu'); if (on) { m.hidden = false; requestAnimationFrame(() => m.classList.add('in')); } else { m.classList.remove('in'); setTimeout(() => { m.hidden = true; }, 700); } }
  hud(on: boolean) { this.$('.hud').hidden = !on; if (on) { this.$('.feed').innerHTML = ''; this.$('.foes').innerHTML = ''; this.coins = {}; for (const q of ['.toast', '.banner', '.quip']) this.$(q).classList.remove('in'); } else { this.shop(false); this.tip(null); this.reactAt(null); this.aimDone(null); } }

  // ------------------------------------------------------------ речь Джестера
  private place(node: HTMLElement, v: THREE.Vector3, dx = 0, dy = 0) { node.style.transform = `translate(${((v.x + 1) / 2) * innerWidth + dx}px, ${((1 - v.y) / 2) * innerHeight + dy}px)`; }
  /** печатает реплику; возвращает длительность печати в секундах */
  type(text: string): number { const p = this.$('.speech p'), id = ++this.typing; p.innerHTML = [...text].map((c) => `<s>${esc(c)}</s>`).join('').replace(/<\/s><s> <\/s><s>/g, '</s> <s>'); const cs = [...p.querySelectorAll('s')], d = Math.min(4.2, cs.length * 0.024); cs.forEach((c, i) => setTimeout(() => { if (id === this.typing) c.classList.add('on'); }, (i / cs.length) * d * 1000)); return d; }
  finishTyping() { this.typing++; const l = [...this.$('.speech p').querySelectorAll('s:not(.on)')]; l.forEach((c) => c.classList.add('on')); return l.length > 0; }
  speech(on: boolean) { this.$('.speech').hidden = !on; if (!on) this.cloud(null); }
  askName(ok: (n: string) => void) {
    const f = this.$<HTMLFormElement>('.speech form'), i = f.querySelector('input')!, er = f.querySelector('em')!; f.hidden = false; this.$('.speech .nav').hidden = true; i.value = settings.name; setTimeout(() => i.focus(), 50); i.oninput = () => { i.value = [...i.value.toUpperCase().replace(/[^\p{L}\p{N}]/gu, '')].slice(0, CONFIG.nicknameMax).join(''); er.textContent = ''; };
    f.onsubmit = (e) => { e.preventDefault(); const n = i.value.trim().toUpperCase(); if (!n) { er.textContent = 'Впиши от 1 до 8 букв или цифр.'; return; } if (n === 'JESTER') { er.textContent = 'Это имя занято мной.'; return; } setSetting('name', n); f.hidden = true; i.blur(); this.snd.click(); ok(n); };
  }
  nav(i: number, n: number, cb: (a: 'back' | 'next' | 'skip') => void) { const v = this.$('.speech .nav'); v.hidden = false; v.querySelector('span')!.textContent = `${i + 1} / ${n}`; const b = v.querySelector<HTMLButtonElement>('[data-s=back]')!; b.disabled = i === 0; v.querySelector('[data-s=next]')!.textContent = i === n - 1 ? 'Начать партию' : 'Дальше'; v.querySelectorAll<HTMLButtonElement>('button').forEach((x) => (x.onclick = () => cb(x.dataset.s as 'back'))); }
  cloud(pg: Page | null) { const c = this.$('.cloud'); if (!pg) { c.hidden = true; this.$('.dots').classList.remove('in'); return; } c.hidden = false; c.innerHTML = doodle(pg); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); this.$('.dots').classList.add('in'); }
  /** облако тянется изо рта Джестера */
  cloudAt(m: THREE.Vector3) { const c = this.$('.cloud'); if (c.hidden) return; const x = ((m.x + 1) / 2) * innerWidth, y = ((1 - m.y) / 2) * innerHeight, r = c.getBoundingClientRect(), wide = innerWidth > 800, tx = wide ? r.left + r.width * 0.05 : r.left + r.width * 0.5, ty = wide ? r.top + r.height * 0.62 : r.bottom; [...this.$('.dots').children].forEach((d, i) => { const k = 0.16 + i * 0.27; (d as HTMLElement).style.transform = `translate(${x + (tx - x) * k}px, ${y + (ty - y) * k - Math.sin(k * 3) * 14}px) scale(${0.45 + i * 0.4})`; }); }

  // ------------------------------------------------------------ игровой HUD
  private plate(p: PublicPlayer, total: number, me: boolean) {
    const fx = Object.entries(p.fx).filter(([, v]) => v).map(([k, v]) => `<li title="${FX[k]![1]}">${FX[k]![0]}${typeof v === 'number' && k === 'shield' && v > 1 ? `<sup>${v}</sup>` : ''}</li>`).join(''); const pc = Math.round((p.weight / total) * 100);
    return `<h3 class="${p.king ? 'king' : ''}">${p.king ? CROWN : ''}${esc(p.name)}</h3><div class="row"><span class="coins">${COIN}<b>${this.coins[p.id] ?? p.coins}</b></span>${me ? '' : `<span class="cards">карт: ${p.cards}</span>${this.offline.has(p.id) ? '<span class="lost">нет связи</span>' : ''}`}<span class="odds" title="Шанс в Королевском барабане">${CROWN}${pc}%</span></div>${fx ? `<ul class="fx">${fx}</ul>` : ''}${me ? `<ul class="quests">${p.quests.map((q) => `<li class="${q.done ? 'done' : ''}">${QUESTS[q.id].text}<i>${q.done ? 'жетон получен' : `${q.have}/${q.need}`}</i></li>`).join('')}</ul>` : ''}`;
  }
  update(v: View) {
    const me = v.players.find((p) => p.id === v.me)!, foes = v.players.filter((p) => p.id !== v.me && p.connected), tot = v.players.reduce((s, p) => s + (p.connected ? p.weight : 0), 0) || 1, box = this.$('.foes'); box.dataset.n = String(foes.length);
    for (const n of [...box.children] as HTMLElement[]) if (!foes.some((p) => p.id === n.dataset.id)) n.remove(); for (const p of foes) if (!this.foe(p.id)) { const n = el('div', 'foe', '<div class="plate"></div><span class="bub"></span>'); n.dataset.id = p.id; box.append(n); }
    for (const p of [me, ...foes]) { const n = p === me ? this.$('.me') : this.foe(p.id)!.querySelector<HTMLElement>('.plate')!, from = this.coins[p.id] ?? p.coins; this.coins[p.id] = from; n.innerHTML = this.plate(p, tot, p === me); n.classList.toggle('active', v.turn === p.id && v.phase === 'turn'); if (from !== p.coins) { const b = n.querySelector<HTMLElement>('.coins b')!; n.classList.remove('up', 'down'); void n.offsetWidth; n.classList.add(p.coins > from ? 'up' : 'down'); void tw.run(0.7, (k) => { this.coins[p.id] = Math.round(from + (p.coins - from) * k); const x = b.isConnected ? b : n.querySelector<HTMLElement>('.coins b'); if (x) x.textContent = String(this.coins[p.id]); }, ease.out, 0, 'coins' + p.id); } }
    if (this.shopOpen) this.fillShop();
  }
  /** вызывается часто: таймеры и доступность кнопок */
  live(v: View, sel: Card | null) {
    this.$('.hud').classList.toggle('party', !!this.h.party()); this.$('.hud').classList.toggle('cine', v.phase === 'slot' || v.phase === 'drum' || v.phase === 'over');
    const st = STAGE[v.stage], T = v.stageMs; this.$('.st-n').textContent = st[0]; this.$('.st-t').textContent = st[1]; this.$('.stage time').textContent = v.phase === 'drum' || v.phase === 'over' ? '0:00' : mmss(v.stageLeft); this.$('.stage .bar i').style.transform = `scaleX(${1 - v.stageLeft / T})`; this.$('.stage').dataset.n = String(v.stage);
    const mine = v.phase === 'turn' && v.turn === v.me, me = v.players.find((p) => p.id === v.me)!, full = me.cards >= CONFIG.handLimit, a = this.$('.acts'); a.classList.toggle('mine', mine); const cur = v.players.find((p) => p.id === v.turn); this.$('.turn b').textContent = mine ? (full ? 'Рука полна: сыграй или сбрось' : 'Твой ход') : v.phase === 'turn' ? `Ходит ${cur?.name ?? ''}` : v.phase === 'arming' ? 'Приготовься…' : v.phase === 'reaction' ? 'Жми кнопку!' : v.phase === 'slot' ? 'Суперигра' : ''; this.$('.turn .bar i').style.transform = `scaleX(${v.phase === 'turn' ? Math.min(1, v.turnLeft / v.turnMs) : 0})`;
    const set = (k: string, on: boolean) => { const b = a.querySelector<HTMLButtonElement>(`[data-a=${k}]`); if (b && b.disabled === on) b.disabled = !on; }; set('draw', mine && !full); set('play', mine && !!sel && !(isJoker(sel) && v.stage === 1)); set('shop', v.stage < 3); set('pass', mine && !full); const r = a.querySelector<HTMLButtonElement>('[data-a=royal]')!; r.hidden = !me.royalReady; r.disabled = !mine; if (v.stage === 3 && this.shopOpen) this.shop(false); this.root.style.setProperty('--me', `${this.$('.me').offsetHeight}px`); if (this.aimed && !mine) this.aimDone(null);
  }
  tip(c: Card | null, at?: THREE.Vector3, o: { sel: boolean; full: boolean; mine: boolean; stage: number } = { sel: false, full: false, mine: false, stage: 1 }) { const t = this.$('.tip'); if (!c || !at) { t.hidden = true; return; } const key = `${c.id}${o.sel}${o.full}${o.mine}${o.stage}`; t.hidden = false; if (t.dataset.k !== key) { t.dataset.k = key; const j = isJoker(c), sealed = j && o.stage === 1; t.innerHTML = `<b>${cardName(c)}</b><p>${sealed ? 'Запечатан: джокеры оживут в стадии JOKER RUSH.' : describe(c)}</p>${o.sel && o.mine ? `<div>${sealed ? '' : `<button data-a="play" class="pri">${j ? 'Выложить' : 'Сыграть'}</button>`}${o.full ? '<button data-a="discard">Сбросить</button>' : ''}</div>` : `<small>${o.mine ? 'Нажми, чтобы выбрать' : ''}</small>`}`; } const w = t.offsetWidth / 2 + 8, x = Math.min(innerWidth - w, Math.max(w, ((at.x + 1) / 2) * innerWidth)); t.style.transform = `translate(${x}px, ${((1 - at.y) / 2) * innerHeight - 10}px) translate(-50%,-100%)`; }
  reactAt(p: THREE.Vector3 | null, state: 'wait' | 'go' | 'done' = 'wait') { const r = this.$('.react'); if (!p) { r.hidden = true; return; } r.hidden = false; r.dataset.s = state; const m = 104 / innerWidth; this.place(r, new THREE.Vector3(Math.max(2 * m - 1, Math.min(1 - 2 * m, p.x)), p.y, 0)); }
  private foe(id: string) { return this.$(`.foe[data-id="${CSS.escape(id)}"]`) as HTMLElement | null; }
  /** таблички над головами: не выходят за край экрана и не накрывают друг друга */
  foesAt(list: { id: string; p: THREE.Vector3 }[]) {
    const done: { x: number; y: number; w: number; h: number }[] = []; for (const { id, p } of list.map((q) => ({ id: q.id, p: q.p.z > 1 ? new THREE.Vector3(-Math.sign(q.p.x || 1) * 9 * -1, 0.2, 0) : q.p })).sort((a, b) => Math.abs(a.p.x) - Math.abs(b.p.x))) {
      const f = this.foe(id); if (!f) continue; const w = f.offsetWidth, h = f.offsetHeight, x = Math.min(innerWidth - w / 2 - 8, Math.max(w / 2 + 8, ((p.x + 1) / 2) * innerWidth)); let y = Math.min(innerHeight * 0.62, Math.max(h + 70, ((1 - p.y) / 2) * innerHeight));
      for (let i = 0; i < 8; i++) { const hit = done.find((d) => Math.abs(d.x - x) < (d.w + w) / 2 + 4 && y - h < d.y + 4 && d.y - d.h < y + 4); if (!hit) break; y = hit.y + h + 6; } done.push({ x, y, w, h }); f.style.transform = `translate(${x - w / 2}px, ${y - h}px)`;
    }
  }
  /** значок жеста у таблички того, кто его сделал */
  bubble(id: string, e: Emote) { const b = this.foe(id)?.querySelector<HTMLElement>('.bub'); if (!b) return; b.innerHTML = EMOTE_ICON[e]; b.classList.remove('in'); void b.offsetWidth; b.classList.add('in'); }
  /** мой собственный жест: подтверждение, что его увидели */
  emoted(e: Emote) { const b = this.$(`.emotes [data-emote=${e}]`); b.classList.remove('sent'); void b.offsetWidth; b.classList.add('sent'); }
  /** выбор цели, когда соперников больше одного */
  aim(title: string, list: { id: string; name: string; note: string }[], cb: (id: string | null) => void) { this.aimDone(null); this.aimed = cb; const a = this.$('.aim'); a.innerHTML = `<b>${title}</b><div>${list.map((p) => `<button data-aim="${p.id}">${esc(p.name)}<small>${p.note}</small></button>`).join('')}<button data-aim="">Отмена</button></div>`; a.hidden = false; this.$('.foes').classList.add('pick'); }
  aimDone(id: string | null) { const f = this.aimed; this.aimed = null; this.$('.aim').hidden = true; this.$('.foes').classList.remove('pick'); f?.(id); }
  get aiming() { return !!this.aimed; }
  foeAt(p: THREE.Vector3) { const f = this.root.querySelector<HTMLElement>('.foe'); if (!f) return; const over = ((p.x + 1) / 2) * innerWidth + f.offsetWidth + 8 - innerWidth; this.place(f, p, -Math.max(0, over), -f.offsetHeight / 2); }
  /** короткая реплика Джестера во время игры */
  quip(text: string, ms = 3200) { const q = this.$('.quip'); q.textContent = text; q.classList.add('in'); clearTimeout(Number(q.dataset.id)); q.dataset.id = String(window.setTimeout(() => q.classList.remove('in'), ms)); }
  quipAt(p: THREE.Vector3) { this.place(this.$('.quip'), p); }
  /** число, всплывающее над монетами */
  float(p: THREE.Vector3, text: string, good: boolean) { const f = el('span', 'float ' + (good ? 'good' : 'bad'), `<b>${text}</b>`); this.$('.hud').append(f); this.place(f, p); setTimeout(() => f.remove(), 1700); }
  toast(html: string, tone: 'good' | 'bad' | 'info' = 'info', ms = 2300) { const t = this.$('.toast'); t.innerHTML = html; t.dataset.t = tone; t.classList.remove('in'); void t.offsetWidth; t.classList.add('in'); clearTimeout(Number(t.dataset.id)); t.dataset.id = String(window.setTimeout(() => t.classList.remove('in'), ms)); }
  hush() { for (const q of ['.toast', '.quip']) this.$(q).classList.remove('in'); }
  log(html: string) { const f = this.$('.feed'), li = el('li', '', html); f.append(li); while (f.children.length > 5) f.firstElementChild!.remove(); setTimeout(() => li.classList.add('old'), 6000); }
  banner(a: string, b = '', ms = 2600) { const n = this.$('.banner'); n.innerHTML = `<b>${a}</b>${b ? `<p>${b}</p>` : ''}`; n.classList.remove('in'); void n.offsetWidth; n.classList.add('in'); clearTimeout(Number(n.dataset.id)); n.dataset.id = String(window.setTimeout(() => n.classList.remove('in'), ms)); }

  // ------------------------------------------------------------ магазин
  shop(on: boolean) { if (on === this.shopOpen) return; this.shopOpen = on; this.$('.shop').classList.toggle('in', on); if (on) this.fillShop(); this.h?.shopToggled(on); }
  private fillShop() {
    const G = { defence: 'Защита', attack: 'Атака', special: 'Особые бонусы', royal: 'Для короля' } as const; this.$('.shop').innerHTML = `<h2>BLITZ CART <button data-a="shop" aria-label="Закрыть">×</button></h2><p>Покупка занимает ход. <span class="price">${COIN}${this.h.coins()}</span></p>` + (Object.keys(G) as (keyof typeof G)[]).map((g) => `<h3>${G[g]}</h3>` + ITEMS.filter((i) => i.group === g).map((i) => { const c = this.h.canBuy(i.id); return `<button data-buy="${i.id}" ${c.ok ? '' : 'disabled'}><i>${ICON[i.id]}</i><span><b>${i.name}</b><small>${c.ok ? i.text : `${i.text}. <em>${c.why}</em>`}</small></span><span class="price">${COIN}${this.h.price(i.id)}</span></button>`; }).join('')).join('');
  }

  // ------------------------------------------------------------ окна
  private open(html: string, cls = '') { const m = this.$('.modal'); m.className = `modal ${cls}`; m.hidden = false; m.innerHTML = `<div class="win" role="dialog" aria-modal="true">${html}</div>`; this.modal = m; m.querySelector<HTMLButtonElement>('button.pri')?.focus({ preventScroll: true }); return m; }
  close() { if (this.room.close()) return true; if (this.aimed) { this.aimDone(null); return true; } if (!this.modal) return false; this.modal.hidden = true; this.modal = null; this.h?.pause(false); return true; }
  get modalOpen() { return !!this.modal || this.room.open; }
  settings(inGame: boolean) {
    const party = inGame && this.h.party(); if (inGame) this.h.pause(true); const range = (k: 'master' | 'music' | 'sfx', n: string) => `<label>${n}<input type="range" min="0" max="1" step="0.05" data-k="${k}" value="${settings[k]}"></label>`; const seg = <K extends keyof Settings>(k: K, n: string, o: [Settings[K], string][], dis = false) => `<div class="seg"><span>${n}</span><div>${o.map(([v, l]) => `<button data-k="${k}" data-v="${String(v)}" class="${settings[k] === v ? 'on' : ''}" ${dis ? 'disabled' : ''}>${l}</button>`).join('')}</div></div>`;
    const m = this.open(`<h2>${party ? 'Настройки' : inGame ? 'Пауза' : 'Настройки'}</h2>${party ? '<p class="hint">Партия с друзьями не останавливается.' + (party === 'host' ? ' Ты хозяин комнаты: если выйдешь, игра закончится для всех.' : '') + '</p>' : ''}${range('master', 'Общая громкость')}${range('music', 'Музыка')}${range('sfx', 'Звуки')}${seg('quality', 'Графика', [['low', 'Низкая'], ['mid', 'Средняя'], ['high', 'Высокая']])}${party ? '' : seg('level', 'Джестер', [['easy', 'Добрый'], ['normal', 'Хитрый'], ['hard', 'Безжалостный']]) + seg('length', 'Партия', [['full', '12 минут'], ['quick', '5 минут']], inGame)}${inGame ? '' : seg('skin', 'Твой образ', SKINS.map(([k, n]) => [k, n] as [Settings['skin'], string]))}${seg('motion', 'Движение камеры', [[true, 'Есть'], [false, 'Нет']])}${party ? '' : seg('tutorial', 'Обучение', [[true, 'Показывать'], [false, 'Пропускать']])}<div class="foot">${inGame ? `<button data-x="quit">${party ? 'Покинуть игру' : 'Выйти в меню'}</button>` : ''}<button data-x="ok" class="pri">${inGame ? 'Вернуться к игре' : 'Готово'}</button></div>`);
    m.querySelectorAll<HTMLInputElement>('input[type=range]').forEach((i) => (i.oninput = () => setSetting(i.dataset.k as 'master', Number(i.value)))); m.querySelectorAll<HTMLButtonElement>('.seg button').forEach((b) => (b.onclick = () => { const k = b.dataset.k as 'quality', v = b.dataset.v!; setSetting(k, (v === 'true' ? true : v === 'false' ? false : v) as never); b.parentElement!.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); })); m.querySelector<HTMLButtonElement>('[data-x=ok]')!.onclick = () => this.close(); const q = m.querySelector<HTMLButtonElement>('[data-x=quit]'); if (q) q.onclick = () => { this.close(); this.h.quit(); };
  }
  notice(title: string, text: string) { this.open(`<h2>${title}</h2><p>${esc(text)}</p><div class="foot"><button data-x="ok" class="pri">Понятно</button></div>`).querySelector<HTMLButtonElement>('[data-x=ok]')!.onclick = () => this.close(); }
  rules() {
    this.h.pause(true); const row = (a: string, b: string) => `<tr><td>${a}</td><td>${b}</td></tr>`; const m = this.open(`<h2>Правила</h2><div class="scroll"><p>Каждый ход одно действие: взять карту, сыграть одну обычную карту, купить бонус или передать ход. На руке не больше 8 карт. Джокер ход не тратит.</p><h3>Масти</h3><table>${row('♠ Пики', '2–10 отнимают 5–45 монет, В замедляет кнопку, Д −80, К −100 и карта, Т крадёт 150')}${row('♥ Червы', '2–5 возвращают потери, 6–10 щит, В замок на карты, Д и К щиты с лечением, Т двойной щит и лечение')}${row('♦ Бубны', '2–10 дают 10–70 монет, В 40 и скидка 50%, Д 100, К 150, Т 250')}${row('♣ Крести', '2–5 подсмотреть, 6–8 обмен картой, 9–10 сброс карты, В пропуск хода, Д кража карты, К сброс двух, Т кража короны')}</table><h3>Жесты и взгляд</h3><p>Потяни пустое место мышью или пальцем, чтобы повернуть голову, либо зажми Q и E. A, D, W, S наклоняют тело, R возвращает взгляд на стол. Кнопки с жестами (клавиши от Z до запятой) видят все за столом.</p><h3>JOKER SLOT</h3><table>${row('J J J J', 'Корона')}${row('4 одной масти', '+500')}${row('3 одной масти', '+200')}${row('Пара, две пары, три джокера', '0')}${row('Нет совпадений', '−100')}</table><h3>Королевский барабан</h3><p>Шанс каждого имени: 10 долей, +5 за королевский билет, +1 за жетон, +5 за корону. Жетоны дают задания, победа в реакции, выигрыш в суперигре и три карты одной масти подряд.</p></div><div class="foot"><button data-x="ok" class="pri">Вернуться к игре</button></div>`); m.querySelector<HTMLButtonElement>('[data-x=ok]')!.onclick = () => this.close();
  }
  result(win: boolean, name: string, v: View, cb: (a: 'again' | 'menu') => void, party = false) {
    const m = this.open(`<div class="cr">${CROWN}</div><h2>${win ? by('Да здравствует король!', 'Да здравствует рождественский король!') : party ? `Корону забирает ${esc(name)}` : by('Корона у Джестера', 'Рождество у Джестера')}</h2><p>Барабан остановился на имени <b>${esc(name)}</b>.</p><div class="scroll2"><table>${[...v.players].sort((a, b) => Number(b.king) - Number(a.king) || b.coins - a.coins).map((p) => `<tr class="${p.id === v.me ? 'my' : ''}"><td>${esc(p.name)}${p.connected ? '' : ' (вышел)'}</td><td>${p.coins} монет</td><td>жетонов: ${p.tokens}</td></tr>`).join('')}</table></div><div class="foot"><button data-x="menu">В меню</button><button data-x="again" class="pri">${party ? 'Вернуться в лобби' : 'Ещё партию'}</button></div>`, 'res'); m.querySelectorAll<HTMLButtonElement>('[data-x]').forEach((b) => (b.onclick = () => { m.hidden = true; this.modal = null; cb(b.dataset.x as 'menu'); }));
  }
}
