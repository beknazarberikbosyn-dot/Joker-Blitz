// Рождественская версия 2D-графики: карты, обратная сторона, дорожка, инкрустация стола, барабан, подарочная бумага.
// usage: node tools/art/xmas.mjs <outDir> [only]
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)), out = process.argv[2];
fs.mkdirSync(out, { recursive: true });

const RED = '#b3141f', DRED = '#7d0d17', INK = '#16241f', PINE = '#0f3a2b', GREEN = '#1f6b43', LEAF = '#2f8a55', GOLD = '#c8963a', SNOW = '#ffffff', ICE = '#cfe3ee', PAPER = '#f8f3e8', SKIN = '#f3cba6', BLUE = '#2b5f8f';
const SUIT = {
  H: 'M0 38C-10 22-42 4-42-18C-42-34-31-43-20-43C-10-43-3-37 0-28C3-37 10-43 20-43C31-43 42-34 42-18C42 4 10 22 0 38Z',
  D: 'M0-46C8-30 20-13 34 0C20 13 8 30 0 46C-8 30-20 13-34 0C-20-13-8-30 0-46Z',
  S: 'M0-46C10-28 42-10 42 13C42 27 31 34 21 34C13 34 7 30 4 24C5 34 9 41 16 46L-16 46C-9 41-5 34-4 24C-7 30-13 34-21 34C-31 34-42 27-42 13C-42-10-10-28 0-46Z',
  C: 'M0-46C13-46 22-37 22-25C22-18 19-13 15-9C19-11 23-12 27-12C38-12 46-3 46 9C46 21 38 30 27 30C17 30 8 24 4 14C5 30 9 40 17 46L-17 46C-9 40-5 30-4 14C-8 24-17 30-27 30C-38 30-46 21-46 9C-46-3-38-12-27-12C-23-12-19-11-15-9C-19-13-22-18-22-25C-22-37-13-46 0-46Z',
};
// снежные шапки: лежат на верхнем крае каждой масти
const CAP = {
  H: 'M-41-22C-40-36-30-45-19-45C-10-45-3-39 0-30C3-39 10-45 19-45C30-45 40-36 41-22C38-17 34-19 32-24C29-29 25-27 24-21C22-14 17-15 16-22C14-28 9-27 6-22C3-15-3-15-6-22C-9-28-13-27-15-21C-17-13-23-14-24-22C-26-28-30-27-32-23C-34-18-39-17-41-22Z',
  D: 'M0-49C4-41 11-31 17-23C15-17 11-20 10-24C7-29 5-26 4-20C3-14-1-15-2-20C-4-26-7-25-9-21C-11-16-15-18-17-23C-11-31-4-41 0-49Z',
  S: 'M0-49C6-37 18-26 28-16C27-9 22-10 20-14C17-19 14-18 13-12C11-6 7-7 6-13C5-19 1-19 0-14C-2-8-6-9-7-14C-9-20-13-18-14-13C-16-8-20-8-21-13C-23-17-27-10-28-16C-18-26-6-37 0-49Z',
  C: 'M-22-27C-21-39-12-48 0-48C12-48 21-39 22-27C20-22 16-24 14-28C11-32 8-29 7-24C5-18 0-19-1-25C-3-31-7-30-9-26C-12-21-20-21-22-27ZM-45 5C-44-6-36-14-27-14C-23-14-20-13-17-11C-17-5-21-6-23-3C-25 2-30 1-31-3C-33-6-36-3-38 2C-40 7-45 9-45 5ZM45 5C44-6 36-14 27-14C23-14 20-13 17-11C17-5 21-6 23-3C25 2 30 1 31-3C33-6 36-3 38 2C40 7 45 9 45 5Z',
};
const hue = (s) => (s === 'H' || s === 'D' ? RED : PINE);
const plain = (k, x, y, s, f, rot = 0, extra = '') => `<path d="${SUIT[k]}" transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" fill="${f}" ${extra}/>`;
const suit = (k, x, y, s, rot = 0) => { const c = hue(k); return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="${SUIT[k]}" fill="${c}"/><path d="${CAP[k]}" fill="${SNOW}" stroke="${c}" stroke-width="2.6" stroke-linejoin="round"/></g>`; };
const flake = (x, y, r, c, w = 2, op = 1) => `<g transform="translate(${x} ${y})" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" opacity="${op}">${[0, 60, 120, 180, 240, 300].map((a) => `<path d="M0 0V${-r}M0 ${-r * 0.45}L${-r * 0.24} ${-r * 0.68}M0 ${-r * 0.45}L${r * 0.24} ${-r * 0.68}M0 ${-r * 0.74}L${-r * 0.16} ${-r * 0.9}M0 ${-r * 0.74}L${r * 0.16} ${-r * 0.9}" transform="rotate(${a})"/>`).join('')}</g>`;
const star = (x, y, r, f, n = 5, k = 0.42, extra = '') => `<path d="${[...Array(n * 2)].map((_, i) => { const a = (i * Math.PI) / n, q = i % 2 ? r * k : r; return `${i ? 'L' : 'M'}${(x + q * Math.sin(a)).toFixed(1)} ${(y - q * Math.cos(a)).toFixed(1)}`; }).join('')}Z" fill="${f}" ${extra}/>`;
const holleaf = (rot, s = 1, f = GREEN) => `<g transform="rotate(${rot}) scale(${s})"><path d="M0 0C5-4 4-10 10-12C11-18 9-21 12-27C8-29 9-35 7-40C3-42 2-47 0-54C-2-47-3-42-7-40C-9-35-8-29-12-27C-9-21-11-18-10-12C-4-10-5-4 0 0Z" fill="${f}" stroke="${PINE}" stroke-width="2"/><path d="M0-4V-46" stroke="#8fc7a0" stroke-width="1.6"/></g>`;
const holly = (x, y, s = 1, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${holleaf(-62)}${holleaf(28, 0.95, LEAF)}${holleaf(-18, 0.8, GREEN)}<circle cx="-6" cy="2" r="7.5" fill="${RED}" stroke="${DRED}" stroke-width="1.5"/><circle cx="8" cy="3" r="7.5" fill="${RED}" stroke="${DRED}" stroke-width="1.5"/><circle cx="1" cy="-9" r="7.5" fill="#cf2531" stroke="${DRED}" stroke-width="1.5"/><g fill="#fff" opacity=".8"><circle cx="-8" cy="0" r="2"/><circle cx="6" cy="1" r="2"/><circle cx="-1" cy="-11" r="2"/></g></g>`;
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** еловый венок */
function wreath(x, y, R, n = 90, len = 24, k = 3) {
  seed = 77; let s = ''; for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = (i / n) * 360 + rnd() * 4, r = R + (j - (k - 1) / 2) * len * 0.36, f = [PINE, GREEN, LEAF][(i + j) % 3]; s += `<path d="M0 0L${(rnd() - 0.5) * 6} ${-len * (0.8 + rnd() * 0.4)}" stroke="${f}" stroke-width="${len * 0.13}" stroke-linecap="round" transform="rotate(${a.toFixed(1)}) translate(0 ${-r}) rotate(${(70 + (rnd() - 0.5) * 80 + (j - 1) * 30).toFixed(0)})"/>`; }
  return `<g transform="translate(${x} ${y})">${s}</g>`;
}
const bow = (x, y, s, c = RED, d = DRED) => `<g transform="translate(${x} ${y}) scale(${s})" stroke="${d}" stroke-width="2.4" stroke-linejoin="round"><path d="M-3 4C-14 22-20 32-30 44L-17 42L-12 52C-4 36 0 22 2 6Z" fill="${c}"/><path d="M3 4C14 22 20 32 30 44L17 42L12 52C4 36 0 22-2 6Z" fill="${c}"/><path d="M0 0C-14-22-38-26-42-10C-45 6-24 14 0 0Z" fill="${c}"/><path d="M0 0C14-22 38-26 42-10C45 6 24 14 0 0Z" fill="${c}"/><path d="M-10-3C-20-10-30-12-34-6M10-3C20-10 30-12 34-6" fill="none"/><rect x="-8" y="-9" width="16" height="17" rx="5" fill="${c}"/></g>`;

// ------------------------------------------------------------------ карты
const CW = 372, CH = 520, RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const PIPS = {
  2: [[1, 0], [1, 6]], 3: [[1, 0], [1, 3], [1, 6]], 4: [[0, 0], [2, 0], [0, 6], [2, 6]], 5: [[0, 0], [2, 0], [1, 3], [0, 6], [2, 6]], 6: [[0, 0], [2, 0], [0, 3], [2, 3], [0, 6], [2, 6]],
  7: [[0, 0], [2, 0], [1, 1.5], [0, 3], [2, 3], [0, 6], [2, 6]], 8: [[0, 0], [2, 0], [1, 1.5], [0, 3], [2, 3], [1, 4.5], [0, 6], [2, 6]],
  9: [[0, 0], [2, 0], [0, 2], [2, 2], [1, 3], [0, 4], [2, 4], [0, 6], [2, 6]], 10: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2], [0, 4], [2, 4], [1, 5], [0, 6], [2, 6]],
};
const cane = `<rect x="7" y="7" width="${CW - 14}" height="${CH - 14}" rx="17" fill="none" stroke="#fff" stroke-width="10"/><rect x="7" y="7" width="${CW - 14}" height="${CH - 14}" rx="17" fill="none" stroke="url(#cane)" stroke-width="10"/><rect x="13" y="13" width="${CW - 26}" height="${CH - 26}" rx="12" fill="none" stroke="${GOLD}" stroke-width="1.8"/>`;
const marks = [[92, 150, 30], [290, 118, 22], [186, 215, 40], [70, 330, 24], [300, 300, 34], [120, 440, 34], [262, 420, 26], [210, 80, 20]].map(([x, y, r]) => flake(x, y, r, '#bcd4e2', 2.4, 0.42)).join('');
const drift = `<path d="M13 ${CH - 48}C70 ${CH - 74} 120 ${CH - 34} 186 ${CH - 50}C250 ${CH - 66} 300 ${CH - 34} ${CW - 13} ${CH - 60}V${CH - 25}A12 12 0 0 1 ${CW - 25} ${CH - 13}H25A12 12 0 0 1 13 ${CH - 25}Z" fill="#e4eff6" opacity=".9"/>`;
const paper = `<rect width="${CW}" height="${CH}" fill="url(#paper)"/>${marks}${cane}`;
const corner = holly(326, 46, 0.62, 100) + `<g transform="rotate(180 ${CW / 2} ${CH / 2})">${holly(326, 46, 0.62, 100)}</g>`;
function index(r, s) {
  const c = hue(s), x = 43, one = `<text x="${r === '10' ? x + 1 : x}" y="70" font-family="Alegreya SC" font-weight="800" font-size="${r === '10' ? 55 : 63}" letter-spacing="${r === '10' ? -5 : 0}" text-anchor="middle" fill="${c}" stroke="${PAPER}" stroke-width="5" paint-order="stroke">${r}</text>${plain(s, x, 100, 0.46, c)}`;
  return one + `<g transform="rotate(180 ${CW / 2} ${CH / 2})">${one}</g>`;
}
// --- картинки: полуфигуры в рамке 236x205, вторая половина повёрнута
const L = `stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
const fur = (d, w = 17) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 4}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#cddbe2" stroke-width="${w * 0.5}" stroke-linecap="round" stroke-dasharray="1 9" transform="translate(1 3)"/>`;
const PALS = { H: [RED, GREEN, '#f3dcae', GOLD], D: ['#c4561d', BLUE, '#f6e3b4', GOLD], S: [PINE, RED, '#dbe9ef', GOLD], C: ['#27507a', DRED, '#e8efe0', GOLD] };
const eyes = (y, dx, c, r = 4.6) => `<g>${[-1, 1].map((k) => `<ellipse cx="${118 + k * dx}" cy="${y}" rx="${r * 1.35}" ry="${r}" fill="#fff" ${L} stroke-width="1.6"/><circle cx="${118 + k * dx}" cy="${y}" r="${r * 0.66}" fill="${c}"/><circle cx="${118 + k * dx + 1}" cy="${y - 1.2}" r="1" fill="#fff"/>`).join('')}</g>`;
const ITEM = {
  cane: (x, y, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 60V-34C0-58 34-58 34-34" fill="none" stroke="${INK}" stroke-width="17" stroke-linecap="round"/><path d="M0 60V-34C0-58 34-58 34-34" fill="none" stroke="#fff" stroke-width="12.5" stroke-linecap="round"/><path d="M0 60V-34C0-58 34-58 34-34" fill="none" stroke="${RED}" stroke-width="12.5" stroke-dasharray="8 9"/></g>`,
  gift: (x, y, c, c2, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-26" y="-18" width="52" height="42" fill="${c}" ${L}/><rect x="-30" y="-28" width="60" height="14" fill="${c}" ${L}/><rect x="-6" y="-28" width="12" height="52" fill="${c2}" ${L} stroke-width="1.6"/>${bow(0, -31, 0.42, c2, INK)}</g>`,
  bell: (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" ${L}><path d="M-22 16C-14 8-18-24 0-26C18-24 14 8 22 16Z" fill="${GOLD}"/><path d="M-26 16H26V22H-26Z" fill="#e3b75c"/><circle cx="0" cy="28" r="6" fill="${INK}"/>${bow(0, -28, 0.4)}</g>`,
  lamp: (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" ${L}><path d="M0-52V-34" /><circle cx="0" cy="-42" r="8" fill="none"/><path d="M-18-22L0-36L18-22Z" fill="${GOLD}"/><rect x="-14" y="-22" width="28" height="40" fill="#ffe9a6"/><path d="M0 12C-9 2-2-4 0-14C3-4 9 2 0 12Z" fill="#f08a24" stroke-width="1.4"/><rect x="-18" y="18" width="36" height="8" fill="${GOLD}"/></g>`,
  hammer: (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})" ${L}><rect x="-5" y="-30" width="10" height="82" rx="4" fill="#b57a3c"/><rect x="-26" y="-48" width="52" height="24" rx="6" fill="${RED}"/><path d="M-14-48V-24M14-48V-24" stroke="${GOLD}" stroke-width="4"/></g>`,
  wand: (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 70V-20" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M0 70V-20" stroke="${GOLD}" stroke-width="4.5" stroke-linecap="round"/><circle cy="-42" r="29" fill="${ICE}" ${L}/>${flake(0, -42, 24, BLUE, 3)}</g>`,
  staff: (x, y) => `<g transform="translate(${x} ${y})"><path d="M0 140V-60" stroke="${INK}" stroke-width="11"/><path d="M0 140V-60" stroke="${GOLD}" stroke-width="6.5"/>${star(0, -72, 24, '#f2c95a', 8, 0.5, L)}<circle cy="-72" r="7" fill="${RED}" ${L} stroke-width="1.6"/></g>`,
};
function jack(s) {
  const [a, b, c, g] = PALS[s], tw = { H: ITEM.cane(202, 150, 8, 1), D: ITEM.hammer(204, 140, 12), S: ITEM.bell(200, 128, 1.05), C: ITEM.gift(196, 142, RED, GOLD, 1.0) }[s], flip = s === 'S' || s === 'D';
  return `<g ${flip ? 'transform="translate(236 0) scale(-1 1)"' : ''}>
  <path d="M8 208C14 160 50 146 82 142L154 142C186 146 222 160 228 208Z" fill="${a}" ${L}/><path d="M92 142L118 208L144 142Z" fill="${b}" ${L}/>
  ${[0, 1, 2].map((i) => `<circle cx="118" cy="${160 + i * 17}" r="5.5" fill="${g}" ${L} stroke-width="1.6"/>`).join('')}
  ${[0, 1, 2, 3].map((i) => `<path d="M${22 + i * 15} ${206 - i * 6}V${176 - i * 6}" stroke="${c}" stroke-width="4"/>`).join('')}
  <path d="M118 126L62 138L52 166L78 160L84 180L102 160L118 176L134 160L152 180L158 160L184 166L174 138Z" fill="${c}" ${L}/>${[[52, 169], [85, 183], [118, 179], [151, 183], [184, 169]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.6" fill="${g}" ${L} stroke-width="1.6"/>`).join('')}
  <path d="M74 92C50 84 36 70 26 56C28 86 46 112 76 112Z" fill="${SKIN}" ${L}/><path d="M162 92C186 84 200 70 210 56C208 86 190 112 160 112Z" fill="${SKIN}" ${L}/><path d="M66 98C54 92 46 86 40 76M170 98C182 92 190 86 196 76" fill="none" stroke="#c98a63" stroke-width="3"/>
  <path d="M72 78C72 122 96 140 118 140C140 140 164 122 164 78Z" fill="${SKIN}" ${L}/><path d="M72 84C70 74 74 66 80 62L98 66L112 60L126 66L142 60L158 64C166 70 166 78 164 88C156 84 152 78 150 72C140 80 126 80 118 74C106 82 92 80 86 72C84 80 78 84 72 84Z" fill="#a35a22" ${L}/>
  ${eyes(96, 18, GREEN)}<path d="M90 86C95 82 104 82 109 86M127 86C132 82 141 82 146 86" fill="none" ${L}/><path d="M118 98C114 108 113 112 118 113C123 113 122 108 119 106" fill="#e79b7c" ${L} stroke-width="1.8"/><circle cx="90" cy="112" r="8" fill="#e4684f" opacity=".45"/><circle cx="146" cy="112" r="8" fill="#e4684f" opacity=".45"/><path d="M100 118C108 128 128 128 136 118" fill="none" ${L}/>
  <path d="M66 62C70 34 92 14 128 8C164 4 196 22 214 46C192 38 172 42 160 62Z" fill="${b}" ${L}/><path d="M96 20C100 32 98 44 90 60M130 10C138 26 140 42 136 60M164 12C168 22 166 32 160 42" fill="none" stroke="${c}" stroke-width="5"/><circle cx="216" cy="49" r="9" fill="${g}" ${L}/>
  ${fur('M66 64C96 54 140 54 170 64', 15)}
  ${tw}<path d="M176 176C186 164 204 160 214 168C222 176 216 190 204 194C190 198 178 192 176 176Z" fill="${SKIN}" ${L}/><path d="M190 166L188 184M201 164L200 186" stroke="#c98a63" stroke-width="2"/></g>`;
}
function queen(s) {
  const [a, b, c, g] = PALS[s], hair = { H: '#d99a35', D: '#7a3d1c', S: '#e9e3d6', C: '#35211b' }[s], tw = { H: ITEM.lamp(202, 134, 1.0), D: ITEM.wand(204, 124, 10), S: ITEM.wand(204, 124, 10), C: ITEM.lamp(202, 134, 1.0) }[s], flip = s === 'H' || s === 'C';
  return `<g ${flip ? 'transform="translate(236 0) scale(-1 1)"' : ''}>
  <path d="M6 208C12 168 44 148 84 142H152C192 148 224 168 230 208Z" fill="${a}" ${L}/><path d="M100 146L96 208H140L136 146Z" fill="${c}" ${L}/>${[0, 1, 2, 3].map((i) => `<path d="M101 ${158 + i * 14}L118 ${166 + i * 14}L135 ${158 + i * 14}" fill="none" stroke="${b}" stroke-width="3"/>`).join('')}
  ${[[44, 184], [70, 168], [26, 202], [192, 184], [166, 168]].map(([x, y]) => flake(x, y, 10, c, 2)).join('')}
  <path d="M74 64C56 104 60 138 70 160C80 156 86 150 90 142L92 70ZM162 64C180 104 176 138 166 160C156 156 150 150 146 142L144 70Z" fill="${hair}" ${L}/>
  <path d="M70 146C54 158 48 176 52 206" fill="none" stroke="${INK}" stroke-width="21"/><path d="M70 146C54 158 48 176 52 206" fill="none" stroke="${hair}" stroke-width="16.5"/><path d="M62 146L58 160L48 164M56 162L56 178L44 182M50 180L56 194L46 200" fill="none" stroke="${INK}" stroke-width="2"/>
  <path d="M80 74C78 114 98 138 118 138C138 138 158 114 156 74Z" fill="#f8d9bd" ${L}/><path d="M80 82C84 66 104 58 118 58C132 58 152 66 156 82C146 78 134 72 118 72C102 72 90 78 80 82Z" fill="${hair}" ${L}/>
  ${eyes(96, 17, BLUE, 4.4)}<path d="M92 86C97 82 104 82 109 85M127 85C132 82 139 82 144 86" fill="none" ${L}/><path d="M92 92L87 89M144 92L149 89" ${L} stroke-width="2"/><path d="M118 98C116 106 115 110 119 111" fill="none" ${L} stroke-width="1.8"/><path d="M108 121C113 116 116 118 118 119C120 118 123 116 128 121C123 128 113 128 108 121Z" fill="${RED}" ${L} stroke-width="1.6"/><circle cx="94" cy="112" r="8" fill="#ef7f72" opacity=".45"/><circle cx="142" cy="112" r="8" fill="#ef7f72" opacity=".45"/>
  <path d="M64 70C66 40 92 34 118 4C144 34 170 40 172 70C156 60 136 56 118 56C100 56 80 60 64 70Z" fill="${b}" ${L}/><path d="M72 62C76 46 96 40 118 16C140 40 160 46 164 62" fill="none" stroke="${g}" stroke-width="3.5"/>${flake(118, 38, 13, '#fff', 2.6)}${[[92, 49], [144, 49], [78, 57], [158, 57]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="#fff" ${L} stroke-width="1.2"/>`).join('')}<circle cx="118" cy="5" r="6" fill="#fff" ${L}/>
  ${fur('M68 152C88 140 104 150 118 156C132 150 148 140 168 152', 20)}<circle cx="118" cy="158" r="8" fill="${RED}" ${L}/>
  ${tw}<path d="M172 184C182 170 200 166 212 172C222 180 216 194 204 198C190 202 176 198 172 184Z" fill="${c}" ${L}/><path d="M172 186L186 204" stroke="#fff" stroke-width="10" stroke-linecap="round"/></g>`;
}
function king(s) {
  const [a, b, c, g] = PALS[s], tw = { H: ITEM.staff(204, 110), D: ITEM.bell(200, 136, 1.15), S: ITEM.staff(204, 110), C: ITEM.gift(198, 142, RED, GOLD, 1.1) }[s], flip = s === 'D' || s === 'S';
  return `<g ${flip ? 'transform="translate(236 0) scale(-1 1)"' : ''}>
  <path d="M2 208C8 160 44 140 84 136H152C192 140 228 160 234 208Z" fill="${a}" ${L}/>${[[34, 190], [58, 168], [178, 168], [200, 192]].map(([x, y]) => star(x, y, 9, g, 4, 0.35)).join('')}
  ${fur('M52 206C46 180 50 162 62 148', 15)}${fur('M184 206C190 180 186 162 174 148', 15)}
  <path d="M70 72C62 100 58 130 70 156C78 178 96 196 118 206C140 196 158 178 166 156C178 130 174 100 166 72Z" fill="#fff" ${L}/>
  <path d="M78 66C76 96 90 116 118 116C146 116 160 96 158 66Z" fill="${SKIN}" ${L}/><circle cx="90" cy="98" r="9" fill="#e2604c" opacity=".55"/><circle cx="146" cy="98" r="9" fill="#e2604c" opacity=".55"/>
  ${eyes(86, 17, '#3a78a8', 4.4)}<path d="M88 76C95 68 105 70 110 76M126 76C131 70 141 68 148 76" fill="none" stroke="${INK}" stroke-width="9.5" stroke-linecap="round"/><path d="M88 76C95 68 105 70 110 76M126 76C131 70 141 68 148 76" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round"/>
  <circle cx="101" cy="87" r="11" fill="none" stroke="${g}" stroke-width="2.6"/><circle cx="135" cy="87" r="11" fill="none" stroke="${g}" stroke-width="2.6"/><path d="M112 86H124" stroke="${g}" stroke-width="2.6"/><ellipse cx="118" cy="100" rx="9" ry="7.5" fill="#e98a72" ${L} stroke-width="1.8"/>
  <path d="M118 108C108 100 92 104 78 122C90 126 106 124 118 116C130 124 146 126 158 122C144 104 128 100 118 108Z" fill="#fff" ${L}/><path d="M108 123C113 129 123 129 128 123C124 134 112 134 108 123Z" fill="${DRED}" ${L} stroke-width="1.6"/>
  <g fill="none" stroke="#a9bcc6" stroke-width="2.6" stroke-linecap="round"><path d="M80 126C78 146 88 164 100 178M94 132C94 150 102 168 114 186M118 138V196M142 132C142 150 134 168 122 186M156 126C158 146 148 164 136 178"/></g>
  <path d="M68 60C72 32 94 12 126 10C166 8 194 34 200 76C184 58 172 54 160 62Z" fill="${a === PINE ? RED : a}" ${L}/><path d="M118 14C130 26 150 36 172 40M96 26C108 36 118 44 124 56" fill="none" stroke="${INK}" stroke-width="2" opacity=".55"/><circle cx="201" cy="82" r="12" fill="#fff" ${L}/>
  ${fur('M68 62C98 52 138 52 168 62', 19)}${holly(84, 56, 0.42, 10)}
  ${tw}<path d="M176 178C184 164 204 160 214 168C222 178 216 194 202 198C188 202 176 194 176 178Z" fill="${INK}"/><path d="M178 192L192 206" stroke="#fff" stroke-width="12" stroke-linecap="round"/></g>`;
}
const HX = 68, HY = 55, HW = 236, HH = 205;
function court(s, r) {
  const [a, b] = PALS[s], f = { J: jack, Q: queen, K: king }[r](s), id = s + r, half = `<g clip-path="url(#h${id})"><rect x="${HX}" y="${HY}" width="${HW}" height="${HH}" fill="#eef5f8"/>${[[92, 84, 9], [280, 96, 8], [84, 160, 7], [288, 170, 9], [110, 62, 6], [262, 64, 6]].map(([x, y, q]) => flake(x, y, q, '#9fc0d4', 1.8)).join('')}<g transform="translate(${HX} ${HY + 4})">${f}</g>${suit(s, HX + 34, HY + 38, 0.72)}</g>`;
  return `<clipPath id="h${id}"><rect x="${HX}" y="${HY}" width="${HW}" height="${HH}"/></clipPath>${half}<g transform="rotate(180 ${CW / 2} ${CH / 2})">${half}</g>
  <path d="M${HX} 260H${HX + HW}" stroke="${INK}" stroke-width="13"/><path d="M${HX} 260H${HX + HW}" stroke="#fff" stroke-width="9"/><path d="M${HX} 260H${HX + HW}" stroke="url(#cane)" stroke-width="9"/>${bow(186, 258, 0.5, a === RED ? GREEN : RED, INK)}
  <rect x="${HX}" y="${HY}" width="${HW}" height="410" fill="none" stroke="${GOLD}" stroke-width="3.4"/><rect x="${HX - 5}" y="${HY - 5}" width="${HW + 10}" height="420" rx="3" fill="none" stroke="${b}" stroke-width="1.8"/>`;
}
function card(s, r) {
  let b = paper;
  if (PIPS[r]) b += corner + PIPS[r].map(([x, y]) => suit(s, 112 + x * 74, 92 + y * 56, 0.7, y > 3 ? 180 : 0)).join('');
  else if (r === 'A') b += `${corner}<g>${wreath(186, 256, 112, 84, 30)}${[...Array(9)].map((_, i) => { const a = (i + 0.5) / 9 * 6.283 + 0.35; return `<circle cx="${186 + 112 * Math.sin(a)}" cy="${256 - 112 * Math.cos(a)}" r="${i % 3 ? 7 : 10}" fill="${i % 3 === 0 ? GOLD : i % 3 === 1 ? RED : '#fff'}" stroke="${INK}" stroke-width="1.6"/>`; }).join('')}${bow(186, 372, 0.95)}</g>${suit(s, 186, 256, 1.55)}`;
  else b += court(s, r);
  return b + index(r, s);
}
// --- джокеры: шут в рождественском колпаке и Крампус
function jesterHalf(a, b2, id) {
  return `<g id="${id}"><path d="M186 262L60 262L92 214L70 196L118 188L112 150L160 176L186 140L212 176L260 150L254 188L302 196L280 214L312 262Z" fill="#fff" ${L}/><path d="M186 262L104 262L128 206L160 196L186 160L212 196L244 206L268 262Z" fill="${a}" ${L}/><path d="M186 160L186 262L104 262L128 206L160 196Z" fill="${b2}"/>
  <path d="M186 84C150 34 96 32 66 66C54 80 48 98 50 118C66 96 88 92 104 104C122 118 130 132 134 154L186 120Z" fill="${b2}" ${L}/><path d="M186 84C222 34 276 32 306 66C318 80 324 98 322 118C306 96 284 92 268 104C250 118 242 132 238 154L186 120Z" fill="${a}" ${L}/>
  <g stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"><path d="M118 47C112 62 112 80 122 98"/><path d="M88 54C80 68 80 82 86 96"/><path d="M254 47C260 62 260 80 250 98"/><path d="M284 54C292 68 292 82 286 96"/></g><circle cx="49" cy="127" r="13" fill="#fff" ${L}/><circle cx="323" cy="127" r="13" fill="#fff" ${L}/>
  <path d="M138 112C138 92 160 84 186 84C212 84 234 92 234 112C236 150 214 196 186 206C158 196 136 150 138 112Z" fill="#fbf7ee" stroke="${INK}" stroke-width="3"/><path d="M148 132C156 120 170 122 176 134C168 142 154 142 148 132Z" fill="${INK}"/><path d="M224 132C216 120 202 122 196 134C204 142 218 142 224 132Z" fill="${INK}"/><path d="M146 122C156 110 168 112 178 122M226 122C216 110 204 112 194 122" ${L} fill="none"/><path d="M162 142L158 162L154 142Z" fill="${RED}"/><path d="M210 142L214 162L218 142Z" fill="${GREEN}"/>
  <circle cx="186" cy="148" r="11" fill="${RED}" ${L}/><circle cx="183" cy="145" r="3" fill="#fff"/><path d="M152 160C164 176 176 172 186 170C196 172 208 176 220 160C214 186 200 194 186 194C172 194 158 186 152 160Z" fill="${RED}" ${L}/><path d="M160 170C174 180 198 180 212 170C202 184 170 184 160 170Z" fill="#fff"/>
  ${fur('M138 106C158 92 214 92 234 106', 16)}${holly(186, 100, 0.5, 18)}</g>`;
}
function krampusHalf(id) {
  const F = '#3a2c28', D = '#241a19', H = '#b9b2a4', S = '#b58a6c'; const horn = (k) => `<g transform="translate(186 0) scale(${k} 1)"><path d="M26 98C34 60 62 30 98 34C122 38 132 60 126 84C116 66 100 60 86 72C70 84 62 100 58 116Z" fill="${H}" ${L}/><path d="M42 76L62 88M56 56L74 72M76 42L88 62M100 38L102 60" stroke="${INK}" stroke-width="2.6"/></g>`;
  return `<g id="${id}"><path d="M52 262C56 214 92 190 130 184H242C280 190 316 214 320 262Z" fill="${F}" ${L}/><g stroke="${D}" stroke-width="5" stroke-linecap="round">${[70, 92, 114, 258, 280, 302].map((x, i) => `<path d="M${x} ${224 + (i % 3) * 8}l-6 16M${x + 8} ${208 + (i % 2) * 8}l-5 14"/>`).join('')}</g>
  <path d="M132 190L186 262L240 190" fill="none" stroke="#7a4a26" stroke-width="12"/><circle cx="186" cy="238" r="13" fill="${GOLD}" ${L}/>
  ${horn(-1)}${horn(1)}<path d="M132 128C108 118 92 104 84 86C82 118 100 146 134 150ZM240 128C264 118 280 104 288 86C290 118 272 146 238 150Z" fill="${S}" ${L}/>
  <path d="M130 118C126 84 156 76 186 76C216 76 246 84 242 118C244 152 220 198 186 206C152 198 128 152 130 118Z" fill="${S}" ${L}/><path d="M130 120C126 82 152 72 166 88L186 72L206 88C220 72 246 82 242 120C234 106 224 100 212 102L186 96L160 102C148 100 138 106 130 120Z" fill="${F}" ${L}/>
  <path d="M142 112L178 128L174 116C164 106 152 104 142 112ZM230 112L194 128L198 116C208 106 220 104 230 112Z" fill="${INK}"/><path d="M148 130C156 122 168 126 174 134C166 140 154 140 148 130ZM224 130C216 122 204 126 198 134C206 140 218 140 224 130Z" fill="#ffd34d" ${L} stroke-width="1.8"/><circle cx="163" cy="132" r="3.4" fill="${INK}"/><circle cx="209" cy="132" r="3.4" fill="${INK}"/>
  <path d="M176 146C180 140 192 140 196 146C200 154 194 158 186 156C178 158 172 154 176 146Z" fill="#8d5f48" ${L}/><path d="M146 160C164 170 208 170 226 160C218 182 202 188 186 188C170 188 154 182 146 160Z" fill="#3a0a0c" ${L}/><path d="M156 164L160 178L166 167ZM216 164L212 178L206 167Z" fill="#fff" ${L} stroke-width="1.6"/>
  <path d="M174 174C174 200 172 220 186 232C202 222 199 198 198 174Z" fill="#e0607a" ${L}/><path d="M186 178V216" stroke="#a83350" stroke-width="2.6"/></g>`;
}
function joker(half, half2, col, id) {
  const word = [...'JOKER'].map((ch, i) => `<text x="40" y="${58 + i * 33}" font-family="Alegreya SC" font-weight="800" font-size="36" text-anchor="middle" fill="${col}">${ch}</text>`).join('');
  return paper + `<g>${half}</g><g transform="rotate(180 186 260)">${half2}</g><path d="M50 260H322" stroke="${INK}" stroke-width="13"/><path d="M50 260H322" stroke="#fff" stroke-width="9"/><path d="M50 260H322" stroke="url(#cane)" stroke-width="9"/>${bow(186, 258, 0.6, id === 'k' ? RED : GREEN, INK)}${word}<g transform="rotate(180 186 260)">${word}</g>`;
}
// --- рубашка: вязаный свитер
const DEER = ['..#...#......', '#.#...#.#....', '.##...##.....', '..##.##......', '...###.......', '..####.......', '.######......', '...########..', '...#########.', '...########.#', '...##....##..', '...#.#..#.#..', '...#.#..#.#..'];
const TREE = ['....#....', '...###...', '..#####..', '...###...', '..#####..', '.#######.', '..#####..', '.#######.', '#########', '....#....', '....#....'];
const FLK = ['...#...#...#...', '....#..#..#....', '.....#.#.#.....', '#..#..###..#..#', '.#..#..#..#..#.', '..#..#####..#..', '...#..###..#...', '#######.#######', '...#..###..#...', '..#..#####..#..', '.#..#..#..#..#.', '#..#..###..#..#', '.....#.#.#.....', '....#..#..#....', '...#...#...#...'];
function knit(W, H, u, rows, base) { // rows: [y, bitmap | 'zig' | 'dot', colour, шаг, сдвиг]
  const v = u * 0.92, st = (x, y, c) => `<path d="M${(x * u).toFixed(1)} ${(y * v).toFixed(1)}l${u / 2} ${v * 0.62}l${u / 2} ${-v * 0.62}v${v * 0.86}l${-u / 2} ${v * 0.62}l${-u / 2} ${-v * 0.62}Z" fill="${c}"/>`; let s = '';
  const nx = Math.ceil(W / u), ny = Math.ceil(H / v), px = new Map(); const put = (x, y, c) => px.set(((x % nx) + nx) % nx + ',' + y, c);
  for (const [y0, k, c, step, off] of rows) for (let x0 = off; x0 < nx + off; x0 += step) { if (k === 'dot') put(x0, y0, c); else if (k === 'zig') { put(x0, y0, c); put(x0 + 1, y0 + 1, c); put(x0 + 2, y0 + 2, c); put(x0 + 3, y0 + 1, c); } else if (k === 'line') put(x0, y0, c); else k.forEach((r, j) => [...r].forEach((q, i) => q === '#' && put(x0 + i, y0 + j, c))); }
  for (let y = -1; y < ny; y++) for (let x = 0; x < nx; x++) s += st(x, y, px.get(x + ',' + y) ?? base[(x * 7 + y * 3) % base.length]); return s;
}
const WL = '#f6efe2';
function back() {
  const half = [[1, 'line', GREEN, 1, 0], [2, 'dot', WL, 2, 0], [3, 'line', GREEN, 1, 0], [6, FLK, WL, 21, 3], [23, 'zig', WL, 4, 0], [27, 'dot', '#e0b45a', 2, 0]], ny = 73, rows = [...half, ...half.map(([y, k, c, s, o]) => [Array.isArray(k) ? ny - 1 - y - k.length : k === 'zig' ? ny - 4 - y : ny - 1 - y, k, c, s, o]), [30, DEER, WL, 14, 0]];
  return `<rect width="${CW}" height="${CH}" fill="#fff"/><rect x="8" y="8" width="${CW - 16}" height="${CH - 16}" rx="14" fill="none" stroke="url(#cane)" stroke-width="11"/><clipPath id="bk"><rect x="18" y="18" width="336" height="484" rx="9"/></clipPath><g clip-path="url(#bk)"><rect width="${CW}" height="${CH}" fill="#5e0810"/><g transform="translate(18 18)">${knit(336, 484, 8, rows, ['#a8141f', '#a01019', '#ae1a25', '#a51420'])}</g></g><rect x="18" y="18" width="336" height="484" rx="9" fill="none" stroke="${GOLD}" stroke-width="3"/>
  <circle cx="186" cy="260" r="82" fill="#8f0e18" stroke="${GOLD}" stroke-width="3"/>${wreath(186, 260, 84, 80, 24)}${[...Array(10)].map((_, i) => { const a = i / 10 * 6.283 + 0.31; return `<circle cx="${186 + 84 * Math.sin(a)}" cy="${260 - 84 * Math.cos(a)}" r="${i % 2 ? 6.5 : 8}" fill="${i % 2 ? RED : GOLD}" stroke="${INK}" stroke-width="1.4"/>`; }).join('')}<path d="M208 214L160 270H186L166 310L214 250H188Z" fill="#f0c45a" stroke="#5e0810" stroke-width="3" stroke-linejoin="round"/>`;
}
const defs = `<defs><radialGradient id="paper" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="#fdfaf3"/><stop offset=".75" stop-color="${PAPER}"/><stop offset="1" stop-color="#e3e9ea"/></radialGradient><pattern id="cane" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="13" height="26" fill="${RED}"/><rect x="18" width="2.6" height="26" fill="${GREEN}"/></pattern></defs>`;
function atlas() {
  const cells = []; for (const s of ['S', 'H', 'D', 'C']) for (const r of RANKS) cells.push(card(s, r)); cells.push(joker(jesterHalf(RED, GREEN, 'j1'), jesterHalf(RED, GREEN, 'j1x'), RED, 'j'), joker(krampusHalf('k1'), krampusHalf('k1x'), PINE, 'k'), back());
  return { w: CW * 11, h: CH * 5, svg: defs + cells.map((c, i) => `<svg x="${(i % 11) * CW}" y="${Math.floor(i / 11) * CH}" width="${CW}" height="${CH}" viewBox="0 0 ${CW} ${CH}">${c}</svg>`).join('') };
}
// ------------------------------------------------------------------ дорожка к креслу Санты
function carpet() {
  const u = 1024 / 96, v = u * 0.92, rows = [[2, FLK, WL, 24, 4], [22, 'zig', '#e0b45a', 4, 0], [28, TREE, '#2f8a55', 12, 1], [42, 'zig', '#e0b45a', 4, 0], [50, DEER, WL, 16, 1], [68, 'dot', WL, 2, 0], [72, FLK, WL, 24, 16], [92, 'zig', WL, 4, 0], [99, 'line', GREEN, 1, 0], [101, 'line', GREEN, 1, 0]];
  return { w: 1024, h: 1024, svg: `<rect width="1024" height="1024" fill="#5e0810"/>${knit(1024, 1024 + v, u, rows, ['#a3131e', '#9a0f18', '#a91824', '#a0131d'])}${[0, 962].map((x) => `<rect x="${x}" width="62" height="1024" fill="#f1ece0"/>${[...Array(64)].map((_, i) => `<path d="M${x + 4} ${i * 16 + 3}q14 6 27 0t27 0" stroke="#cfc6b4" stroke-width="4" fill="none"/>`).join('')}`).join('')}` };
}
// ------------------------------------------------------------------ инкрустация стола (белое = золото)
function inlay() {
  const w = '#fff', p = (r, a) => `${(r * Math.sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`; let s = '';
  for (let i = 0; i < 8; i++) s += `<g transform="rotate(${i * 45})">${plain('SHDC'[i % 4], 0, -512, 0.42, w)}<path d="M${p(900, -0.34)}A900 900 0 0 1 ${p(900, 0.34)}L${p(476, 0.31)}A476 476 0 0 0 ${p(476, -0.31)}Z" fill="none" stroke="${w}" stroke-width="4"/><g transform="rotate(22.5)"><path d="M0-405V-930" stroke="${w}" stroke-width="3"/>${[-880, -800, -720, -640, -560].map((y, k) => `<path d="M0 ${y}l-${26 - k * 3}-${30 - k * 3}M0 ${y}l${26 - k * 3}-${30 - k * 3}" stroke="${w}" stroke-width="3.4"/>`).join('')}${star(0, -470, 15, w)}</g>${[-1, 1].map((k) => `<g transform="rotate(${k * 13}) translate(0 -835)">${flake(0, 0, 36, w, 3.4)}</g>`).join('')}</g>`;
  s += `<g fill="none" stroke="${w}"><circle r="400" stroke-width="8"/><circle r="386" stroke-width="2.5"/><circle r="955" stroke-width="4"/><circle r="938" stroke-width="2"/></g>`;
  s += [0, 60, 120, 180, 240, 300].map((a) => `<g transform="rotate(${a})" stroke="${w}" fill="none" stroke-linecap="round"><path d="M0-40V-352" stroke-width="13"/><path d="M0-150L-62-212M0-150L62-212M0-230L-52-282M0-230L52-282M0-300L-26-326M0-300L26-326" stroke-width="10"/><path d="M0-96L-34-130M0-96L34-130" stroke-width="7"/><path d="M0-360l12 16l-12 16l-12-16Z" fill="${w}" stroke="none"/><g transform="rotate(30)">${star(0, -300, 26, w, 4, 0.34)}</g></g>`).join('') + `<circle r="50" fill="none" stroke="${w}" stroke-width="6"/>${star(0, 0, 36, w, 6, 0.5)}`;
  return { w: 2048, h: 2048, svg: `<rect width="2048" height="2048" fill="#000"/><g transform="translate(1024 1024) scale(1.024)">${s}</g>` };
}
// ------------------------------------------------------------------ символы барабана
function reel() {
  const syms = ['S', 'H', 'D', 'C', 'J', 'S', 'H', 'D', 'C', 'J'];
  return { w: 256, h: 2560, svg: `${defs}<rect width="256" height="2560" fill="#f4f1e8"/>${syms.map((k, i) => `<rect x="0" y="${i * 256}" width="256" height="256" fill="none" stroke="${GOLD}" stroke-width="6"/><rect x="14" y="${i * 256 + 14}" width="228" height="228" rx="14" fill="none" stroke="#fff" stroke-width="9"/><rect x="14" y="${i * 256 + 14}" width="228" height="228" rx="14" fill="none" stroke="url(#cane)" stroke-width="9"/>` + (k === 'J' ? `<rect x="22" y="${i * 256 + 22}" width="212" height="212" rx="10" fill="#0f4a33"/>${flake(56, i * 256 + 60, 22, '#7fb79a', 3)}${flake(204, i * 256 + 196, 22, '#7fb79a', 3)}<text x="128" y="${i * 256 + 198}" font-family="Alegreya SC" font-weight="900" font-size="214" text-anchor="middle" fill="#f4c74f" stroke="#062419" stroke-width="5">J</text><path d="M100 ${i * 256 + 60}C112 ${i * 256 + 26} 150 ${i * 256 + 20} 184 ${i * 256 + 44}C170 ${i * 256 + 44} 164 ${i * 256 + 50} 160 ${i * 256 + 60}Z" fill="${RED}" stroke="#062419" stroke-width="4"/><path d="M94 ${i * 256 + 64}H168" stroke="#fff" stroke-width="13" stroke-linecap="round"/><circle cx="186" cy="${i * 256 + 48}" r="10" fill="#fff"/>` : `${flake(128, i * 256 + 128, 96, '#cfe0ea', 5, 0.8)}${suit(k, 128, i * 256 + 128, 1.85)}`)).join('')}` };
}
// ------------------------------------------------------------------ обёрточная бумага 2x2
function wraps() {
  const T = 512, cell = (i, bg, g) => `<svg x="${(i % 2) * T}" y="${Math.floor(i / 2) * T}" width="${T}" height="${T}" viewBox="0 0 512 512"><rect width="512" height="512" fill="${bg}"/>${g}</svg>`, grid = (n, f) => [...Array(n * n)].map((_, i) => f((i % n + 0.5) * 512 / n, (Math.floor(i / n) + 0.5) * 512 / n, i % n + Math.floor(i / n))).join('');
  return { w: 1024, h: 1024, svg: cell(0, '#b0131e', grid(4, (x, y, k) => (k % 2 ? flake(x, y, 46, '#fff', 6) : star(x, y, 18, '#f0c45a')))) + cell(1, '#17603d', [...Array(8)].map((_, i) => `<rect x="${i * 64}" width="22" height="512" fill="#f3ead2"/><rect x="${i * 64 + 30}" width="6" height="512" fill="#c8963a"/>`).join('')) + cell(2, '#f3ecdc', grid(4, (x, y, k) => (k % 2 ? holly(x, y + 10, 0.8, k * 30) : `<circle cx="${x}" cy="${y}" r="10" fill="#b0131e"/>`))) + cell(3, '#1d4468', grid(5, (x, y, k) => (k % 2 ? star(x, y, 26, '#f0c45a') : `<circle cx="${x}" cy="${y}" r="9" fill="#dfeaf2"/>`))) };
}
/** плакат «список хороших детей» и вывеска мастерской */
function list() {
  const W = 640, H = 960, line = (y, w, ok) => `<path d="M150 ${y}h${w}" stroke="#4a3526" stroke-width="7" stroke-linecap="round" stroke-dasharray="${26 + (w % 17)} 12"/><path d="M84 ${y - 6}l14 16l26-34" stroke="${ok ? GREEN : RED}" stroke-width="9" fill="none" stroke-linecap="round" ${ok ? '' : 'transform="translate(0 0)"'}/>`;
  seed = 9; return { w: W, h: H, svg: `<rect width="${W}" height="${H}" fill="#ead9b0"/><rect x="22" y="22" width="${W - 44}" height="${H - 44}" fill="none" stroke="${RED}" stroke-width="12"/><rect x="40" y="40" width="${W - 80}" height="${H - 80}" fill="none" stroke="${GOLD}" stroke-width="5"/>${holly(120, 120, 1.3, 0)}${holly(520, 120, 1.3, 60)}<text x="320" y="190" font-family="Alegreya SC" font-weight="900" font-size="108" text-anchor="middle" fill="${RED}">NICE LIST</text><path d="M90 236H550" stroke="${GOLD}" stroke-width="8"/>${[...Array(12)].map((_, i) => line(300 + i * 48, 200 + rnd() * 190, true)).join('')}<circle cx="500" cy="850" r="50" fill="${RED}" stroke="${DRED}" stroke-width="8"/>${star(500, 850, 30, '#f0c45a')}` };
}
const jobs = { cards: atlas, carpet, inlay, reel, x_wrap: wraps, x_list: list }, only = process.argv[3]?.split(',');
const font = (w) => fs.readFileSync(path.join(here, `../../node_modules/@fontsource/alegreya-sc/files/alegreya-sc-latin-${w}-normal.woff2`)).toString('base64');
const css = [800, 900].map((w) => `@font-face{font-family:"Alegreya SC";font-weight:${w};src:url(data:font/woff2;base64,${font(w)})}`).join('');
const b = await chromium.launch();
await Promise.all(Object.entries(jobs).filter(([k]) => !only || only.includes(k)).map(async ([name, f]) => {
  const j = f(), p = await b.newPage({ viewport: { width: j.w, height: j.h } });
  await p.setContent(`<style>${css}body{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${j.w}" height="${j.h}" viewBox="0 0 ${j.w} ${j.h}">${j.svg}</svg>`); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: path.join(out, name + '.png') }); await p.close();
}));
await b.close();
