// Renders all 2D art (cards atlas, stained glass, tapestries, carpet, table inlay) with Chromium.
// usage: node tools/art/render.mjs <outDir>
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });

const RED = '#a3161f', INK = '#17120f', GOLD = '#c1913a', NAVY = '#2b2a5c', PAPER = '#f3ead6';
export const SUIT = {
  H: 'M0 38C-10 22-42 4-42-18C-42-34-31-43-20-43C-10-43-3-37 0-28C3-37 10-43 20-43C31-43 42-34 42-18C42 4 10 22 0 38Z',
  D: 'M0-46C8-30 20-13 34 0C20 13 8 30 0 46C-8 30-20 13-34 0C-20-13-8-30 0-46Z',
  S: 'M0-46C10-28 42-10 42 13C42 27 31 34 21 34C13 34 7 30 4 24C5 34 9 41 16 46L-16 46C-9 41-5 34-4 24C-7 30-13 34-21 34C-31 34-42 27-42 13C-42-10-10-28 0-46Z',
  C: 'M0-46C13-46 22-37 22-25C22-18 19-13 15-9C19-11 23-12 27-12C38-12 46-3 46 9C46 21 38 30 27 30C17 30 8 24 4 14C5 30 9 40 17 46L-17 46C-9 40-5 30-4 14C-8 24-17 30-27 30C-38 30-46 21-46 9C-46-3-38-12-27-12C-23-12-19-11-15-9C-19-13-22-18-22-25C-22-37-13-46 0-46Z',
};
const CROWN = 'M-50 30L-58-24L-30 2L-18-38L0-4L18-38L30 2L58-24L50 30ZM-50 36H50V46H-50Z';
const crownDots = (f) => `<g fill="${f}"><circle cx="-58" cy="-30" r="6"/><circle cx="-18" cy="-45" r="6"/><circle cx="18" cy="-45" r="6"/><circle cx="58" cy="-30" r="6"/></g>`;
const crown = (x, y, s, f) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="${CROWN}" fill="${f}"/>${crownDots(f)}</g>`;
const suit = (k, x, y, s, f, rot = 0, extra = '') => `<path d="${SUIT[k]}" transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" fill="${f}" ${extra}/>`;

