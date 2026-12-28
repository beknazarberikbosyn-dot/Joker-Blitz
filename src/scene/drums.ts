import * as THREE from 'three';
import type { Sym } from '../engine/types';
import { ease, tw } from '../util';
import { texCopy } from './materials';
import type { Stage } from './stage';
import type { Sound } from '../audio/audio';

const ORDER: Sym[] = ['S', 'H', 'D', 'C', 'J'];
const reelMat = (map: THREE.Texture) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.42, clearcoat: 0.3, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.10 });

/** JOKER SLOT: четыре барабана на цепях, опускается с потолка. */
export class JokerSlot {
  root: THREE.Group; private reels: { t: THREE.Texture; pos: number }[] = []; private lamp: THREE.SpotLight; private low = 2.30; private high = 8.2;
  constructor(stage: Stage, private snd: Sound) {
    this.root = stage.prop('joker_slot'); this.root.position.set(0, this.high, -0.75); this.root.scale.setScalar(1.08); this.root.rotation.x = 0.13; this.root.visible = false; stage.scene.add(this.root);
    for (let i = 0; i < 4; i++) { const t = texCopy('reel', true); t.repeat.set(1, 0.1); const m = reelMat(t); this.root.getObjectByName(`jslot_reel${i}`)!.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = m; }); this.reels.push({ t, pos: i }); this.set(i, i); }
    this.lamp = new THREE.SpotLight('#ffd9a0', 0, 6, 0.55, 0.7, 2); this.lamp.position.set(0, 2.2, 1.6); this.lamp.target = this.root; stage.scene.add(this.lamp);
  }
  private set(i: number, p: number) { const r = this.reels[i]!; r.pos = p; r.t.offset.y = (((p % 10) + 10) % 10) / 10; }
  async lower() { this.root.visible = true; this.snd.chains(1.9); await tw.run(1.9, (k) => { this.root.position.y = this.high + (this.low - this.high) * k; this.root.rotation.z = Math.sin(k * 14) * 0.012 * (1 - k); this.lamp.intensity = 16 * k; }, (t) => (t < 0.86 ? 1.04 * ease.sine(t / 0.86) : 1.04 - 0.04 * ease.sine((t - 0.86) / 0.14)), 0, 'slot'); this.snd.thud(0.9); void tw.run(0.5, (k) => { this.root.position.y = this.low + Math.sin(k * 18) * 0.012 * (1 - k); }, ease.lin); }
  /** остановка с промежутками: 1-й барабан раньше всех, 4-й позже */
  async spin(res: Sym[]) {
    this.snd.spinStart(4.6); await Promise.all(res.map((s, i) => { const from = this.reels[i]!.pos, idx = ORDER.indexOf(s) + (Math.random() < 0.5 ? 0 : 5), d = 2.3 + i * 0.75 + (i === 3 ? 0.35 : 0), turns = 6 + i * 3; const cur = ((from % 10) + 10) % 10, to = from - (turns * 10 + ((cur - idx + 10) % 10)); let last = Math.floor(from);
      return tw.run(d, (k) => { const p = from + (to - from) * k; this.set(i, p); if (Math.floor(p) !== last) { last = Math.floor(p); if (i === 3 || k > 0.8) this.snd.tick(0.25 + 0.4 * k); } }, (t) => { const a = 0.12; if (t < a) return (t * t) / a / (2 - a) / 1; const u = (t - a) / (1 - a), base = a / (2 - a); const q = 1 - (1 - u) ** 2.2; return base + (1 - base) * q * (1 + 0.012 * Math.sin(Math.PI * Math.min(1, u * 1.0)) * u); }).then(() => { this.set(i, idx); this.snd.reelStop(i); this.shake(0.006); }); }));
  }
  private shake(a: number) { const y = this.low; void tw.run(0.3, (k) => { this.root.position.y = y + Math.sin(k * 25) * a * (1 - k); }, ease.lin, 0, 'slot'); }
  reset() { this.root.visible = false; this.root.position.y = this.high; this.lamp.intensity = 0; }
  async raise() { this.snd.chains(1.7); await tw.run(1.7, (k) => { this.root.position.y = this.low + (this.high - this.low) * k; this.lamp.intensity = 16 * (1 - k); }, ease.in, 0, 'slot'); this.root.visible = false; }
}

