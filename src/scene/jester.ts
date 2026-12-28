import * as THREE from 'three';
import type { Card } from '../engine/types';
import { clamp, pick, tw } from '../util';
import { CardMesh } from './cards';
import { JESTER_POS, type Stage } from './stage';
import type { Sound } from '../audio/audio';

/** варианты исполнения: одно и то же событие не выглядит одинаково дважды подряд */
export const ACTS = { joker: ['joker_a', 'joker_b'], play: ['play_a', 'play_b'], win: ['win_a', 'win_b'], lose: ['lose_a', 'lose_b'], cheer: ['applaud', 'bow'], draw: ['draw'], press: ['press'], point: ['point'], invite: ['invite'], crown: ['crown'], bow: ['bow'], laugh: ['win_b'] } as const;
export type Act = keyof typeof ACTS;
export type Face = 'smile' | 'grin' | 'sad' | 'evil' | 'wow';
const FACES: Record<Face, Record<string, number>> = { smile: { grin: 0.15, brow: 0.1 }, grin: { grin: 1, evil: 0.35 }, sad: { sad: 1, brow: 0.35 }, evil: { evil: 1, grin: 0.5 }, wow: { brow: 1, open: 0.75 } };
interface Spring { b: THREE.Object3D; q0: THREE.Quaternion; len: number; tip: THREE.Vector3; prev: THREE.Vector3; k: number; drag: number; g: number }
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

