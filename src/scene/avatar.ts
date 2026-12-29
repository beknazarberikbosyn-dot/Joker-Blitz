import { bytes, grab } from './loading';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Sound } from '../audio/audio';
import type { Card } from '../engine/types';
import { by } from '../edition';
import type { Emote, Skin } from '../skins';
import { clamp, pick, tw } from '../util';
import { CardMesh } from './cards';
import type { Act, Face } from './jester';
import { dress } from './materials';
import type { Stage } from './stage';

export interface Actor { root: THREE.Object3D; cards: CardMesh[]; fold: boolean; setLoop(l: 'idle' | 'talk' | 'watch'): void; act(a: Act, fade?: number): Promise<void>; mood(f: Face, hold?: number): void; look(p: THREE.Vector3, hold?: number): void; addCard(from: THREE.Vector3, q: THREE.Quaternion, delay?: number): Promise<void>; takeCard(): CardMesh; peek(cards: Card[], secs?: number): void; headTop(): THREE.Vector3 }
type Loop = 'hold' | 'sit' | 'throne' | 'clap' | 'sad';
const LOOPS: Record<Loop, string[]> = { hold: ['hold_a', 'hold_a', 'hold_b'], sit: ['sit'], throne: ['throne_a', 'throne_a', 'throne_b'], clap: ['court_clap'], sad: ['court_sad', 'court_sulk'] };
const CLIPS: Record<Act, string[]> = { joker: ['joker'], play: ['play_a', 'play_b'], win: ['win_a', 'win_b'], lose: ['lose_a', 'lose_b'], cheer: ['e_clap'], draw: ['draw'], press: ['press'], point: ['e_point'], invite: ['e_hello'], crown: ['crown'], bow: ['e_bow'], laugh: ['e_laugh'] };
const REST: Record<Skin, Record<string, number>> = { king: { grin: 0.1 }, queen: { grin: 0.25, brow: 0.1 }, knight: {}, bishop: { grin: 0.15 }, exec: { evil: 0.45 }, peasant: { grin: 0.2, brow: 0.1 }, santa: { grin: 0.2 }, elf: { grin: 0.35, brow: 0.15 }, deer: { grin: 0.1, brow: 0.15 }, snowman: { grin: 0.2 }, grump: { evil: 0.45 }, krampus: { evil: 0.35 }, bear: { grin: 0.12 } };
/** высота макушки над костью головы: у кого капюшон, рога или шапка, табличка и корона выше */
const TOP: Partial<Record<Skin, number>> = { exec: 0.25, santa: 0.27, elf: 0.28, deer: 0.30, snowman: 0.32, grump: 0.27, krampus: 0.28, bear: 0.30 }, CROWN: Partial<Record<Skin, number>> = { exec: 0.215, snowman: 0.224, bear: 0.226, deer: 0.236, krampus: 0.212 };
const FACES: Record<Face, Record<string, number>> = { smile: { grin: 0.35 }, grin: { grin: 1 }, sad: { sad: 1, brow: 0.3 }, evil: { evil: 1, grin: 0.3 }, wow: { brow: 1, open: 0.7 } };
const EMO: Record<Emote, [Face, number]> = { hello: ['grin', 2.6], laugh: ['grin', 3.2], thumb: ['grin', 2.6], clap: ['grin', 3], threat: ['evil', 3], think: ['wow', 0.5], bow: ['smile', 3], point: ['evil', 2.4] };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), Z = V(0, 0, 1);

type Pack = { scene: THREE.Group; animations: THREE.AnimationClip[] }; let gltf: Promise<Pack> | null = null, pack: Pack | null = null;
/** модели игроков грузятся один раз и только когда нужны */
export const loadSkins = () => (gltf ??= MeshoptDecoder.ready.then(() => grab(by('./models/skins.glb', './models/xmas_skins.glb'), bytes)).then((b) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b, './models/')).then((g) => { dress(g.scene); g.scene.traverse((o) => (o as THREE.Mesh).morphTargetInfluences?.fill(0)); pack = g; return g; }).catch((e) => { gltf = null; throw e; }));