/** ROYAL DRUM: 8 буквенных ячеек, в финальном режиме шторки оставляют 4. */
export class RoyalDrum {
  root: THREE.Group; private cells: { c: HTMLCanvasElement; t: THREE.CanvasTexture; pos: number }[] = []; private shutters: THREE.Object3D[] = []; private rows = 1; private S = 1.18; private up = 2.50; private down = -0.95; private lamp: THREE.SpotLight; private pit: THREE.Group; private cyc = 0; private cycleT = 0; private cycling = false;
  constructor(stage: Stage, private snd: Sound) {
    this.root = stage.prop('royal_drum'); this.root.scale.setScalar(this.S); this.root.position.set(0, this.down - 1.8, -5.6); this.root.visible = false; stage.scene.add(this.root);
    for (let i = 0; i < 8; i++) { const c = document.createElement('canvas'); c.width = 160; c.height = 240; const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; const m = reelMat(t); m.emissiveIntensity = 0.22; this.root.getObjectByName(`rdrum_reel${i}`)!.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = m; }); this.cells.push({ c, t, pos: 0 }); this.shutters.push(this.root.getObjectByName(`rdrum_shutter${i}`)!); }
    this.shutters.forEach((s) => this.shut(s, 0)); this.strips(['']);
    this.lamp = new THREE.SpotLight('#ffcf90', 0, 12, 0.5, 0.8, 2); this.lamp.position.set(0, 4.2, -1.8); this.lamp.target.position.set(0, this.up, -5.6); stage.scene.add(this.lamp, this.lamp.target);
    this.pit = new THREE.Group(); const hole = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 0.95), new THREE.MeshBasicMaterial({ color: '#020101' })); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.02; this.pit.add(hole); const bar = (w: number, d: number, x: number, z: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), new THREE.MeshStandardMaterial({ color: '#b07f36', metalness: 0.95, roughness: 0.35 })); b.position.set(x, 0.025, z); this.pit.add(b); }; bar(4.4, 0.07, 0, 0.5); bar(4.4, 0.07, 0, -0.5); bar(0.07, 1.05, 2.18, 0); bar(0.07, 1.05, -2.18, 0); this.pit.position.set(0, 0, -5.6); this.pit.scale.set(1, 1, 0.001); this.pit.visible = false; stage.scene.add(this.pit);
  }
  private shut(s: THREE.Object3D, k: number) { s.visible = k > 0.01; s.scale.y = Math.max(0.01, k); s.position.y = 0.25 * (1 - k); }
  /** рисует на ленте каждой ячейки буквы всех строк */
  private strips(rows: string[], four = false) {
    this.rows = rows.length; const pal = [['#efe4c8', '#1a1210'], ['#6e1420', '#f3d07a']] as const;
    this.cells.forEach((cell, i) => { const { c, t } = cell, W = 160, H = 240; c.width = W; c.height = H * rows.length; const g = c.getContext('2d')!; rows.forEach((r, k) => { const [bg, fg] = pal[k % 2]!, y = k * H; const gr = g.createLinearGradient(0, y, 0, y + H); gr.addColorStop(0, '#00000088'); gr.addColorStop(0.22, '#00000000'); gr.addColorStop(0.78, '#00000000'); gr.addColorStop(1, '#00000088'); g.fillStyle = bg; g.fillRect(0, y, W, H); g.strokeStyle = '#b58a3a'; g.lineWidth = 5; g.strokeRect(9, y + 9, W - 18, H - 18); const ch = [...r], off = four ? 2 : Math.floor((8 - ch.length) / 2); const l = ch[i - off]; if (l) { g.fillStyle = fg; g.font = '800 158px "Alegreya SC", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(l.toUpperCase(), W / 2, y + H / 2 + 8); } else { g.fillStyle = '#b58a3a55'; g.beginPath(); g.arc(W / 2, y + H / 2, 8, 0, 7); g.fill(); } g.fillStyle = gr; g.fillRect(0, y, W, H); });
      t.dispose(); t.repeat.set(1, 1 / rows.length); t.needsUpdate = true; this.set(i, 0); });
  }
  private set(i: number, p: number) { const c = this.cells[i]!; c.pos = p; const n = this.rows; c.t.offset.y = (((p % n) + n) % n) / n; }
  private async move(y: number, d: number, e = ease.io) { const a = this.root.position.y; this.root.visible = true; this.snd.chains(d); await tw.run(d, (k) => { this.root.position.y = a + (y - a) * k; this.root.position.x = Math.sin(k * 90) * 0.004 * Math.sin(Math.PI * k); }, e, 0, 'rdrum'); this.snd.thud(1); }
  /** начало партии: барабан внизу, 8 пустых слотов */
  async intro() { this.strips(['']); this.shutters.forEach((s) => this.shut(s, 0)); this.pit.visible = true; await tw.run(0.5, (k) => { this.pit.scale.z = k; }); void tw.run(2, (k) => { this.lamp.intensity = 60 * k; }); await this.move(this.up, 2.0); }
  async sink() { void tw.run(1.5, (k) => { this.lamp.intensity = 60 * (1 - k); }); await this.move(this.down - 1.8, 1.9); this.root.visible = false; await tw.run(0.5, (k) => { this.pit.scale.z = 1 - k * 0.999; }); this.pit.visible = false; }
  private gen = 0; // финал отменяет незаконченный подъём
  async rise(names: string[]) { const g = ++this.gen; this.strips(names.length ? names : ['']); this.shutters.forEach((s) => this.shut(s, 0)); this.pit.visible = true; await tw.run(0.5, (k) => { this.pit.scale.z = k; }); void tw.run(2, (k) => { this.lamp.intensity = 80 * k; }); await this.move(this.up, 2.8); if (g !== this.gen) return; this.cycling = names.length > 1; this.cyc = 0; }
  update(dt: number) { if (!this.cycling) return; this.cycleT += dt; if (this.cycleT > 2.4) { this.cycleT = 0; const from = this.cyc++; this.cells.forEach((_, i) => { void tw.run(0.7, (k) => this.set(i, from + k), ease.io, i * 0.05); }); this.snd.tick(0.25); } }
  /** финал: 8 ячеек -> вверх -> 4 ячейки -> победитель. ~14.5 c */
  async final(entries: { name: string; short: string }[], win: number) {
    this.gen++; this.cycling = false; await tw.wait(0.75); const n = entries.length; this.snd.spinStart(2.4); await Promise.all(this.cells.map((c, i) => { const f = Math.round(c.pos); return tw.run(2.4, (k) => this.set(i, f - k * n * 9), ease.io, i * 0.03); }));
    await this.move(7.6, 1.3, ease.in); this.strips(entries.map((e) => e.short), true); [0, 1, 6, 7].forEach((i) => this.shut(this.shutters[i]!, 1)); await tw.wait(0.35); await this.move(this.up, 1.5, ease.out); await tw.wait(0.25);
    this.snd.drumroll(6.2); await Promise.all([2, 3, 4, 5].map((i, j) => { const d = 3.0 + j * 1.05, to = -(n * (10 + j * 4)) + win; let last = 0; return tw.run(d, (k) => { const p = to * k; this.set(i, p); if (Math.floor(p) !== last) { last = Math.floor(p); this.snd.tick(0.3 + 0.5 * k); } }, (t) => 1 - (1 - t) ** 3).then(() => { this.set(i, win); this.snd.reelStop(j); }); }));
  }
  reset() { this.gen++; this.cycling = false; this.root.visible = false; this.pit.visible = false; this.root.position.y = this.down - 1.8; this.lamp.intensity = 0; }
}
