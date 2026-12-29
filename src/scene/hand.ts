import * as THREE from 'three';
import type { Card } from '../engine/types';
import { ease } from '../util';
import { CARD_H, CardMesh } from './cards';
import type { Stage } from './stage';
import type { Sound } from '../audio/audio';

/** Карты в руке игрока: настоящие 3D-карты веером у нижнего края экрана. */
export class Hand {
  cards: CardMesh[] = []; hover: CardMesh | null = null; selected: CardMesh | null = null; enabled = true; private anchor = new THREE.Group(); private ray = new THREE.Raycaster(); private low = 0;
  constructor(private stage: Stage, private snd: Sound) { stage.scene.add(this.anchor); }
  /** точка опоры зафиксирована в мире у кресла игрока и не прилипает к камере */
  place(cam: THREE.Object3D) { this.anchor.position.copy(cam.position); this.anchor.quaternion.copy(cam.quaternion); this.anchor.updateMatrixWorld(true); }
  private slot(i: number, n: number, c: CardMesh): [THREE.Vector3, THREE.Quaternion, number] {
    const cam = this.stage.camera, D = 0.60, hh = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * D, hw = hh * cam.aspect, S = Math.min(1.14, (hh * 0.47) / CARD_H, (hw * (cam.aspect < 0.8 ? 1.9 : 1.5)) / (0.62 * n * CARD_H + 0.2)); const k = i - (n - 1) / 2, gap = Math.min(0.082, 0.56 / n) * S, hov = c === this.hover || c === this.selected, x = k * gap, y = -hh * (cam.aspect < 0.8 ? 0.64 : 1) + CARD_H * S * 0.40 - Math.abs(k) ** 1.7 * 0.0022 + (hov ? CARD_H * 0.22 : 0) - this.low * CARD_H * 0.75;
    const p = new THREE.Vector3(x, y, -D + i * 0.0014 + (hov ? 0.025 : 0)); const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.10, 0, hov ? -k * 0.012 : -k * 0.034)); return [p.applyMatrix4(this.anchor.matrixWorld), this.anchor.quaternion.clone().multiply(q), S * (hov ? 1.1 : 1)];
  }
  dim(on: boolean) { this.low = on ? 1 : 0; }
  async add(card: Card, from: THREE.Vector3, q: THREE.Quaternion, delay = 0) { const c = new CardMesh(card); c.position.copy(from); c.quaternion.copy(q); c.mesh.castShadow = false; this.stage.scene.add(c); this.cards.push(c); c.userData.fly = true; const n = this.cards.length, [p, r, s] = this.slot(n - 1, n, c); await c.fly(p, r, { d: 0.7, arc: 0.16, delay, scale: s, e: ease.io }); c.userData.fly = false; this.snd.card(0.5); }
  /** карта сразу на месте, без полёта */
  put(card: Card) { const c = new CardMesh(card); c.mesh.castShadow = false; this.stage.scene.add(c); this.cards.push(c); const [p, q, s] = this.slot(this.cards.length - 1, this.cards.length, c); c.position.copy(p); c.quaternion.copy(q); c.scale.setScalar(s); }
  take(id: number): CardMesh | null { const i = this.cards.findIndex((c) => c.card?.id === id); if (i < 0) return null; const c = this.cards.splice(i, 1)[0]!; c.mesh.castShadow = true; if (this.hover === c) this.hover = null; if (this.selected === c) this.selected = null; return c; }
  pick(ndc: THREE.Vector2) { if (!this.enabled) return null; this.ray.setFromCamera(ndc, this.stage.camera); const h = this.ray.intersectObjects(this.cards.filter((c) => !c.userData.fly).map((c) => c.mesh), false)[0]; return h ? (h.object.parent as CardMesh) : null; }
  setHover(c: CardMesh | null) { if (c !== this.hover) { this.hover = c; if (c) this.snd.hover(); } }
  /** экранная точка над картой для подсказки */
  tip(c: CardMesh) { return new THREE.Vector3(0, CARD_H / 2 + 0.006, 0).applyMatrix4(c.matrixWorld).project(this.stage.camera); }
  /** мировое положение кончика веера: сюда летят украденные карты */
  center() { return new THREE.Vector3(0, -0.2, -0.6).applyMatrix4(this.anchor.matrixWorld); }
  clear() { this.cards.forEach((c) => c.removeFromParent()); this.cards = []; this.hover = this.selected = null; }
  update(dt: number) { const n = this.cards.length, s = 1 - Math.exp(-dt * 13); this.cards.forEach((c, i) => { if (c.userData.fly) return; const [p, q, k] = this.slot(i, n, c); c.position.lerp(p, s); c.quaternion.slerp(q, s); c.scale.setScalar(c.scale.x + (k - c.scale.x) * s); }); }
}
