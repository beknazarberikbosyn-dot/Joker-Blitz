import * as THREE from 'three';
import { BACK_CELL, cardCell } from '../engine/cards';
import type { Card } from '../engine/types';
import { ease, tw } from '../util';
import { tex } from './materials';

export const CARD_W = 0.098, CARD_H = 0.137, CARD_T = 0.0007;
let mat: THREE.MeshPhysicalMaterial, edge: THREE.MeshStandardMaterial;
const geos = new Map<number, THREE.BufferGeometry>();
/** Лёгкий изгиб бумаги и скруглённые углы. Лицо смотрит в +Z, рубашка в -Z. */
function geometry(cell: number): THREE.BufferGeometry {
  const have = geos.get(cell); if (have) return have;
  const s = new THREE.Shape(), w = CARD_W / 2, h = CARD_H / 2, r = 0.0062; s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.absarc(w - r, -h + r, r, -Math.PI / 2, 0); s.lineTo(w, h - r); s.absarc(w - r, h - r, r, 0, Math.PI / 2); s.lineTo(-w + r, h); s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); s.lineTo(-w, -h + r); s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5);
  const pts = s.getPoints(5), n = pts.length - 1, pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  const cu = (c: number, x: number, y: number, flip: boolean) => { const cx = c % 11, cy = Math.floor(c / 11); let u = x / CARD_W + 0.5; if (flip) u = 1 - u; const v = 0.5 - y / CARD_H; return [(cx + 0.004 + u * 0.992) / 11, (cy + 0.003 + v * 0.994) / 5]; };
  const bend = (x: number) => 0.0016 * (1 - (x / w) ** 2);
  // веер из вертикальных полос: контур режется на полосы, чтобы изгиб был гладким
  const COLS = 10; const top = (x: number) => { const a = Math.abs(x); return a <= w - r ? h : h - r + Math.sqrt(Math.max(0, r * r - (a - (w - r)) ** 2)); };
  const xs = [...Array(COLS + 1)].map((_, i) => -w + (2 * w * i) / COLS); const fine = [-w, -w + r * 0.12, -w + r * 0.4, -w + r, ...xs.slice(1, -1), w - r, w - r * 0.4, w - r * 0.12, w];
  for (const side of [1, -1]) { const base = pos.length / 3; for (const x of fine) { const t = top(x); for (const y of [-t, t]) { pos.push(x, y, bend(x) + (side * CARD_T) / 2); uv.push(...(cu(side > 0 ? cell : BACK_CELL, x, y, side < 0) as [number, number])); nor.push((side * 0.0032 * x) / w ** 2, 0, side); } } for (let i = 0; i < fine.length - 1; i++) { const a = base + i * 2; if (side > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(), faces = idx.length, b0 = pos.length / 3; pts.forEach((p) => { const o = new THREE.Vector2(p.x / w, p.y / h).normalize(); for (const z of [-1, 1]) { pos.push(p.x, p.y, bend(p.x) + (z * CARD_T) / 2); uv.push(0, 0); nor.push(o.x, o.y, 0); } }); for (let i = 0; i < n; i++) { const a = b0 + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); g.addGroup(0, faces, 0); g.addGroup(faces, idx.length - faces, 1); geos.set(cell, g); return g;
}
export class CardMesh extends THREE.Group {
  mesh: THREE.Mesh; card: Card | null = null;
  constructor(card: Card | null) {
    super(); mat ??= new THREE.MeshPhysicalMaterial({ map: tex('cards', true), roughness: 0.46, clearcoat: 0.22, clearcoatRoughness: 0.35, envMapIntensity: 0.8 }); edge ??= new THREE.MeshStandardMaterial({ color: '#cbbd9d', roughness: 0.9 });
    this.mesh = new THREE.Mesh(geometry(card ? cardCell(card) : BACK_CELL), [mat, edge]); this.mesh.castShadow = this.mesh.receiveShadow = true; this.add(this.mesh); this.card = card;
  }
  setCard(c: Card | null) { this.card = c; this.mesh.geometry = geometry(c ? cardCell(c) : BACK_CELL); }
  /** перелёт по дуге в мировых координатах */
  fly(to: THREE.Vector3, q: THREE.Quaternion, o: { d?: number; arc?: number; delay?: number; spin?: number; scale?: number; e?: (t: number) => number } = {}) {
    const a = this.position.clone(), qa = this.quaternion.clone(), sa = this.scale.x, sb = o.scale ?? 1, arc = o.arc ?? 0.25, ax = new THREE.Vector3(0, 0, 1), sp = new THREE.Quaternion();
    return tw.run(o.d ?? 0.6, (k) => { this.position.lerpVectors(a, to, k); this.position.y += Math.sin(Math.PI * k) * arc; this.quaternion.slerpQuaternions(qa, q, k); if (o.spin) this.quaternion.multiply(sp.setFromAxisAngle(ax, o.spin * Math.PI * 2 * k)); this.scale.setScalar(sa + (sb - sa) * k); }, o.e ?? ease.io, o.delay ?? 0, this);
  }
}
const E = new THREE.Euler();
/** ориентация лежащей на столе карты: лицом вверх или вниз, yaw вокруг вертикали */
export const flatQ = (up: boolean, yaw = 0) => new THREE.Quaternion().setFromEuler(E.set(-Math.PI / 2, 0, yaw)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), up ? 0 : Math.PI));
export const preloadFaces = () => { for (let i = 0; i < 55; i++) geometry(i); };
