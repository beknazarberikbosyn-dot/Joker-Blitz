import * as THREE from 'three';
import { settings } from '../settings';
import { ease, lerp, tw } from '../util';
import type { Stage } from './stage';

/** Камера от первого лица: полёт из меню, дыхание, лёгкий поворот за курсором и к важным событиям. */
export class Rig {
  pos = new THREE.Vector3(); pitch = 0; yaw = 0; private mouse = new THREE.Vector2(); private m = new THREE.Vector2(); private t = 0; private focus = { yaw: 0, pitch: 0, fov: 0 }; free = 0; /** поворот головы игрока: right и up в радианах, lean и fwd от -1 до 1 */ head = { yaw: 0, pitch: 0, lean: 0, fwd: 0 }; private h = { yaw: 0, pitch: 0, lean: 0, fwd: 0 }; /** шире угол, когда за столом тесно */ wide = 0; private shakeA = 0; seat = new THREE.Object3D();
  constructor(private stage: Stage) { this.seat.position.set(0, 1.46, 2.02); this.seat.rotation.set(-0.17, 0, 0, 'YXZ'); this.menu(); window.addEventListener('pointermove', (e) => this.mouse.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1)); }
  menu() { if (innerWidth < innerHeight) this.pos.set(0.46, 1.62, -0.13); else this.pos.set(0.20, 1.44, 0.045); this.pitch = -Math.PI / 2 + 0.045; this.yaw = 0; this.free = 0.25; this.focus = { yaw: 0, pitch: 0, fov: 0 }; }
  /** вверх от стола -> поворот на 90° -> назад, к креслу короля */
  async flyToSeat() {
    const a = this.pos.clone(), p0 = this.pitch, top = new THREE.Vector3(0, 3.35, 0.35), s = this.seat; this.free = 0;
    await tw.run(1.9, (k) => { this.pos.lerpVectors(a, top, k); }, ease.sine); 
    const c1 = new THREE.Vector3(0, 3.5, 1.4), c2 = new THREE.Vector3(0, 1.9, 2.6);
    await tw.run(3.6, (k) => { const u = 1 - k; this.pos.set(0, 0, 0).addScaledVector(top, u ** 3).addScaledVector(c1, 3 * u * u * k).addScaledVector(c2, 3 * u * k * k).addScaledVector(s.position, k ** 3); const r = ease.sine(Math.min(1, k * 1.25)); this.pitch = lerp(p0, s.rotation.x, r); }, ease.sine); this.free = 1;
  }
  /** мягкий кинематографический поворот; без аргументов возвращает взгляд на стол */
  look(yaw = 0, pitch = 0, fov = 0, d = 1.1) { const f = { ...this.focus }; return tw.run(d, (k) => { this.focus.yaw = lerp(f.yaw, yaw, k); this.focus.pitch = lerp(f.pitch, pitch, k); this.focus.fov = lerp(f.fov, fov, k); }, ease.sine, 0, 'look'); }
  /** камера в новую точку без полёта */
  cut(p: THREE.Vector3, pitch: number, yaw = 0, free = 1) { this.pos.copy(p); this.pitch = pitch; this.yaw = yaw; this.free = free; this.reset(); }
  sit() { this.cut(this.seat.position, this.seat.rotation.x); }
  center() { this.head = { yaw: 0, pitch: 0, lean: 0, fwd: 0 }; }
  /** как далеко взгляд ушёл от стола */
  get away() { return Math.abs(this.h.yaw) + Math.abs(this.h.pitch); }
  reset() { tw.kill('look'); this.center(); this.h = { yaw: 0, pitch: 0, lean: 0, fwd: 0 }; this.focus = { yaw: 0, pitch: 0, fov: 0 }; this.shakeA = 0; }
  shake(a: number) { this.shakeA = Math.max(this.shakeA, settings.motion ? a : 0); }
  update(dt: number) {
    this.t += dt; const mo = settings.motion ? 1 : 0, t = this.t; this.m.lerp(this.mouse, 1 - Math.exp(-dt * 3)); this.shakeA *= Math.exp(-dt * 5); const H = this.h, u = 1 - Math.exp(-dt * 14); for (const k of ['yaw', 'pitch', 'lean', 'fwd'] as const) H[k] += (this.head[k] - H[k]) * u; const c = this.stage.camera, br = Math.sin(t * 1.25) * 0.0035 * mo, sh = this.shakeA;
    c.position.copy(this.pos); c.position.y += br; c.position.x += this.m.x * 0.03 * this.free * mo + Math.sin(t * 0.5) * 0.003 * mo + H.lean * 0.16; c.position.y -= Math.abs(H.lean) * 0.03 + H.fwd * 0.04; c.position.z -= H.fwd * 0.20; c.rotation.set(this.pitch + H.pitch + this.focus.pitch - this.m.y * 0.035 * this.free * mo + Math.sin(t * 61) * sh, this.yaw - H.yaw + this.focus.yaw - this.m.x * 0.075 * this.free * mo + Math.cos(t * 53) * sh, Math.sin(t * 0.37) * 0.0015 * mo - H.lean * 0.05, 'YXZ');
    const base = c.aspect < 1.2 ? 66 : c.aspect < 1.5 ? 56 : 50, f = base + this.wide + this.focus.fov; if (Math.abs(f - c.fov) > 0.01) { c.fov = f; c.updateProjectionMatrix(); } c.updateMatrixWorld(true);
  }
}
