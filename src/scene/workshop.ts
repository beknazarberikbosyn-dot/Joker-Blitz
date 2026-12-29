import * as THREE from 'three';
import { hallLight, rollBelt } from './materials';
import type { Stage } from './stage';

const BELT = { x: 4.45, y: 0.89, from: -13.55, to: -4.2, v: 0.34 }, GAP = 0.86, N = Math.ceil((BELT.from - BELT.to) / -GAP);
interface Elf { g: THREE.Object3D; head: THREE.Object3D; arms: [THREE.Object3D, THREE.Object3D]; seed: number; hammer: boolean; look: number; rest: number }

/** Цех подарков у правой стены: лента, игрушки на ней и четыре эльфа. Живёт в фоне и ничего не знает об игре. */
export class Workshop {
  private goods: THREE.Object3D[] = []; private elves: Elf[] = []; private gears: THREE.Object3D[] = []; private lamp: THREE.SpotLight; private t = 0;
  constructor(stage: Stage) {
    const add = (n: string, x: number, y: number, z: number, ry: number, s = 1) => { const g = stage.prop(n); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); g.traverse((o) => { o.castShadow = false; }); stage.scene.add(g); return g; };
    for (let i = 0; i < N; i++) this.goods.push(add(`good_${i % 8}`, BELT.x, BELT.y, 0, (i * 2.4) % 6.28));
    for (const [z, seed, hammer] of [[-11.9, 0.3, false], [-9.7, 2.1, true], [-7.5, 4.4, false], [-5.4, 5.2, true]] as const) {
      const g = add('helper', 5.42, 0.2, z, -Math.PI / 2 + (seed - 3) * 0.05, 1.02); this.elves.push({ g, head: g.getObjectByName('helper_head')!, arms: [g.getObjectByName('helper_arm_R')!, g.getObjectByName('helper_arm_L')!], seed, hammer, look: 0, rest: 2 + seed });
    }
    this.lamp = new THREE.SpotLight('#ffcf94', 0, 9, 1.0, 0.9, 1.6); this.lamp.position.set(3.0, 4.3, -7.6); this.lamp.target.position.set(5.0, 0.9, -8.8); stage.scene.add(this.lamp, this.lamp.target); // эльфы и игрушки движутся, запечённого света на них нет
    for (const [x, y, s, z] of [[3.86, 1.52, 0.9, -13.32], [3.7, 1.22, 0.62, -13.32], [4.98, 1.60, 0.7, -13.32]] as const) this.gears.push(add('x_gear', x, y, z, 0, s));
  }
  update(dt: number) {
    this.t += dt; this.lamp.intensity = 46 * hallLight.warm.value; const t = this.t, L = -(BELT.from - BELT.to), run = t * BELT.v; rollBelt(run * 1.4);
    this.goods.forEach((g, i) => { const u = (run + i * GAP) % (N * GAP); g.visible = u < L; g.position.z = BELT.from + u; const end = Math.max(0, u - (L - 0.18)); g.position.y = BELT.y - end * end * 6; g.rotation.x = end * 2.2; });
    for (const e of this.elves) {
      const k = t * (e.hammer ? 6.4 : 2.6) + e.seed * 3; if ((e.rest -= dt) < -1.8) e.rest = 4 + ((e.seed * 7 + t) % 5); const wave = Math.max(0, Math.min(1, -e.rest * 4, (e.rest + 1.8) * 4)); // иногда отрывается от работы и машет столу
      const [r, l] = e.arms, work = 1 - wave; r.rotation.x = -(0.95 + (e.hammer ? 0.42 * Math.abs(Math.sin(k)) : 0.20 * Math.sin(k))) * work - 2.7 * wave; r.rotation.z = Math.sin(t * 11) * 0.32 * wave; l.rotation.x = -(0.95 + 0.16 * Math.sin(k * 0.5 + 1)) * work - 0.2 * wave;
      const goal = wave > 0.1 ? 1.0 : Math.sin(t * 0.7 + e.seed) * 0.35; e.look += (goal - e.look) * (1 - Math.exp(-dt * 6)); e.head.rotation.set(0.22 * work + Math.sin(k) * 0.03, e.look, Math.sin(t * 1.3 + e.seed) * 0.05); e.g.position.y = 0.2 + Math.abs(Math.sin(k * 0.5)) * 0.012 + wave * Math.abs(Math.sin(t * 7)) * 0.03;
    }
    this.gears.forEach((g, i) => { g.rotation.z = (i % 2 ? -1.45 : 1) * t * 0.9 + i; });
  }
}