// ------------------------------------------------------------------ cards
const CW = 372, CH = 520;
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const PIPS = {
  2: [[1, 0], [1, 6]], 3: [[1, 0], [1, 3], [1, 6]], 4: [[0, 0], [2, 0], [0, 6], [2, 6]],
  5: [[0, 0], [2, 0], [1, 3], [0, 6], [2, 6]], 6: [[0, 0], [2, 0], [0, 3], [2, 3], [0, 6], [2, 6]],
  7: [[0, 0], [2, 0], [1, 1.5], [0, 3], [2, 3], [0, 6], [2, 6]],
  8: [[0, 0], [2, 0], [1, 1.5], [0, 3], [2, 3], [1, 4.5], [0, 6], [2, 6]],
  9: [[0, 0], [2, 0], [0, 2], [2, 2], [1, 3], [0, 4], [2, 4], [0, 6], [2, 6]],
  10: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2], [0, 4], [2, 4], [1, 5], [0, 6], [2, 6]],
};
const paper = `<rect width="${CW}" height="${CH}" fill="url(#paper)"/><rect x="9" y="9" width="${CW - 18}" height="${CH - 18}" rx="15" fill="none" stroke="#b59a63" stroke-width="1.6" opacity=".75"/>`;
function index(r, s) {
  const c = s === 'H' || s === 'D' ? RED : INK;
  const one = `<text x="${r === '10' ? 39 : 38}" y="66" font-family="Alegreya SC" font-weight="800" font-size="${r === '10' ? 56 : 64}" letter-spacing="${r === '10' ? -5 : 0}" text-anchor="middle" fill="${c}">${r}</text>${suit(s, 38, 97, 0.44, c)}`;
  return one + `<g transform="rotate(180 ${CW / 2} ${CH / 2})">${one}</g>`;
}
function card(s, r) {
  const c = s === 'H' || s === 'D' ? RED : INK;
  let b = paper;
  if (PIPS[r]) {
    for (const [x, y] of PIPS[r]) b += suit(s, 112 + x * 74, 92 + y * 56, 0.68, c, y > 3 ? 180 : 0);
  } else if (r === 'A') {
    b += `<g transform="translate(${CW / 2} ${CH / 2})">
      <circle r="112" fill="none" stroke="${GOLD}" stroke-width="2.5"/><circle r="104" fill="none" stroke="${GOLD}" stroke-width="1"/>
      ${[...Array(24)].map((_, i) => `<path d="M0-112L5-126L0-138L-5-126Z" fill="${GOLD}" transform="rotate(${i * 15})"/>`).join('')}
      </g>${suit(s, CW / 2, CH / 2 + 6, 1.75, c, 0, `stroke="${GOLD}" stroke-width="2"`)}${crown(CW / 2, CH / 2 + (s === 'H' ? 0 : 12), 0.36, GOLD)}`;
  } else {
    let svg = fs.readFileSync(path.join(here, 'court', s + r.toLowerCase() + '.svg'), 'utf8');
    svg = svg.replace(/#44F/gi, NAVY).replace(/#FC4/gi, GOLD).replace(/"red"/g, `"${RED}"`).replace(/#fff/gi, '#f7efdc').replace(/"#000"/g, `"${INK}"`);
    svg = svg.replace(/viewBox="-120 -168 240 336"/, 'viewBox="-82.4 -130.4 164.8 260.8"').replace(/height="336"/, 'height="410"').replace(/width="240"/, 'width="236"').replace('<svg ', '<svg x="68" y="55" ');
    b += svg + `<rect x="68" y="55" width="236" height="410" fill="none" stroke="${GOLD}" stroke-width="3"/><rect x="63.5" y="50.5" width="245" height="419" fill="none" stroke="${NAVY}" stroke-width="1.2"/>`;
  }
  return b + index(r, s);
}
// original double-ended joker
function jokerHalf(a, b2, id) {
  return `<g id="${id}">
  <path d="M186 262L60 262L92 214L70 196L118 188L112 150L160 176L186 140L212 176L260 150L254 188L302 196L280 214L312 262Z" fill="${GOLD}" stroke="${INK}" stroke-width="2.5"/>
  <path d="M186 262L104 262L128 206L160 196L186 160L212 196L244 206L268 262Z" fill="${a}" stroke="${INK}" stroke-width="2.5"/>
  <path d="M186 160L186 262L104 262L128 206L160 196Z" fill="${b2}"/>
  <path d="M186 84C150 34 96 32 66 66C54 80 48 98 50 118C66 96 88 92 104 104C122 118 130 132 134 154L186 120Z" fill="${b2}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M186 84C222 34 276 32 306 66C318 80 324 98 322 118C306 96 284 92 268 104C250 118 242 132 238 154L186 120Z" fill="${a}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
  <g stroke="${GOLD}" stroke-width="5" fill="none" stroke-linecap="round"><path d="M118 47C112 62 112 80 122 98"/><path d="M88 54C80 68 80 82 86 96"/><path d="M254 47C260 62 260 80 250 98"/><path d="M284 54C292 68 292 82 286 96"/></g>
  <circle cx="49" cy="127" r="11" fill="${GOLD}" stroke="${INK}" stroke-width="2.5"/><circle cx="323" cy="127" r="11" fill="${GOLD}" stroke="${INK}" stroke-width="2.5"/>
  <path d="M138 112C138 92 160 84 186 84C212 84 234 92 234 112C236 150 214 196 186 206C158 196 136 150 138 112Z" fill="#f8f3e6" stroke="${INK}" stroke-width="3"/>
  <path d="M138 114C150 98 170 96 186 106C202 96 222 98 234 114L234 104C228 88 206 82 186 82C166 82 144 88 138 104Z" fill="${INK}"/>
  <path d="M148 132C156 120 170 122 176 134C168 142 154 142 148 132Z" fill="${INK}"/><path d="M224 132C216 120 202 122 196 134C204 142 218 142 224 132Z" fill="${INK}"/>
  <path d="M146 120C156 108 168 110 178 120" stroke="${INK}" stroke-width="3" fill="none"/><path d="M226 120C216 108 204 110 194 120" stroke="${INK}" stroke-width="3" fill="none"/>
  <path d="M162 142L158 162L154 142Z" fill="${RED}"/><path d="M210 142L214 162L218 142Z" fill="${RED}"/>
  <path d="M186 130C183 146 178 154 180 158C184 162 188 162 192 158C194 154 189 146 186 130Z" fill="none" stroke="${INK}" stroke-width="2"/>
  <path d="M152 160C164 176 176 172 186 170C196 172 208 176 220 160C214 186 200 194 186 194C172 194 158 186 152 160Z" fill="${RED}" stroke="${INK}" stroke-width="2"/>
  <path d="M160 170C174 180 198 180 212 170C202 184 170 184 160 170Z" fill="#fff"/>
  <circle cx="153" cy="152" r="5" fill="${RED}"/><circle cx="219" cy="152" r="5" fill="${RED}"/></g>`;
}
function joker(a, b2, col, id) {
  const word = [...'JOKER'].map((ch, i) => `<text x="36" y="${54 + i * 34}" font-family="Alegreya SC" font-weight="800" font-size="37" text-anchor="middle" fill="${col}">${ch}</text>`).join('');
  return paper + `<clipPath id="c${id}"><rect x="44" y="26" width="284" height="234"/></clipPath>
   <g>${jokerHalf(a, b2, id)}</g><g transform="rotate(180 186 260)">${jokerHalf(a, b2, id + 'x')}</g>
   <path d="M56 260H316" stroke="${GOLD}" stroke-width="4"/>${word}<g transform="rotate(180 186 260)">${word}</g>`;
}
function back() {
  let d = '';
  for (let y = 0; y < 21; y++) for (let x = 0; x < 15; x++) {
    const cx = 18 + x * 24, cy = 20 + y * 24;
    d += `<path d="M${cx} ${cy - 12}L${cx + 12} ${cy}L${cx} ${cy + 12}L${cx - 12} ${cy}Z" fill="${(x + y) % 2 ? '#5b0d18' : '#2a0b14'}"/><circle cx="${cx}" cy="${cy}" r="1.7" fill="${GOLD}"/>`;
  }
  const half = `${crown(186, 178, 0.95, GOLD)}<path d="M186 214C166 232 150 236 130 232M186 214C206 232 222 236 242 232" stroke="${GOLD}" stroke-width="4" fill="none"/>`;
  return `<rect width="${CW}" height="${CH}" fill="${PAPER}"/><clipPath id="bk"><rect x="18" y="18" width="336" height="484" rx="10"/></clipPath>
  <rect x="18" y="18" width="336" height="484" rx="10" fill="#1d070e"/><g clip-path="url(#bk)">${d}</g>
  <rect x="24" y="24" width="324" height="472" rx="7" fill="none" stroke="${GOLD}" stroke-width="3.5"/><rect x="33" y="33" width="306" height="454" rx="5" fill="none" stroke="${GOLD}" stroke-width="1.2"/>
  <ellipse cx="186" cy="260" rx="112" ry="150" fill="#1d070e" stroke="${GOLD}" stroke-width="4"/><ellipse cx="186" cy="260" rx="103" ry="141" fill="none" stroke="${GOLD}" stroke-width="1.2"/>
  ${half}<g transform="rotate(180 186 260)">${half}</g>
  <path d="M204 222L166 268H186L170 300L210 252H189Z" fill="${GOLD}"/>
  ${suit('S', 104, 260, 0.3, GOLD)}${suit('C', 268, 260, 0.3, GOLD)}`;
}
function atlas() {
  const cells = [];
  for (const s of ['S', 'H', 'D', 'C']) for (const r of RANKS) cells.push(card(s, r));
  cells.push(joker('#8d1420', '#3a1a5e', RED, 'j1'), joker('#2d2d33', '#7a1420', INK, 'j2'), back());
  const defs = `<defs><radialGradient id="paper" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="#f7f0df"/><stop offset=".75" stop-color="${PAPER}"/><stop offset="1" stop-color="#e2d3b2"/></radialGradient></defs>`;
  return { w: CW * 11, h: CH * 5, svg: defs + cells.map((c, i) => `<svg x="${(i % 11) * CW}" y="${Math.floor(i / 11) * CH}" width="${CW}" height="${CH}" viewBox="0 0 ${CW} ${CH}">${c}</svg>`).join('') };
}

// ------------------------------------------------------------------ stained glass (lancet 512x1536)
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function glass(k, pal, main) {
  seed = k.charCodeAt(0) * 97; const W = 512, H = 1536; let g = '';
  for (let y = -1; y < 26; y++) for (let x = -1; x < 9; x++) {
    const cx = x * 64 + (y % 2 ? 32 : 0), cy = y * 62 + 20, c = pal[Math.floor(rnd() * pal.length)];
    g += `<path d="M${cx} ${cy - 62}L${cx + 32} ${cy}L${cx} ${cy + 62}L${cx - 32} ${cy}Z" fill="${c}" fill-opacity="${(0.72 + rnd() * 0.28).toFixed(2)}" stroke="#050403" stroke-width="5"/>`;
  }
  let b = '';
  for (let i = 0; i < 24; i++) for (const x of [0, 462]) b += `<rect x="${x}" y="${i * 64}" width="50" height="64" fill="${i % 2 ? main : '#d9a441'}" fill-opacity="${(0.75 + rnd() * 0.25).toFixed(2)}" stroke="#050403" stroke-width="6"/>`;
  const med = (cy, r, inner) => `<circle cx="256" cy="${cy}" r="${r + 26}" fill="#d9a441" stroke="#050403" stroke-width="9"/>${[...Array(12)].map((_, i) => `<path d="M256 ${cy - r}V${cy - r - 26}" stroke="#050403" stroke-width="6" transform="rotate(${i * 30} 256 ${cy})"/>`).join('')}<circle cx="256" cy="${cy}" r="${r}" fill="${main}" stroke="#050403" stroke-width="9"/>${[...Array(8)].map((_, i) => `<path d="M256 ${cy}V${cy - r}" stroke="#050403" stroke-width="5" transform="rotate(${i * 45 + 22} 256 ${cy})"/>`).join('')}${inner}`;
  const st = 'stroke="#050403" stroke-width="4"';
  return { w: W, h: H, svg: `<rect width="${W}" height="${H}" fill="#050403"/>${g}${b}
   ${med(470, 130, suit(k, 256, 470, 2.0, '#f6e6b8', 0, st))}${med(850, 118, `<g>${crown(256, 850, 1.35, '#ffcf5e')}</g>`)}${med(1230, 130, suit(k, 256, 1230, 2.0, '#f6e6b8', 0, st))}` };
}

function rose() {
  const st = 'stroke="#050403" stroke-width="8"', P = ['#7a1520', '#27569c', '#a8742a', '#1e5a44', '#5a2a70', '#9c2430', '#c99843', '#17356b']; let g = '<rect width="1024" height="1024" fill="#050403"/>';
  const ring = (r0, r1, n, off, f) => { for (let i = 0; i < n; i++) { const a = (i + off) / n * 6.28319, b = a + 6.28319 / n, q = (r, t) => `${(512 + r * Math.sin(t)).toFixed(1)} ${(512 - r * Math.cos(t)).toFixed(1)}`; g += `<path d="M${q(r0, a)}L${q(r1, a)}A${r1} ${r1} 0 0 1 ${q(r1, b)}L${q(r0, b)}A${r0} ${r0} 0 0 0 ${q(r0, a)}Z" fill="${f(i)}" ${st}/>`; } };
  ring(440, 508, 32, 0, (i) => (i % 2 ? '#d9a441' : '#17356b')); ring(300, 440, 16, 0.5, (i) => P[i % 8]); ring(150, 300, 8, 0.5, (i) => P[(i * 3) % 8]);
  for (let i = 0; i < 16; i++) g += `<circle cx="512" cy="142" r="48" fill="${P[(i * 3 + 2) % 8]}" ${st} transform="rotate(${i * 22.5} 512 512)"/>`;
  for (let i = 0; i < 8; i++) g += `<g transform="rotate(${i * 45} 512 512)"><circle cx="512" cy="286" r="56" fill="#e3c27c" ${st}/>${suit('SHDC'[i % 4], 512, 286, 0.75, i % 4 === 1 || i % 4 === 2 ? '#8a1620' : '#1b2450')}</g>`;
  return { w: 1024, h: 1024, svg: g + `<circle cx="512" cy="512" r="152" fill="#8a1620" ${st}/>${crown(512, 512, 1.8, '#ffd071')}` };
}
// ------------------------------------------------------------------ tapestries 640x1280
function tapestry(i) {
  const W = 640, H = 1280, bg = ['#4a0c14', '#1d1730', '#401018', '#14202a'][i], g = '#b48a3c', d = ['#2b060b', '#0f0b1d', '#22060c', '#0a1218'][i];
  let pat = '';
  for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) pat += (x + y) % 2 ? suit('SHDC'[(x + i) % 4], 40 + x * 80, 40 + y * 80, 0.24, g, 0, 'opacity=".22"') : `<path d="M${40 + x * 80} ${8 + y * 80}l32 32l-32 32l-32-32Z" fill="${d}" opacity=".55"/>`;
  const shield = `<path d="M320 380H500V600C500 740 400 800 320 850C240 800 140 740 140 600V380Z" fill="${d}" stroke="${g}" stroke-width="12"/>`;
  const crest = [
    `${shield}<path d="M320 386V840M146 590H494" stroke="${g}" stroke-width="8"/>${suit('S', 230, 490, 1.3, g)}${suit('H', 410, 490, 1.3, '#a3202a')}${suit('D', 236, 676, 1.1, '#a3202a')}${suit('C', 402, 676, 1.1, g)}${crown(320, 290, 1.9, g)}`,
    `<g stroke="${g}" stroke-width="14" stroke-linecap="round"><path d="M150 850L490 390M490 850L150 390"/><path d="M205 735L255 800M435 735L385 800" stroke-width="18"/></g>${suit('S', 320, 640, 2.2, d, 0, `stroke="${g}" stroke-width="5"`)}${crown(320, 300, 1.9, g)}`,
    `<g transform="translate(320 640) scale(1.35) translate(-186 -140)">${jokerHalf('#7d1822', '#2a1540', 'tj')}</g>${crown(320, 330, 1.5, g)}`,
    `<circle cx="320" cy="620" r="190" fill="${d}" stroke="${g}" stroke-width="12"/>${[...Array(16)].map((_, j) => `<path d="M320 430L336 390L320 340L304 390Z" fill="${g}" transform="rotate(${j * 22.5} 320 620)"/>`).join('')}${crown(320, 620, 2.2, g)}`,
  ][i];
  return { w: W, h: H, svg: `<rect width="${W}" height="${H}" fill="${bg}"/>${pat}<rect x="22" y="22" width="596" height="1236" fill="none" stroke="${g}" stroke-width="16"/><rect x="50" y="50" width="540" height="1180" fill="none" stroke="${g}" stroke-width="4"/>${crest}
   <path d="M120 980H520M160 1010H480" stroke="${g}" stroke-width="8"/>${['S', 'H', 'D', 'C'].map((k, j) => suit(k, 170 + j * 100, 1100, 0.75, g)).join('')}` };
}
// ------------------------------------------------------------------ carpet runner tile 1024x1024 (v tiles)
function carpet() {
  const g = '#a67d36'; let p = '';
  for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) { const cx = 212 + x * 300, cy = 128 + y * 256; p += `<path d="M${cx} ${cy - 118}L${cx + 140} ${cy}L${cx} ${cy + 118}L${cx - 140} ${cy}Z" fill="#35070d" stroke="${g}" stroke-width="5"/>${(x + y) % 2 ? crown(cx, cy, 0.85, g) : suit('SHDC'[(x + y * 2) % 4], cx, cy, 1.05, g)}`; }
  return { w: 1024, h: 1024, svg: `<rect width="1024" height="1024" fill="#560d16"/>${p}<rect x="0" width="62" height="1024" fill="#1d0508"/><rect x="962" width="62" height="1024" fill="#1d0508"/><path d="M66 0V1024M82 0V1024M958 0V1024M942 0V1024" stroke="${g}" stroke-width="6"/>${[...Array(16)].map((_, i) => `<path d="M31 ${i * 64 + 6}l22 26l-22 26l-22-26Z M993 ${i * 64 + 6}l22 26l-22 26l-22-26Z" fill="${g}"/>`).join('')}` };
}
// ------------------------------------------------------------------ table inlay (white = gold) 4096, unit = 1/1000 of radius
function inlay() {
  const w = '#fff'; let s = '';
  const arc = (r, a0, a1) => { const p = (a) => `${(r * Math.sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`; return `M${p(a0)}A${r} ${r} 0 0 1 ${p(a1)}`; };
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 - 0.05, a2 = Math.PI / 8 - 0.085;
    const q = (r, t) => `${(r * Math.sin(t)).toFixed(1)} ${(-r * Math.cos(t)).toFixed(1)}`;
    s += `<g transform="rotate(${i * 45})" fill="none" stroke="${w}" stroke-width="5">
      <path d="${arc(905, -a, a)}L${q(470, a2)}A470 470 0 0 0 ${q(470, -a2)}Z"/>
      <path d="${arc(888, -a + 0.012, a - 0.012)}L${q(484, a2 - 0.02)}A484 484 0 0 0 ${q(484, -a2 + 0.02)}Z" stroke-width="1.8"/>
      ${suit('SHDC'[i % 4], 0, -512, 0.42, w, 0, 'stroke="none"')}
      <g transform="rotate(22.5)"><path d="M0-400V-925" stroke-width="3"/><path d="M0-925l14 26l-14 26l-14-26Z" fill="${w}" stroke="none"/></g></g>`;
  }
  s += `<g fill="none" stroke="${w}"><circle r="400" stroke-width="9"/><circle r="384" stroke-width="2.5"/><circle r="250" stroke-width="5"/><circle r="955" stroke-width="4"/></g>`;
  for (let i = 0; i < 16; i++) s += `<path d="M0-250L20-300L0-376L-20-300Z" fill="${i % 2 ? 'none' : w}" stroke="${w}" stroke-width="2.5" transform="rotate(${i * 22.5})"/>`;
  for (let i = 0; i < 4; i++) s += `<g transform="rotate(${i * 90 + 45})">${suit('SHDC'[i], 0, -190, 0.62, w)}</g>`;
  s += `<circle r="128" fill="none" stroke="${w}" stroke-width="4"/><g>${crown(0, 6, 1.55, w)}</g>`;
  return { w: 4096, h: 4096, svg: `<rect width="4096" height="4096" fill="#000"/><g transform="translate(2048 2048) scale(2.048)">${s}</g>` };
}
// ------------------------------------------------------------------ slot reel strip: symbols
function reel() {
  const syms = ['S', 'H', 'D', 'C', 'J', 'S', 'H', 'D', 'C', 'J']; const c = { S: INK, H: RED, D: RED, C: INK };
  const W = 256, H = 256 * syms.length;
  return { w: W, h: H, svg: `<rect width="${W}" height="${H}" fill="#eadfc4"/>${syms.map((k, i) => `<rect x="0" y="${i * 256}" width="256" height="256" fill="none" stroke="${GOLD}" stroke-width="6"/><rect x="14" y="${i * 256 + 14}" width="228" height="228" rx="14" fill="none" stroke="#b89a5c" stroke-width="2"/>` + (k === 'J' ? `<rect x="20" y="${i * 256 + 20}" width="216" height="216" rx="12" fill="#3d1660"/><text x="128" y="${i * 256 + 200}" font-family="Alegreya SC" font-weight="900" font-size="220" text-anchor="middle" fill="#f0c04c" stroke="#1a0828" stroke-width="5">J</text>` : suit(k, 128, i * 256 + 128, 1.95, c[k]))).join('')}` };
}

