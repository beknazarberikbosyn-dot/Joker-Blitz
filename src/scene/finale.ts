import * as THREE from 'three';
import { by } from '../edition';
import { pick, tw } from '../util';
import { Avatar } from './avatar';
import { Jester } from './jester';
import type { Rig } from './rig';
import { JESTER_POS, type Stage } from './stage';

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), CAM = v3(0, 1.72, -7.55), THRONE = v3(0, 0.51, -13.6), BITS = 150;
type Star = Avatar | Jester;

/** Последняя сцена: победитель в короне ликует на троне, остальные сидят внизу у ступеней. */
export class Finale {
  on = false; private stars: { a: Star; win: boolean; t: number }[] = []; private bits: THREE.InstancedMesh; private seed: { x: number; z: number; v: number; r: number; s: number; y: number }[] = []; private t = 0; private crown: THREE.Object3D | null = null;
  constructor(private stage: Stage, private rig: Rig) {
    const g = new THREE.PlaneGeometry(0.032, 0.05), m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.35, metalness: 0.55, emissive: '#3a1c04' }); this.bits = new THREE.InstancedMesh(g, m, BITS); this.bits.frustumCulled = false; this.bits.visible = false; stage.scene.add(this.bits);
    const pal = by(['#f0c25a', '#d8a03a', '#c42434', '#8a1424', '#f3e4bf'], ['#ffffff', '#e8f2ff', '#c42434', '#1f7a45', '#f0c25a']); for (let i = 0; i < BITS; i++) { this.bits.setColorAt(i, new THREE.Color(pick(pal))); this.seed.push({ x: (Math.random() - 0.5) * 7, z: -9.6 - Math.random() * 4.6, v: 0.35 + Math.random() * 0.4, r: 1 + Math.random() * 4, s: Math.random() * 6.3, y: Math.random() * 5 }); }
  }
  /** вызывается под затемнением */
  enter(winner: Star, losers: Star[]) {
    this.on = true; this.t = 0; this.rig.cut(CAM, -0.125, 0, 0.8); this.stars = [{ a: winner, win: true, t: 0 }, ...losers.map((a, i) => ({ a, win: false, t: 1 + i * 0.4 }))];
    const eye = CAM.clone().add(v3(0, 0.1, 0)), chairs: { p: THREE.Vector3; ry: number }[] = []; let jest: { p: THREE.Vector3; ry: number } | null = null;
    if (winner instanceof Avatar) { winner.place(THRONE.clone().add(v3(0, 0.055, 0.02)), 0); winner.gear(false); winner.setLoop('throne'); this.crown = this.stage.prop('crown'); this.crown.scale.setScalar(1.02); winner.wear(this.crown); winner.around = () => [eye, eye, v3(-1.6, 1.0, -11), v3(1.6, 1.0, -11)]; winner.mood('grin', 1e9); } else { winner.root.position.copy(THRONE).y += 0.06; winner.look(eye, 1e9); winner.mood('grin', 1e9); void winner.act('win'); }
    const n = losers.length; losers.forEach((a, i) => { // ровными крыльями по обе стороны ковра
      const side = i % 2 ? 1 : -1, k = Math.floor(i / 2), wing = n === 1 ? 1.45 : 1.5 + k * 0.98, p = v3(side * wing, 0, -11.0 + k * 0.42), ry = -side * (0.42 + k * 0.10), up = v3(0, 1.9, -13.4);
      if (a instanceof Avatar) { a.place(p.clone().add(v3(0, -0.03, 0)), ry); a.gear(k > 0 || n < 3); a.setLoop(i % 3 === 2 ? 'sad' : i % 3 === 1 ? 'clap' : 'sad'); a.around = () => [up, eye, eye, v3(-side, 1.1, -10.5)]; if (i % 3 !== 1) a.mood('sad', 1e9); else a.mood('smile', 1e9); chairs.push({ p, ry }); } else { a.root.position.copy(p); a.root.rotation.y = ry; a.look(up, 1e9); a.mood('sad', 1e9); jest = { p, ry }; }
    });
    this.stage.court(chairs, jest); this.stage.light([[1.7, 4.6, -6.9], [0, 0.95, -11.9], 0.62, 3.1]); this.bits.visible = true; void tw.run(9, (k) => { this.rig.pos.copy(CAM).add(v3(0, 0.10 * k, -0.75 * k)); }, (x) => 1 - (1 - x) ** 2, 0, 'court');
  }
  update(dt: number) {
    if (!this.on) return; this.t += dt; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    this.seed.forEach((b, i) => { const y = 5.2 - ((b.y + this.t * b.v) % 5.2), a = b.s + this.t * b.r; this.bits.setMatrixAt(i, m.compose(v3(b.x + Math.sin(a * 0.6) * 0.16, y, b.z), q.setFromEuler(e.set(a, a * 0.7, a * 0.4)), v3(1, 1, 1))); }); this.bits.instanceMatrix.needsUpdate = true;
    for (const s of this.stars) if (s.a instanceof Jester && (s.t -= dt) < 0) { s.t = 3.4 + Math.random() * 2; void s.a.act(s.win ? pick(['win', 'laugh', 'crown'] as const) : pick(['lose', 'cheer', 'lose', 'bow'] as const)); }
  }
  leave() {
    if (!this.on) return; this.on = false; tw.kill('court'); this.bits.visible = false; this.crown?.removeFromParent(); this.crown = null; for (const s of this.stars) if (s.a instanceof Jester) { s.a.root.position.copy(JESTER_POS); s.a.root.rotation.y = 0; s.a.look(v3(0, 1.4, 2), 1); s.a.mood('smile', 0); } this.stars = []; this.stage.duel();
  }
}