export class Jester {
  root: THREE.Group; cards: CardMesh[] = []; speaking = 0;
  private mixer: THREE.AnimationMixer; private acts = new Map<string, THREE.AnimationAction>(); private cur!: THREE.AnimationAction; private loop: 'idle' | 'talk' | 'watch' = 'idle'; private busy = false; private loopLeft = 0; private last: Record<string, string> = {};
  private b: Record<string, THREE.Object3D> = {}; private face!: THREE.Mesh; private springs: Spring[] = []; private target = new THREE.Vector3(0, 1.4, 2); private gaze = new THREE.Vector3(0, 1.4, 2); private lookHold = 0; private expr: Record<string, number> = {}; private want = FACES.smile; private faceHold = 0; private t = 0; private reveal = 0; private bellT = 0;
  constructor(private stage: Stage, private snd: Sound) {
    const g = stage.jesterGltf; this.root = g.scene; this.root.position.copy(JESTER_POS); stage.scene.add(this.root); this.mixer = new THREE.AnimationMixer(this.root);
    this.root.traverse((o) => { this.b[o.name] = o; const m = o as THREE.Mesh; if (m.isMesh) { m.frustumCulled = false; if (m.morphTargetDictionary && Object.keys(m.morphTargetDictionary).length) this.face = m; } });
    for (const c of g.animations) this.acts.set(c.name, this.mixer.clipAction(c)); this.start('idle_a', 0);
    this.root.updateMatrixWorld(true); this.mixer.update(0); this.root.updateMatrixWorld(true);
    const add = (n: string, k: number, drag: number, gr: number, len: number) => { const b = this.b[n]!; const tip = b.localToWorld(V().set(0, len, 0)); this.springs.push({ b, q0: b.quaternion.clone(), len, tip, prev: tip.clone(), k, drag, g: gr }); };
    for (const s of 'RL') for (let i = 0; i < 3; i++) add(`horn_${s}${i}`, [70, 48, 34][i]!, 0.12, 0.0, [0.105, 0.115, 0.125][i]!); for (let i = 0; i < 9; i++) add(`petal_${i}`, 60, 0.16, 0, 0.2);
  }
  private start(n: string, f = 0.35, once = false) { const a = this.acts.get(n)!; a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); a.clampWhenFinished = once; a.setEffectiveWeight(1).setEffectiveTimeScale(once ? 1 : 0.92 + Math.random() * 0.16).play(); if (this.cur && this.cur !== a) this.cur.crossFadeTo(a, f, false); else if (f) a.fadeIn(f); this.cur = a; this.loopLeft = a.getClip().duration * (n === 'idle_a' ? 2 : 1); return a.getClip().duration; }
  private nextLoop(f = 0.5) { const pool = { idle: ['idle_a', 'idle_a', 'idle_b', 'idle_c'], talk: ['talk_a', 'talk_b'], watch: ['watch'] }[this.loop]; const last = this.last.loop; const c = pool.filter((x) => x !== last || pool.length === 1 || x === 'idle_a'); const n = pick(c); this.last.loop = n; this.start(n, f); }
  setLoop(l: 'idle' | 'talk' | 'watch') { if (this.loop === l) return; this.loop = l; if (!this.busy) this.nextLoop(0.45); }
  /** одноразовая реакция; возвращает длительность */
  async act(a: Act, fade = 0.18) {
    const v = ACTS[a] as readonly string[], n = v.length > 1 ? pick(v.filter((x) => x !== this.last[a])) : v[0]!; this.last[a] = n; this.busy = true; this.snd.bells(0.5); const d = this.start(n, fade, true), me = this.cur;
    await tw.wait(d - 0.3); if (this.cur === me) { this.busy = false; this.nextLoop(0.4); }
  }
  look(p: THREE.Vector3, hold = 2.5) { this.target.copy(p); this.lookHold = hold; }
  mood(f: Face, hold = 3) { this.want = FACES[f]; this.faceHold = hold; }
  bone(n: string) { return this.b[n]!.getWorldPosition(V()); }
  mouth() { return this.b.head!.localToWorld(V().set(0, 0.045, 0)).add(V().set(0, 0, 0.12)); }
  headTop() { return this.b.head!.localToWorld(V().set(0, 0.24, 0)); }

  // --- карты Джестера парят дугой между его ладонями, как на референсе
  /** на время финального барабана карты опускаются веером к его левой руке и не заслоняют буквы */
  fold = false;
  slot(i: number, n: number): [THREE.Vector3, THREE.Quaternion] {
    if (this.fold) { const k = i - (n - 1) / 2; return [V().set(0.86 + k * 0.05, 0.62 - Math.abs(k) * 0.008, 0.25 + i * 0.004).add(JESTER_POS), Q().setFromEuler(new THREE.Euler(0, Math.PI, k * 0.14, 'YXZ'))]; }
    const a = Math.PI * (0.5 + (n < 2 ? 0 : (0.5 - i / (n - 1)) * Math.min(0.80, 0.13 * n))), r = 0.80, bob = Math.sin(this.t * 1.1 + i * 1.7) * 0.018; const p = V().set(Math.cos(a) * r * 1.0, 1.28 + Math.sin(a) * r * 0.78 + bob, 0.16 + 0.04 * Math.sin(this.t * 0.7 + i)).add(JESTER_POS);
    const face = this.reveal > 0 && i < this.cards.length && this.cards[i]!.card ? 1 : 0; const q = Q().setFromEuler(new THREE.Euler(0.10 * Math.sin(this.t * 0.8 + i * 2), (face ? 0 : Math.PI) + 0.22 * Math.sin(this.t * 0.6 + i), (face ? 1 : -1) * (a - Math.PI / 2) * 0.75, 'YXZ')); return [p, q];
  }
  async addCard(from: THREE.Vector3, q: THREE.Quaternion, delay = 0) { const c = new CardMesh(null); c.position.copy(from); c.quaternion.copy(q); this.stage.scene.add(c); c.userData.fly = true; this.cards.push(c); const [p, r] = this.slot(this.cards.length - 1, this.cards.length); await c.fly(p, r, { d: 0.75, arc: 0.35, delay, scale: 1.25 }); c.userData.fly = false; }
  /** снять карту с дуги (для игры, сброса, кражи) */
  takeCard(): CardMesh { const i = Math.floor(Math.random() * this.cards.length), c = this.cards.splice(i, 1)[0] ?? new CardMesh(null); tw.kill(c); c.userData.fly = true; if (!c.parent) { c.position.copy(this.slot(0, 1)[0]); this.stage.scene.add(c); } return c; }
  peek(cards: Card[], secs = 4.5) { this.cards.forEach((c, i) => c.setCard(cards[i] ?? null)); this.reveal = secs; }
  /** после выхода из матча: отложенные анимации отменены, возвращаемся в покой */
  reset() { this.fold = false; this.clearCards(); this.busy = false; this.speaking = 0; this.reveal = 0; this.loop = 'idle'; this.nextLoop(0.2); }
  clearCards() { this.cards.forEach((c) => c.removeFromParent()); this.cards = []; }

  update(dt: number) {
    this.t += dt; this.mixer.update(dt); if (!this.busy && (this.loopLeft -= dt) < 0) this.nextLoop();
    // взгляд: голова и глаза следят за целью
    if ((this.lookHold -= dt) < 0) { this.lookHold = 2 + Math.random() * 4; const r = Math.random(); this.target.set(...(r < 0.6 ? [0, 1.45, 2] : r < 0.8 ? [(Math.random() - 0.5) * 1.2, 0.8, 0.2] : [(Math.random() - 0.5) * 5, 1.6, 0.5]) as [number, number, number]); }
    this.gaze.lerp(this.target, 1 - Math.exp(-dt * 5)); const head = this.b.head!, neck = this.b.neck!; head.updateWorldMatrix(true, false); const hp = head.getWorldPosition(V()), dir = this.gaze.clone().sub(hp).normalize(); const hq = head.getWorldQuaternion(Q()), rest = this.headFwd(hq); const yaw = clamp(Math.atan2(dir.x, dir.z) - Math.atan2(rest.x, rest.z), -0.7, 0.7), pit = clamp(Math.asin(dir.y) - Math.asin(clamp(rest.y, -1, 1)), -0.4, 0.4); const w = this.busy ? 0.35 : 0.72;
    for (const [b, k] of [[neck, 0.35], [head, 0.65]] as const) this.worldRot(b, yaw * w * k, -pit * w * k);
    for (const e of ['eye_R', 'eye_L']) this.worldRot(this.b[e]!, yaw * (1 - w) * 0.8, -pit * (1 - w) * 0.8);
    this.root.updateMatrixWorld(true); this.spring(Math.min(dt, 0.033));
    // лицо
    if ((this.faceHold -= dt) < 0) this.want = FACES.smile; const d = this.face.morphTargetDictionary!, inf = this.face.morphTargetInfluences!; this.speaking = Math.max(0, this.speaking - dt); const talk = this.speaking > 0 ? clamp(0.35 + 0.5 * Math.sin(this.t * 19) * Math.sin(this.t * 7.3) + 0.25 * Math.sin(this.t * 31)) * 0.85 : 0;
    for (const k of Object.keys(d)) { const goal = Math.max(this.want[k] ?? 0, k === 'open' ? talk : 0); this.expr[k] = (this.expr[k] ?? 0) + (goal - (this.expr[k] ?? 0)) * (1 - Math.exp(-dt * (k === 'open' ? 26 : 7))); inf[d[k]!] = this.expr[k]!; }
    // парящие карты
    if (this.reveal > 0 && (this.reveal -= dt) <= 0) tw.wait(0.5).then(() => this.cards.forEach((c) => c.setCard(null))); const n = this.cards.length, s = 1 - Math.exp(-dt * 5); this.cards.forEach((c, i) => { if (c.userData.fly) return; const [p, q] = this.slot(i, n); c.position.lerp(p, s); c.quaternion.slerp(q, s); });
  }
  private headFwd(q: THREE.Quaternion) { this.f0 ??= V().set(0, 0, 1).applyQuaternion(q.clone().invert()); return this.f0.clone().applyQuaternion(q); }
  private f0?: THREE.Vector3;
  private worldRot(b: THREE.Object3D, yaw: number, pitch: number) { const pq = b.parent!.getWorldQuaternion(Q()), r = Q().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')); b.quaternion.premultiply(pq.clone().invert().multiply(r).multiply(pq)); b.updateMatrixWorld(true); }
  private spring(dt: number) {
    let jerk = 0;
    for (const s of this.springs) {
      s.b.quaternion.copy(s.q0); s.b.updateWorldMatrix(false, false); const o = s.b.getWorldPosition(V()), axis = V().copy(UP).applyQuaternion(s.b.getWorldQuaternion(Q())); const vel = s.tip.clone().sub(s.prev).multiplyScalar(1 - s.drag); const goal = o.clone().addScaledVector(axis, s.len); if (goal.distanceTo(s.tip) > 0.4) { s.tip.copy(goal); s.prev.copy(goal); continue; }
      const next = s.tip.clone().add(vel).addScaledVector(goal.sub(s.tip), Math.min(0.9, s.k * dt * dt * 6)); next.sub(o).setLength(s.len).add(o); jerk += next.distanceTo(s.tip); s.prev.copy(s.tip); s.tip.copy(next); const local = s.b.parent!.worldToLocal(next.clone()).sub(s.b.position).normalize(), a0 = UP.clone().applyQuaternion(s.q0); s.b.quaternion.premultiply(Q().setFromUnitVectors(a0, local)); s.b.updateMatrixWorld(true);
    }
    this.bellT -= dt; if (jerk > 0.22 && this.bellT < 0) { this.bellT = 0.25; this.snd.bells(Math.min(0.6, jerk)); }
  }
}
