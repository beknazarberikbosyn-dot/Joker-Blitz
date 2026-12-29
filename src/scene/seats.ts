import * as THREE from 'three';
import type { Pose } from '../net/protocol';
import { TABLE_Y } from './stage';

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), D = Math.PI / 180;
/** углы соперников вокруг стола: 0 — напротив, минус — слева. Моё место всегда у камеры. */
const ANG: Record<number, number[]> = { 0: [], 1: [0], 2: [-32, 32], 3: [-55, 0, 55], 4: [-66, -22, 22, 66], 5: [-80, -40, 0, 40, 80], 6: [-90, -54, -18, 18, 54, 90], 7: [-102, -68, -34, 0, 34, 68, 102] };
/** лобби: игрок сидит напротив камеры, остальные по очереди слева и справа от него */
export const lobbyAngles = (n: number) => [...Array(n)].map((_, i) => (i === 0 ? 0 : Math.ceil(i / 2) * 31 * (i % 2 ? 1 : -1)) * D);
export const matchAngles = (n: number) => ANG[n]!.map((a) => a * D);
export const CHAR_R = 1.85, CAM = v3(0, 1.46, 2.02);
export interface Spot { phi: number; pos: THREE.Vector3; ry: number; btn: THREE.Vector3; coin: THREE.Vector3 }
export function spot(phi: number, r = CHAR_R): Spot {
  const s = Math.sin(phi), c = Math.cos(phi), at = (q: number, t: number) => v3(q * s + t * c, TABLE_Y, -q * c + t * s); // t — в сторону его левой руки
  return { phi, pos: v3(r * s, -0.03, -r * c), ry: -phi, btn: at(1.27, -0.235), coin: at(1.19, 0.25) };
}
/** направление от моей камеры на соперника */
const bearing = (phi: number) => Math.atan2(CHAR_R * Math.sin(phi), CAM.z + CHAR_R * Math.cos(phi));
/** поворот головы игрока (вправо плюс) -> на кого он смотрит: одинаково понятно в любом браузере, хотя места там расставлены иначе */
export function encodeGaze(yaw: number, n: number): { s: number; y: number } {
  const b = matchAngles(n).map(bearing); if (!b.length) return { s: 0, y: yaw }; if (yaw <= b[0]!) return { s: 0, y: yaw - b[0]! }; const l = b.length - 1; if (yaw >= b[l]!) return { s: l, y: yaw - b[l]! };
  const i = b.findIndex((x) => x > yaw) - 1; return { s: i + (yaw - b[i]!) / (b[i + 1]! - b[i]!), y: 0 };
}
/** обратно: seats — места всех игроков по порядку хода в моей сцене, who — чья поза. Возвращает поворот относительно взгляда на центр стола */
export function decodeGaze(p: NonNullable<Pose>, who: number, seats: THREE.Vector3[]): number {
  const n = seats.length - 1, me = seats[who]!, fwd = Math.atan2(-me.x, -me.z); const to = (k: number) => { const q = seats[(who + 1 + Math.min(n - 1, Math.max(0, k))) % seats.length]!; return wrap(Math.atan2(q.x - me.x, q.z - me.z) - fwd); };
  const i = Math.floor(p.s), f = p.s - i, a = -to(i), b = -to(i + 1); return a + (b - a) * f + p.y; // вправо для сидящего — это минус вокруг оси Y
}
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
