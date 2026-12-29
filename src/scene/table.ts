import * as THREE from 'three';
import type { Card } from '../engine/types';
import { ease, tw } from '../util';
import { CARD_H, CARD_W, CardMesh, flatQ } from './cards';
import { TABLE_Y, type Stage } from './stage';
import type { Sound } from '../audio/audio';

/** место за столом: 'me' у камеры, 'foe' напротив, остальные появляются в игре с друзьями */
export type Side = string;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const DECK = v3(0.46, TABLE_Y, 0.10), PILE = v3(0, TABLE_Y, 0.14);
const BTN: Record<Side, THREE.Vector3> = { me: v3(0.60, TABLE_Y, 0.42), foe: v3(-0.30, TABLE_Y, -1.05) }, COINS: Record<Side, THREE.Vector3> = { me: v3(-0.56, TABLE_Y, 0.40), foe: v3(0.28, TABLE_Y, -1.02) };

/** Предметы на столе: колода, сброс, кнопки реакции, монеты, тележка BLITZ CART, корона. */
export class TableTop {
  root = new THREE.Group(); cart: THREE.Group; crown: THREE.Group; buttons = {} as Record<Side, { g: THREE.Group; cap: THREE.Object3D; mat: THREE.MeshStandardMaterial; light: THREE.PointLight; hot: boolean }>;
  private sides: Side[] = ['me', 'foe'];
  private stack: THREE.Mesh; private top: CardMesh; private pile: CardMesh[] = []; private pileBox: THREE.Mesh; private coins = {} as Record<Side, THREE.InstancedMesh>; private mk!: () => THREE.InstancedMesh; private coinGeo: THREE.BufferGeometry; private coinMat: THREE.Material; private n: Record<Side, number> = {}; private t = 0; crownHolder: (() => THREE.Vector3) | null = null; private menu: CardMesh[] = [];
  constructor(private stage: Stage, private snd: Sound) {
    stage.scene.add(this.root); const lines = document.createElement('canvas'); lines.width = 4; lines.height = 128; const g = lines.getContext('2d')!; for (let y = 0; y < 128; y++) { g.fillStyle = y % 3 === 0 ? '#8d7f62' : y % 3 === 1 ? '#e6dabd' : '#cfc09c'; g.fillRect(0, y, 4, 1); } const lt = new THREE.CanvasTexture(lines); lt.colorSpace = THREE.SRGBColorSpace;
    const edge = new THREE.MeshStandardMaterial({ map: lt, roughness: 0.9 }); const bx = (): THREE.Mesh => { const b = new THREE.Mesh(new THREE.BoxGeometry(CARD_W * 0.985, 1, CARD_H * 0.985), edge); b.geometry.translate(0, 0.5, 0); b.castShadow = b.receiveShadow = true; return b; };
    this.stack = bx(); this.stack.position.copy(DECK); this.stack.rotation.y = -0.12; this.top = new CardMesh(null); this.top.quaternion.copy(flatQ(false, -0.12)); this.root.add(this.stack, this.top); this.pileBox = bx(); this.pileBox.position.copy(PILE); this.pileBox.visible = false; this.root.add(this.pileBox); this.deckSize(56);
    for (const s of this.sides) this.button(s);
    let cg!: THREE.BufferGeometry, cm!: THREE.Material; stage.prop('coin').traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { o.updateWorldMatrix(true, false); cg = m.geometry.clone().applyMatrix4(m.matrixWorld); cm = m.material as THREE.Material; } }); this.coinGeo = cg; this.coinMat = cm; const mk = () => { const i = new THREE.InstancedMesh(cg, cm, 90); i.castShadow = i.receiveShadow = true; i.count = 0; i.frustumCulled = false; this.root.add(i); return i; }; this.mk = mk; for (const s of this.sides) this.coins[s] = mk();
    this.cart = stage.prop('cart'); this.cart.position.set(-0.94, TABLE_Y, 0.02); this.cart.rotation.y = 0.55; this.cart.scale.setScalar(1.12); this.root.add(this.cart);
    this.crown = stage.prop('crown'); this.crown.scale.setScalar(1.35); this.crown.visible = false; stage.scene.add(this.crown); this.match(false);
  }
  private button(s: Side) {
      const b = this.stage.prop('button'); b.position.copy(BTN[s]!); b.scale.setScalar(s === 'me' ? 1.15 : 1.25); const cap = b.getObjectByName('button_cap')!; const wrap = new THREE.Group(); cap.parent!.add(wrap); wrap.add(cap); const mat = new THREE.MeshPhysicalMaterial({ color: '#7a0c12', roughness: 0.24, clearcoat: 0.8, emissive: '#ff1a10', emissiveIntensity: 0 }); cap.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = mat; });
      const light = new THREE.PointLight('#ff2a18', 0, 1.2, 2); light.position.set(0, 0.09, 0); if (s === 'me' || s === 'foe') b.add(light); /* остальным хватает свечения самой кнопки */ this.root.add(b); this.buttons[s] = { g: b, cap: wrap, mat, light, hot: false };
  }
  /** рассадка на столе: у каждого соперника своя кнопка и свои монеты. Без аргумента возвращает стол для дуэли */
  layout(foes: { side: Side; btn: THREE.Vector3; coin: THREE.Vector3 }[] | null) {
    this.sides = ['me']; const L = foes ?? [{ side: 'foe', btn: v3(-0.30, TABLE_Y, -1.05), coin: v3(0.28, TABLE_Y, -1.02) }];
    for (const f of L) { BTN[f.side] = f.btn; COINS[f.side] = f.coin; this.sides.push(f.side); if (!this.buttons[f.side]) { this.button(f.side); this.coins[f.side] = this.mk(); } this.buttons[f.side]!.g.position.copy(f.btn); }
    for (const s in this.buttons) if (!this.sides.includes(s)) { this.buttons[s]!.g.visible = this.coins[s]!.visible = false; this.setCoins(s, 0); }
    if (L.length > 4) this.cart.position.set(-0.82, TABLE_Y, 0.11); else this.cart.position.set(-0.94, TABLE_Y, 0.02);
  }
  /** игрок вышел: его кнопка и монеты исчезают */
  vacate(s: Side) { this.setCoins(s, 0); this.buttons[s]!.g.visible = false; this.sides = this.sides.filter((x) => x !== s); }
  /** в меню кнопок и монет на столе нет */
  match(on: boolean) {
    for (const s of this.sides) { this.buttons[s]!.g.visible = on; this.coins[s]!.visible = on; } this.cart.visible = on; if (!on) return;
    [...this.sides.map((s) => this.buttons[s]!.g), this.cart].forEach((o, i) => { const k0 = o.userData.k ?? (o.userData.k = o.scale.x); o.scale.setScalar(0.001); void tw.run(0.7, (k) => o.scale.setScalar(Math.max(0.001, k0 * k)), ease.back, 0.12 * i, o); });
  }
  /** прерванное появление предметов завершается сразу */
  unshrink() { for (const o of [...this.sides.map((s) => this.buttons[s]!.g), this.cart]) if (o.userData.k) o.scale.setScalar(o.userData.k as number); }
  deckSize(n: number) { const h = Math.max(0.0008, n * 0.00085); this.stack.visible = n > 1; this.top.visible = n > 0; this.stack.scale.y = Math.max(0.0004, h - 0.0022); this.top.position.copy(DECK).y += h + 0.0008; }
  deckTop() { return this.top.position.clone(); } deckQ() { return this.top.quaternion.clone(); }

  // ------------------------------------------------------------ россыпь карт в главном меню
  menuCards() {
    const L: [Card['suit'], number, number, number, number][] = [['S', 1, 0.27, -0.19, 0.5], ['H', 13, 0.66, -0.18, -0.45], ['D', 11, 0.26, 0.22, -0.7], ['C', 12, 0.64, 0.27, 0.35], ['H', 1, 0.20, 0.03, 1.25], ['S', 13, 0.74, 0.05, -1.15], ['D', 10, 0.47, -0.21, 0.12], ['C', 7, 0.79, 0.30, 0.9], ['S', 12, 0.45, 0.31, -0.15], ['H', 9, 0.83, -0.20, 0.3], ['D', 1, 0.10, -0.19, -0.3], ['C', 1, 0.08, 0.24, 0.55]];
    this.top.setCard({ id: 0, suit: null, rank: 0 }); this.top.quaternion.copy(flatQ(true, -0.12)); this.deckSize(56); const drop = (c: Card, x: number, z: number, r: number, i: number, up = true) => { const m = new CardMesh(c); m.position.set(x, TABLE_Y + 0.0016 + i * 0.0011, z); m.quaternion.copy(flatQ(up, r)); this.root.add(m); this.menu.push(m); };
    L.forEach(([suit, rank, x, z, r], i) => drop({ id: i, suit, rank }, x, z, r, i)); drop({ id: 90, suit: 'S', rank: 5 }, 0.37, -0.29, 0.9, 0, false); drop({ id: 91, suit: 'S', rank: 5 }, 0.57, -0.30, -0.8, 0, false);
    this.coins.me!.visible = true; this.coins.me!.position.set(1.0, 0, -0.42); this.setCoins('me', 420, false);
  }
  async gather() {
    const m = this.menu; this.menu = []; this.setCoins('me', 0, false); await Promise.all(m.map((c, i) => c.fly(this.deckTop().add(v3(0, 0.004 + i * 0.001, 0)), flatQ(false, -0.12), { d: 0.55, delay: 0.05 * i, arc: 0.12 }).then(() => { if (i % 2) this.snd.card(0.5); c.removeFromParent(); })));
    this.coins.me!.position.set(0, 0, 0); const q = this.top.quaternion.clone(), y = this.top.position.y; await tw.run(0.45, (k) => { this.top.quaternion.slerpQuaternions(q, flatQ(false, -0.12), k); this.top.position.y = y + Math.sin(Math.PI * k) * 0.09; if (k > 0.5 && this.top.card) this.top.setCard(null); }); this.snd.card(0.8);
  }
  // ------------------------------------------------------------ сброс
  pileSpot() { return PILE.clone().add(v3((Math.random() - 0.5) * 0.03, 0.002 + Math.min(this.pile.length, 14) * 0.0011, (Math.random() - 0.5) * 0.03)); }
  /** карта ложится на стол: лёгкий отскок и остановка */
  async land(c: CardMesh, o: { joker?: boolean; delay?: number } = {}) {
    this.stage.scene.attach(c); const yaw = (Math.random() - 0.5) * 0.7, p = this.pileSpot(), q = flatQ(true, yaw); await c.fly(p.clone().add(v3(0, 0.012, 0)), q, { d: o.joker ? 0.85 : 0.55, arc: o.joker ? 0.55 : 0.22, delay: o.delay ?? 0, spin: o.joker ? 2 : 0, e: ease.sine }); this.snd.slap(o.joker ? 1 : 0.7);
    await tw.run(0.22, (k) => { c.position.y = p.y + 0.012 * (1 - k) + (o.joker ? 0.02 : 0.005) * Math.abs(Math.sin(k * Math.PI * 1.5)) * (1 - k); }, ease.lin, 0, c); this.pile.push(c); while (this.pile.length > 16) { this.pile.shift()!.removeFromParent(); this.pile.forEach((x) => (x.position.y -= 0.0011)); }
  }
  clearPile() { const p = this.pile; this.pile = []; p.forEach((c, i) => void c.fly(this.deckTop(), flatQ(false, -0.12), { d: 0.4, delay: i * 0.02, arc: 0.1 }).then(() => c.removeFromParent())); }
  // ------------------------------------------------------------ монеты
  setCoins(s: Side, coins: number, _anim = true) {
    const n = Math.min(88, Math.ceil(coins / 20)), m = this.coins[s]!, o = s === 'me' && m.position.x ? v3(0, TABLE_Y, 0) : COINS[s]!, M = new THREE.Matrix4(), q = new THREE.Quaternion(); let i = 0; const spots = [[0, 0], [0.047, 0.012], [0.02, 0.05], [-0.036, 0.038], [-0.043, -0.012], [0.004, -0.046], [0.052, -0.036], [-0.02, 0.085], [0.07, 0.055]] as const;
    for (let k = 0; k < spots.length && i < n; k++) { const cap = 11 - (k % 3) * 2; for (let h = 0; h < cap && i < n; h++, i++) { const r = Math.sin(i * 12.9) * 0.0016; q.setFromAxisAngle(v3(0, 1, 0), i * 2.4); m.setMatrixAt(i, M.compose(v3(o.x + spots[k]![0] + r, o.y + h * 0.0031, o.z + spots[k]![1] - r), q, v3(1, 1, 1))); } } m.count = n; m.instanceMatrix.needsUpdate = true; this.n[s] = coins;
  }
  coinSpot(s: Side) { return COINS[s]!.clone().add(v3(0, 0.03, 0)); }
  /** монеты летят между точками стола */
  async flyCoins(from: THREE.Vector3, to: THREE.Vector3, amount: number) {
    const n = Math.min(14, Math.max(3, Math.round(amount / 18))); await Promise.all([...Array(n)].map((_, i) => { const c = new THREE.Mesh(this.coinGeo, this.coinMat); c.castShadow = true; c.position.copy(from); this.root.add(c); const j = v3((Math.random() - 0.5) * 0.06, 0, (Math.random() - 0.5) * 0.06), r = Math.random() * 6; return tw.run(0.55, (k) => { c.position.lerpVectors(from, to, k).addScaledVector(j, k); c.position.y += Math.sin(Math.PI * k) * (0.22 + 0.1 * Math.sin(r)); c.rotation.set(k * 9 + r, r, k * 7); }, ease.sine, i * 0.045).then(() => { this.snd.coin(0.35); c.removeFromParent(); }); }));
  }
  // ------------------------------------------------------------ кнопки
  arm(on: boolean) { for (const s of this.sides) this.buttons[s]!.hot = on; }
  /** сборка сцены после перерыва: сброс, монеты и корона сразу на местах */
  restore(top: Card | null, deck: number) { this.pile.forEach((c) => c.removeFromParent()); this.pile = []; if (top) { const c = new CardMesh(top); c.position.copy(this.pileSpot()); c.quaternion.copy(flatQ(true, 0.2)); this.root.add(c); this.pile.push(c); } this.deckSize(deck); this.hideCrown(); }
  setCrown(hold: () => THREE.Vector3) { this.crown.visible = true; this.crown.position.copy(hold()); this.crownHolder = hold; }
  press(s: Side) { const b = this.buttons[s]!; this.snd.button(s === 'me' ? 1 : 0.6); void tw.run(0.28, (k) => { b.cap.position.y = -0.013 * Math.sin(Math.PI * Math.min(1, k * 1.05)); }, ease.lin, 0, b); void tw.run(0.5, (k) => { b.light.intensity = 1.6 * (1 - k); }, ease.lin); }
  buttonPos(s: Side) { return BTN[s]!.clone().add(v3(0, 0.05, 0)); }
  // ------------------------------------------------------------ корона
  async crownTo(hold: () => THREE.Vector3) {
    const c = this.crown, first = !c.visible, a = first ? v3(0, 3.4, -0.4) : c.position.clone(); c.visible = true; this.crownHolder = null; await tw.run(first ? 2.2 : 1.4, (k) => { const h = hold(); c.position.lerpVectors(a, h, k); c.position.y += Math.sin(Math.PI * k) * (first ? 0 : 0.5); c.rotation.y = k * Math.PI * 4; }, ease.io, 0, 'crown'); this.crownHolder = hold; this.snd.thud(0.3);
  }
  hideCrown() { this.crown.visible = false; this.crownHolder = null; }
  reset() { this.menu.forEach((c) => c.removeFromParent()); this.menu = []; this.coins.me!.position.set(0, 0, 0); for (const x of this.sides) this.setCoins(x, 0); this.match(false); this.pile.forEach((c) => c.removeFromParent()); this.pile = []; this.hideCrown(); this.arm(false); this.deckSize(56); this.top.setCard(null); this.top.quaternion.copy(flatQ(false, -0.12)); }
  update(dt: number) {
    this.t += dt; for (const s of this.sides) { const b = this.buttons[s]!, p = b.hot ? 1.5 + Math.sin(this.t * 14) * 0.6 : 0; b.mat.emissiveIntensity += (p - b.mat.emissiveIntensity) * Math.min(1, dt * 14); if (b.hot) b.light.intensity = 0.5 + 0.3 * Math.sin(this.t * 14); else if (b.light.intensity > 0) b.light.intensity = Math.max(0, b.light.intensity - dt * 3); }
    if (this.crownHolder) { const h = this.crownHolder(); this.crown.position.lerp(h.add(v3(0, Math.sin(this.t * 1.4) * 0.008, 0)), 1 - Math.exp(-dt * 9)); this.crown.rotation.y += dt * 0.35; }
  }
}