const jobs = { cards: atlas(), glass_s: glass('S', ['#1d3f7a', '#27569c', '#14305e', '#5a7fb0', '#9fb6cc'], '#17356b'), glass_h: glass('H', ['#7a1520', '#9c2430', '#5b0f18', '#c06a3a', '#d9b070'], '#7a121c'), glass_d: glass('D', ['#a8742a', '#c99843', '#7d3d1c', '#d9c08a', '#5e1f1a'], '#8a2418'), glass_c: glass('C', ['#1e5a44', '#2f7a5c', '#123f30', '#8aa870', '#c9b878'], '#174c39'),
  glass_r: rose(), tap0: tapestry(0), tap1: tapestry(1), tap2: tapestry(2), tap3: tapestry(3), carpet: carpet(), inlay: inlay(), reel: reel() };
const only = process.argv[3]?.split(',');
const font = (w) => fs.readFileSync(path.join(here, `../../node_modules/@fontsource/alegreya-sc/files/alegreya-sc-latin-${w}-normal.woff2`)).toString('base64');
const css = [800, 900].map((w) => `@font-face{font-family:"Alegreya SC";font-weight:${w};src:url(data:font/woff2;base64,${font(w)})}`).join('');
const b = await chromium.launch();
await Promise.all(Object.entries(jobs).filter(([k]) => !only || only.includes(k)).map(async ([name, j]) => {
  const p = await b.newPage({ viewport: { width: j.w, height: j.h } });
  await p.setContent(`<style>${css}body{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${j.w}" height="${j.h}" viewBox="0 0 ${j.w} ${j.h}">${j.svg}</svg>`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(out, name + '.png') });
  await p.close();
}));
await b.close();