/** Игрок за столом: скин, мимика, взгляд, жесты и настоящий веер карт в левой руке. */
export class Avatar implements Actor {
  root = new THREE.Group(); cards: CardMesh[] = []; fold = false; /** куда смотреть без дела */ around: () => THREE.Vector3[] = () => [];
  private body: THREE.Group; private mixer: THREE.AnimationMixer; private acts = new Map<string, THREE.AnimationAction>(); private cur?: THREE.AnimationAction; private loop: Loop; private busy = 0; private left = 0; private last: Record<string, string> = {}; private b: Record<string, THREE.Object3D> = {}; private faces: THREE.Mesh[] = []; private expr: Record<string, number> = {}; private want: Record<string, number>; private faceHold = 0; private talk = 0; private t = Math.random() * 9; private blink = 1; private f0 = Q(); private eye0 = new Map<string, THREE.Quaternion>(); private fan = new THREE.Matrix4(); private target = V(0, 1.2, 0); private gaze = V(0, 1.2, 0); private hold = 0; private steer: { yaw: number; pitch: number; lean: number; fwd: number } | null = null; private s = { yaw: 0, pitch: 0, lean: 0, fwd: 0, k: 0 }; private reveal = 0; private flip = 0; private jump = 0;
  /** модели уже должны быть загружены: см. loadSkins */
  constructor(private stage: Stage, private snd: Sound, readonly skin: Skin, loop: Loop = 'hold') {
    if (!pack) throw new Error('skins not loaded'); const g = pack, src = g.scene, bones = new Map<THREE.Skeleton, THREE.Skeleton>(); this.body = clone(src) as THREE.Group; const from: THREE.SkinnedMesh[] = [], to: THREE.SkinnedMesh[] = []; src.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) from.push(o as THREE.SkinnedMesh); }); this.body.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) to.push(o as THREE.SkinnedMesh); });
    to.forEach((m, i) => { const k = from[i]!.skeleton, have = bones.get(k); if (have) m.skeleton = have; else bones.set(k, m.skeleton); }); // части одного скина делят скелет, иначе он считается по разу на материал
    const drop: THREE.Object3D[] = []; this.body.traverse((o) => { const k = /^(body|face|hat|gear)_([a-z]+)$/.exec(o.name); if (k && k[2] !== skin) drop.push(o); else this.b[o.name] = o; }); drop.forEach((o) => o.removeFromParent());
    this.root.add(this.body); this.body.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.frustumCulled = false; if (m.morphTargetDictionary && Object.keys(m.morphTargetDictionary).length) { m.morphTargetInfluences = m.morphTargetInfluences!.map(() => 0); this.faces.push(m); } } });
    // поза покоя: отсюда берётся перёд головы и место веера в ладони
    for (const n of ['eye_R', 'eye_L']) if (this.b[n]) this.eye0.set(n, this.b[n]!.quaternion.clone());
    this.root.updateMatrixWorld(true); this.f0.copy(this.b.head!.getWorldQuaternion(Q())).invert(); const up = V(0.80, 0.28, 0.52).normalize(), n0 = V(-0.25, 0.97, -0.05), n = n0.addScaledVector(up, -n0.dot(up)).normalize(), x = V().crossVectors(up, n), wrist = this.b.hand_L!.getWorldPosition(V());
    this.fan.copy(this.b.hand_L!.matrixWorld).invert().multiply(new THREE.Matrix4().makeBasis(x, up, n).setPosition(wrist.addScaledVector(up, 0.105).addScaledVector(n, 0.026)));
    this.mixer = new THREE.AnimationMixer(this.body); for (const c of g.animations) this.acts.set(c.name, this.mixer.clipAction(c)); this.want = REST[skin]; this.loop = loop; this.next(0); this.mixer.update(Math.random() * 3); stage.scene.add(this.root);
  }
  place(p: THREE.Vector3, ry: number) { this.root.position.copy(p); this.root.rotation.y = ry; this.root.updateMatrixWorld(true); this.target.copy(this.head().add(V(0, 0, 1.5).applyQuaternion(this.root.quaternion))); this.gaze.copy(this.target); }
  dispose() { this.cards.forEach((c) => c.removeFromParent()); this.cards = []; this.mixer.stopAllAction(); this.root.removeFromParent(); const done = new Set<THREE.Skeleton>(); this.body.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh && !done.has(m.skeleton)) { done.add(m.skeleton); m.skeleton.dispose(); } }); }

  // ------------------------------------------------------------ клипы
  private start(n: string, f: number, once = false) { const a = this.acts.get(n)!, prev = this.cur; a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); a.clampWhenFinished = once; a.setEffectiveWeight(1).setEffectiveTimeScale(once ? 1 : 0.92 + Math.random() * 0.16).play(); if (prev && prev !== a) prev.crossFadeTo(a, f, false); this.cur = a; this.left = a.getClip().duration; return this.left; }
  private next(f = 0.5) { const pool = LOOPS[this.loop]; this.start(pick(pool), f); }
  setLoop(l: Loop | 'idle' | 'talk' | 'watch') { const x: Loop = l === 'idle' || l === 'talk' || l === 'watch' ? 'hold' : l; if (x === this.loop) return; this.loop = x; if (!this.busy) this.next(0.45); }
  private async once(n: string, fade: number) { const me = ++this.jump, d = this.start(n, fade, true); this.busy = me; await tw.wait(d - 0.3); if (this.busy === me) { this.busy = 0; this.next(0.4); } }
  async act(a: Act, fade = 0.18) { const v = CLIPS[a], n = v.length > 1 ? pick(v.filter((x) => x !== this.last[a])) : v[0]!; this.last[a] = n; await this.once(n, fade); }
  /** жест игрока */
  emote(e: Emote) { const [f, h] = EMO[e]; this.mood(f, h); if (e === 'laugh') this.talk = 2.4; if (e === 'laugh') this.snd.laugh(); else if (e === 'clap') this.snd.clap(); else if (e === 'threat') this.snd.thud(0.25); void this.once('e_' + e, 0.16); }
  mood(f: Face, hold = 3) { this.want = FACES[f]; this.faceHold = hold; }
  look(p: THREE.Vector3, hold = 2.5) { this.target.copy(p); this.hold = hold; }
  /** игрок сам управляет головой и телом; null отдаёт взгляд автоматике */
  control(p: { yaw: number; pitch: number; lean: number; fwd: number } | null) { this.steer = p; }

  // ------------------------------------------------------------ точки тела
  head() { return this.b.head!.localToWorld(V(0, 0.12, 0)); }
  headTop() { return this.b.head!.localToWorld(V(0, TOP[this.skin] ?? 0.235, 0)); }
  /** своя корона, митра или шлем не спорят с короной победителя */
  crown(on: boolean) { const h = this.b['hat_' + this.skin]; if (h) h.visible = !on; }
  gear(on: boolean) { const h = this.b['gear_' + this.skin]; if (h) h.visible = on; }
  wear(c: THREE.Object3D) { this.crown(true); const h = this.b.head!; c.position.set(0, CROWN[this.skin] ?? 0.198, 0.004); c.rotation.set(-0.05, 0.3, 0); h.add(c); }

  // ------------------------------------------------------------ карты
  private slot(i: number, n: number, up: number): [THREE.Vector3, THREE.Quaternion] {
    const k = i - (n - 1) / 2, a = -k * Math.min(0.17, 0.95 / Math.max(1, n)), r = 0.115; const p = V(-Math.sin(a) * r, Math.cos(a) * r - r + 0.045 + up * 0.03, i * 0.0016 * (1 - 2 * up)), q = Q().setFromAxisAngle(Z, a); if (up > 0) q.multiply(Q().setFromAxisAngle(V(0, 1, 0), Math.PI * up));
    const m = this.b.hand_L!.matrixWorld.clone().multiply(this.fan), o = V(), w = Q(), s = V(); m.decompose(o, w, s); return [p.applyQuaternion(w).add(o), w.multiply(q)];
  }
  async addCard(from: THREE.Vector3, q: THREE.Quaternion, delay = 0) { const c = new CardMesh(null); c.position.copy(from); c.quaternion.copy(q); this.stage.scene.add(c); this.cards.push(c); c.userData.fly = true; const [p, r] = this.slot(this.cards.length - 1, this.cards.length, 0); await c.fly(p, r, { d: 0.75, arc: 0.3, delay }); c.userData.fly = false; c.userData.in = 0; }
  takeCard(): CardMesh { const free = this.cards.filter((c) => !c.userData.fly), c = pick(free.length ? free : this.cards) as CardMesh | undefined; if (c) this.cards.splice(this.cards.indexOf(c), 1); const x = c ?? new CardMesh(null); tw.kill(x); x.userData.fly = true; if (!x.parent) { const [p, q] = this.slot(0, 1, 0); x.position.copy(p); x.quaternion.copy(q); this.stage.scene.add(x); } return x; }
  setCards(n: number) { this.cards.forEach((c) => c.removeFromParent()); this.cards = [...Array(n)].map(() => { const c = new CardMesh(null); this.stage.scene.add(c); c.userData.in = 1; return c; }); }
  /** соперник подсмотрел: веер на время разворачивается лицом к нему */
  peek(cards: Card[], secs = 4.5) { this.cards.forEach((c, i) => c.setCard(cards[i] ?? null)); this.reveal = secs; }

  update(dt: number) {
    this.t += dt; if (!this.busy && (this.left -= dt) < 0) this.next(); this.mixer.update(dt); this.eye0.forEach((q, n) => this.b[n]!.quaternion.copy(q)); /* в клипах глаза неподвижны, микшер их не сбрасывает, и повороты взгляда копились бы */ const rq = this.root.quaternion, inv = rq.clone().invert(), B = this.b;
    // взгляд: сам выбирает цель, пока игрок не взялся за голову
    if ((this.hold -= dt) < 0) { this.hold = 1.8 + Math.random() * 4; const w = this.around(); this.target.copy(w.length && Math.random() < 0.72 ? pick(w) : V((Math.random() - 0.5) * 0.7, 0.85, (Math.random() - 0.5) * 0.5)); }
    this.gaze.lerp(this.target, 1 - Math.exp(-dt * 5)); this.root.updateMatrixWorld(true); const f = V(0, 0, 1).applyQuaternion(this.f0).applyQuaternion(B.head!.getWorldQuaternion(Q())).applyQuaternion(inv), d = this.gaze.clone().sub(this.head()).normalize().applyQuaternion(inv);
    const ry = Math.atan2(f.x, f.z), rp = Math.asin(clamp(f.y, -1, 1)), st = this.steer, e = 1 - Math.exp(-dt * 11), S = this.s; S.k += ((st ? 1 : 0) - S.k) * (1 - Math.exp(-dt * 5)); if (st) { S.yaw += (st.yaw - S.yaw) * e; S.pitch += (st.pitch - S.pitch) * e; } S.lean += ((st?.lean ?? 0) - S.lean) * e; S.fwd += ((st?.fwd ?? 0) - S.fwd) * e;
    const w = this.busy ? 0.4 : 0.8, ay = clamp(Math.atan2(d.x, d.z) - ry, -0.95, 0.95) * w, ap = clamp(Math.asin(clamp(d.y, -1, 1)) - rp, -0.45, 0.45) * w, my = clamp(-S.yaw, -1.5, 1.5) - ry * 0.6, mp = clamp(S.pitch, -0.7, 0.6) - rp * 0.5, yaw = ay + (my - ay) * S.k, pit = ap + (mp - ap) * S.k;
    if (S.lean || S.fwd) { this.turn(B.spine!, 0, S.fwd * 0.16, S.lean * 0.16); this.turn(B.chest!, 0, S.fwd * 0.10, S.lean * 0.10); }
    const far = Math.max(0, Math.abs(yaw) - 0.45) * Math.sign(yaw); this.turn(B.chest!, far * 0.35, 0); this.turn(B.neck!, (yaw - far * 0.35) * 0.36, -pit * 0.36); this.turn(B.head!, (yaw - far * 0.35) * 0.64, -pit * 0.64);
    const er = (1 - S.k) * 0.25; for (const n of ['eye_R', 'eye_L']) if (B[n]) this.turn(B[n]!, (yaw * er) / Math.max(w, 0.5), (-pit * er) / Math.max(w, 0.5)); this.root.updateMatrixWorld(true);
    // лицо
    if ((this.faceHold -= dt) < 0) this.want = REST[this.skin]; if ((this.blink -= dt) < -0.13) this.blink = 1.6 + Math.random() * 3.6; this.talk = Math.max(0, this.talk - dt); const open = this.talk > 0 ? 0.35 + 0.45 * Math.abs(Math.sin(this.t * 11)) : 0;
    for (const m of this.faces) { const D = m.morphTargetDictionary!, I = m.morphTargetInfluences!; for (const k in D) { const goal = k === 'blink' ? (this.blink < 0 ? 1 : 0) : Math.max(this.want[k] ?? 0, k === 'open' ? open : 0); if (m === this.faces[0]) this.expr[k] = (this.expr[k] ?? 0) + (goal - (this.expr[k] ?? 0)) * (1 - Math.exp(-dt * (k === 'blink' ? 40 : k === 'open' ? 24 : 7))); I[D[k]!] = this.expr[k] ?? 0; } }
    // веер
    if (this.reveal > 0 && (this.reveal -= dt) <= 0) void tw.wait(0.5).then(() => this.cards.forEach((c) => c.setCard(null))); this.flip += ((this.reveal > 0 ? 1 : 0) - this.flip) * (1 - Math.exp(-dt * 6)); const n = this.cards.length;
    this.cards.forEach((c, i) => { if (c.userData.fly) return; const [p, q] = this.slot(i, n, this.flip < 0.01 ? 0 : this.flip), k = (c.userData.in = Math.min(1, ((c.userData.in as number | undefined) ?? 0) + dt * 5)); if (k >= 1) { const s = 1 - Math.exp(-dt * 26); c.position.lerp(p, Math.max(s, 0.5)); c.quaternion.slerp(q, Math.max(s, 0.5)); } else { c.position.lerp(p, k); c.quaternion.slerp(q, k); } });
  }
  /** поворот кости вокруг осей персонажа, а не мира */
  private turn(b: THREE.Object3D, yaw: number, pitch: number, roll = 0) { const rq = this.root.quaternion, pq = b.parent!.getWorldQuaternion(Q()), r = rq.clone().multiply(Q().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'))).multiply(rq.clone().invert()); b.quaternion.premultiply(pq.clone().invert().multiply(r).multiply(pq)); b.updateMatrixWorld(true); }
}
