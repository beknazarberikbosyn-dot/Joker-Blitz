import { bytes, grab, settled, watch } from './loading';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { dress, hallLight, material, setAniso, tex } from './materials';
import { XMAS, by } from '../edition';
import { settings } from '../settings';
import { ease, lerp, tw } from '../util';
import { Workshop } from './workshop';

export const TABLE_Y = 0.78;
/** Блендер (x, y, z) -> three (x, z, -y) */
export const JESTER_POS = new THREE.Vector3(0, 0.34, -2.95);
const KEY = 52, FACE = 34;
type Mood = 'normal' | 'slot' | 'finale' | 'crown';

/** Рендер, тронный зал, свет, пламя, пыль и постобработка. */
export class Stage {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(50, 1, 0.05, 60);
  props = new Map<string, THREE.Object3D>(); jesterGltf!: { scene: THREE.Group; animations: THREE.AnimationClip[] };
  key!: THREE.SpotLight; face!: THREE.SpotLight; rim!: THREE.SpotLight; throne!: THREE.SpotLight; candle!: THREE.PointLight; accent!: THREE.PointLight;
  private composer!: EffectComposer; private bloom!: UnrealBloomPass; private grade!: ShaderPass; private flames!: THREE.InstancedMesh; private flamePos: { p: THREE.Vector3; s: number; o?: THREE.Object3D }[] = []; private dust!: THREE.Points; private rays: THREE.Mesh[] = []; private shop: Workshop | null = null; private chairs: THREE.Group[] = []; private jchair!: THREE.Group; private deco: { g: THREE.Group; f: number[] }[] = []; private faceAim = { p: new THREE.Vector3(1.35, 3.0, 0.1), t: new THREE.Vector3(0, 1.45, -2.95), a: 0.42, k: 1 }; private glass: THREE.MeshStandardMaterial[] = [];
  private level = { cool: 1, warm: 1, key: 1, face: 1, rim: 1, fade: 0, vign: 1 };
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.0; setAniso(this.renderer.capabilities.getMaxAnisotropy());
    this.scene.background = new THREE.Color('#050305'); this.scene.fog = new THREE.FogExp2(by('#120c0e', '#1c100a'), by(0.018, 0.012));
  }
  async load(progress: (k: number) => void) {
    await MeshoptDecoder.ready; let moved = performance.now(); watch((done, total) => { moved = performance.now(); progress(Math.min(0.97, done / Math.max(total, 45))); });
    const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); const [hall, props, jester] = await Promise.all([by('hall', 'xmas_hall'), by('props', 'xmas_props'), 'jester'].map((n) => grab(`./models/${n}.glb`, bytes).then((b) => gl.parseAsync(b, './models/'))));
    this.jesterGltf = jester as never; this.buildHall(hall!.scene); this.buildProps(props!.scene); this.lights(); if (XMAS) this.shop = new Workshop(this); dress(jester!.scene); this.atmosphere(); this.post(); tex('cards', true); tex('reel', true);
    // модели уже здесь, ждём текстуры: по ним снимается карта окружения. Если 30 секунд ничего не приходит, начинаем без них, а опоздавшие встанут на место сами
    let whole = false; const all = settled().then(() => { whole = true; }); while (!whole && performance.now() - moved < 30_000) await Promise.race([all, new Promise((r) => setTimeout(r, 500))]);
    this.surroundings(); if (!whole) void all.then(() => this.surroundings());
    this.resize(); window.addEventListener('resize', () => this.resize()); watch(() => {}); progress(1); // полоса загрузки исчезает, дальше ресурсы грузятся молча
  }
  /** карта окружения для отражений: снимок зала из-за стола */
  private surroundings() {
    const pm = new THREE.PMREMGenerator(this.renderer); const hide = [this.dust, ...this.rays]; hide.forEach((o) => (o.visible = false)); const tm = this.renderer.toneMapping; this.renderer.toneMapping = THREE.NoToneMapping;
    this.scene.environment = pm.fromScene(this.scene, 0.02, 0.1, 40, { position: new THREE.Vector3(0, 1.5, -0.4) } as never).texture; this.renderer.toneMapping = tm; hide.forEach((o) => (o.visible = true)); pm.dispose(); this.scene.environmentIntensity = 0.95;
  }
  prop(name: string): THREE.Group { const o = this.props.get(name); if (!o) throw new Error('no prop ' + name); const g = new THREE.Group(); g.name = name; g.add(o.clone(true)); return g; }
  private buildHall(root: THREE.Group) {
    root.updateMatrixWorld(true); const flames: THREE.Object3D[] = [];
    root.traverse((o) => { if (o.name.startsWith('flame_')) flames.push(o); });
    for (const n of ['arch', 'decor'] as const) { const g = root.getObjectByName('hall_' + n)!; dress(g, n, n === 'decor'); }
    if (XMAS) { dress(root.getObjectByName('x_belt')!, undefined, false); root.getObjectByName('hall_bulbs')!.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = material('x_bulb_set'); m.castShadow = false; } }); }
    const g = root.getObjectByName('hall_glass')!; dress(g, undefined, false); g.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.isMeshStandardMaterial && !this.glass.includes(m)) this.glass.push(m); });
    for (const f of flames) { const p = f.getWorldPosition(new THREE.Vector3()); this.flamePos.push({ p, s: f.name.includes('fire') ? 0.34 : f.name.includes('torch') ? 0.30 : 0.058 }); }
    this.scene.add(root);
  }
  private buildProps(root: THREE.Group) {
    dress(root); for (const c of [...root.children]) { this.props.set(c.name, c); c.removeFromParent(); }
    const put = (n: string, x: number, y: number, z: number, ry = 0) => { const g = this.prop(n); g.position.set(x, y, z); g.rotation.y = ry; this.scene.add(g); return g; };
    put('table_top', 0, 0, 0); put('table_base', 0, 0, 0); put('throne', 0, 0.51, -13.6); this.jchair = put('jester_chair', JESTER_POS.x, JESTER_POS.y, JESTER_POS.z);
    for (let i = 1; i < 8; i++) if (i !== 4) { const a = (i * Math.PI) / 4; this.chairs.push(put('seat_chair', Math.sin(a) * 1.95, 0, Math.cos(a) * 1.95, a + Math.PI)); } const extra = put('seat_chair', 0, 0, -1.95); extra.visible = false; this.chairs.push(extra);
    for (const [x, z, r] of [[-0.98, -0.42, 0.3], [1.0, -0.5, 2.1]] as const) { const c = put('candles', x, TABLE_Y, z, r), f: number[] = []; this.deco.push({ g: c, f }); c.updateMatrixWorld(true); c.traverse((o) => { if (o.name.startsWith('flame_')) f.push(this.flamePos.length); if (o.name.startsWith('flame_')) this.flamePos.push({ p: o.getWorldPosition(new THREE.Vector3()), s: 0.05 }); }); }
    for (const g of [put('goblet', 1.02, TABLE_Y, 0.30, 0.4), put('goblet', -0.55, TABLE_Y, -1.12, 1)]) this.deco.push({ g, f: [] });
  }
  /** null: дуэль с Джестером. Иначе стулья занимают места игроков (углы вокруг стола), остальные убраны, свет накрывает всех сидящих */
  party(angles: number[] | null, clear = false) {
    this.jchair.visible = !angles; const own = [1, 2, 3, 5, 6, 7].map((i) => (i * Math.PI) / 4);
    this.chairs.forEach((c, i) => { const a = angles ? angles[i] : own[i] === undefined ? undefined : Math.PI - own[i]!; c.visible = a !== undefined; if (a !== undefined) { const r = angles ? 1.86 : 1.95; c.position.set(Math.sin(a) * r, 0, -Math.cos(a) * r); c.rotation.set(0, -a, 0); } });
    const m = new THREE.Matrix4(); for (const d of this.deco) { d.g.visible = !clear; for (const i of d.f) { const f = this.flamePos[i]!, s = clear ? 0.0001 : f.s; this.flames.setMatrixAt(i, m.makeScale(s, s, s).setPosition(f.p)); } } this.flames.instanceMatrix.needsUpdate = true;
    const wide = angles ? Math.max(0, ...angles.map(Math.abs)) : 0; this.light(angles ? [[0.75, 3.7, 1.15], [0, 1.05, -1.75 + Math.min(1.1, wide * 0.62)], 0.50 + Math.min(0.42, wide * 0.30), 1.45 + wide * 0.35] : null);
  }
  /** куда светит лицевой прожектор; null возвращает его на Джестера */
  light(o: [[number, number, number], [number, number, number], number, number] | null) { const F = this.faceAim; this.face.position.copy(o ? new THREE.Vector3(...o[0]) : F.p); this.face.target.position.copy(o ? new THREE.Vector3(...o[1]) : F.t); this.face.angle = o ? o[2] : F.a; F.k = o ? o[3] : 1; this.face.shadow.camera.updateProjectionMatrix(); }
  /** стулья под финальной сценой у трона */
  court(at: { p: THREE.Vector3; ry: number }[], jester: { p: THREE.Vector3; ry: number } | null) { this.chairs.forEach((c, i) => { const q = at[i]; c.visible = !!q; if (q) { c.position.copy(q.p); c.rotation.set(0, q.ry, 0); } }); this.jchair.visible = !!jester; if (jester) { this.jchair.position.copy(jester.p); this.jchair.rotation.set(0, jester.ry, 0); } }
  duel() { this.jchair.position.copy(JESTER_POS); this.jchair.rotation.set(0, 0, 0); this.party(null); }
  private lights() {
    const spot = (c: string, i: number, p: [number, number, number], t: [number, number, number], ang: number, pen: number, sh = 0) => { const l = new THREE.SpotLight(c, i, 0, ang, pen, 2); l.position.set(...p); l.target.position.set(...t); if (sh) { l.castShadow = true; l.shadow.mapSize.set(sh, sh); l.shadow.camera.near = 0.5; l.shadow.camera.far = 9; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.012; l.shadow.radius = 5; } this.scene.add(l, l.target); return l; };
    this.key = spot('#ffd09a', KEY, [0.35, 4.3, 0.5], [0, 0.78, 0.05], 0.56, 0.75, 2048);
    this.face = spot('#ffd2a0', FACE, [1.35, 3.0, 0.1], [0, 1.45, -2.95], 0.42, 0.8, 1024);
    this.rim = spot(by('#8a6cff', '#6fa8ff'), 60, [-2.1, 3.7, -4.7], [0, 1.5, -2.95], 0.5, 0.8); this.rim.distance = 4.6; // до стола не достаёт
    this.throne = spot('#ffb668', 70, [0, 5.6, -9.4], [0, 1.7, -13.6], 0.42, 0.85);
    this.candle = new THREE.PointLight('#ff9340', 0.9, 4, 2); this.candle.position.set(-0.98, 1.08, -0.42); const c2 = this.candle.clone(); c2.position.set(1.0, 1.08, -0.5); this.candle.userData.pair = c2; this.scene.add(this.candle, c2);
    const hand = spot('#ffdcb0', 5, [0.35, 2.35, 2.55], [0, 1.05, 1.45], 0.62, 0.9); hand.distance = 2.1; // лампа за плечом: освещает только карты в руке
    this.accent = new THREE.PointLight('#ff3020', 0, 5, 2); this.accent.position.set(0, 1.5, -0.2); this.scene.add(this.accent);
  }
  private atmosphere() {
    const geo = new THREE.PlaneGeometry(1, 1.9); geo.translate(0, 0.62, 0);
    const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: hallLight.time },
      vertexShader: `uniform float t; varying vec2 vUv; varying float seed; void main(){ vUv=uv; vec4 c=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float s=length(vec3(instanceMatrix[0].xyz)); seed=fract(c.x*3.7+c.z*7.3+c.y)*20.; vec3 f=normalize(cameraPosition-c.xyz); vec3 r=normalize(cross(vec3(0.,1.,0.),f)); vec3 u=normalize(mix(vec3(0.,1.,0.),cross(f,r),.55)); vec3 p=c.xyz+(r*position.x+u*position.y)*s; p.x+=sin(t*3.+seed)*s*.05*max(0.,position.y); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform float t; varying vec2 vUv; varying float seed; float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){ vec2 p=vUv*2.-1.; float y=vUv.y; float w=n(vec2(p.x*2.+seed,y*3.-t*3.2+seed))-.5; p.x+=w*.55*y*y; float width=.42*pow(max(0.,sin(3.1416*pow(y,.55))),.9)*(1.-y*.35)+.001; float d=abs(p.x)/width; float a=smoothstep(1.,.15,d)*smoothstep(0.,.08,y)*smoothstep(1.,.55,y); float core=smoothstep(.75,.0,d)*smoothstep(.75,.1,y); vec3 c=mix(vec3(1.,.28,.04),vec3(1.,.72,.28),core)+vec3(1.,.8,.5)*core*core*.8; float glow=exp(-dot(p*vec2(1.2,1.),p*vec2(1.2,1.))*3.)*.10; gl_FragColor=vec4(c*(a*3.2)+vec3(1.,.45,.12)*glow,1.); }` });
    this.flames = new THREE.InstancedMesh(geo, fm, this.flamePos.length); this.flames.frustumCulled = false; const m = new THREE.Matrix4(); this.flamePos.forEach((f, i) => this.flames.setMatrixAt(i, m.makeScale(f.s, f.s, f.s).setPosition(f.p))); this.scene.add(this.flames);
    // пыль в воздухе
    const N = 420, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 9; pos[i * 3 + 1] = 0.3 + Math.random() * 4.5; pos[i * 3 + 2] = 2.5 - Math.random() * 12; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: hallLight.time }, vertexShader: `uniform float t; varying float a; void main(){ vec3 p=position; float s=fract(p.x*17.3+p.z*5.1); p.x+=sin(t*.11+s*30.)*.5; p.y+=sin(t*.09+s*50.)*.35; p.z+=cos(t*.07+s*20.)*.4; vec4 v=modelViewMatrix*vec4(p,1.); a=(.3+.7*abs(sin(t*.5+s*40.)))*smoothstep(.6,2.,-v.z); gl_PointSize=(4.+5.*s)/max(1.,-v.z)*1.6; gl_Position=projectionMatrix*v; }`, fragmentShader: `varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(${by('1.,.8,.55', '1.,.86,.68')})*a*${by('.30', '.42')}*smoothstep(.5,.0,d),1.); }` })); this.dust.frustumCulled = false; this.scene.add(this.dust);
    if (XMAS) return; // за окнами метель, лучей нет
    // лучи из левых витражей
    const rm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: hallLight.time, k: hallLight.cool }, vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `uniform float t,k; varying vec2 vUv; void main(){ float x=vUv.x; float e=smoothstep(0.,.25,x)*smoothstep(1.,.75,x); float s=.65+.35*sin(x*26.+sin(t*.13)*2.)*sin(x*11.+t*.07); float f=pow(1.-vUv.y,1.4)*smoothstep(0.,.06,vUv.y); gl_FragColor=vec4(vec3(.55,.70,1.)*e*s*f*.075*k,1.); }` });
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) {
      const z = 7 - i * 8 - 0.0, o = new THREE.Vector3(-6.8, 5.4 - k * 1.1, z), d = new THREE.Vector3(1, -0.74, -0.3).normalize(), L = 7.2, w = 0.95, s = new THREE.Vector3(0, 0, 1), a = o.clone().addScaledVector(s, -w), b = o.clone().addScaledVector(s, w), c = a.clone().addScaledVector(d, L), e = b.clone().addScaledVector(d, L);
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([...a.toArray(), ...b.toArray(), ...c.toArray(), ...e.toArray()], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); q.setIndex([0, 1, 2, 1, 3, 2]); const r = new THREE.Mesh(q, rm); this.rays.push(r); this.scene.add(r);
    }
  }
  private post() {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: settings.quality === 'low' ? 0 : 4 }); this.composer = new EffectComposer(this.renderer, rt); this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.55, 1.0); this.composer.addPass(this.bloom);
    this.grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, fade: { value: 0 }, vign: { value: 1 }, t: { value: 0 } }, vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform float fade,vign,t; varying vec2 vUv; void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.08); c*=mix(vec3(.93,.96,1.06),vec3(1.03,1.,.95),smoothstep(0.,.5,l)); vec2 p=vUv-.5; c*=1.-vign*smoothstep(.25,.95,dot(p,p)*2.2)*.75; float g=fract(sin(dot(vUv*1000.+t,vec2(12.98,78.23)))*43758.5)-.5; c*=1.+g*.035; gl_FragColor=vec4(c*(1.-fade),1.); }` });
    this.composer.addPass(this.grade); this.composer.addPass(new OutputPass());
  }
  resize() {
    const w = innerWidth, h = innerHeight, q = settings.quality, pr = Math.min(devicePixelRatio, q === 'high' ? 2 : q === 'mid' ? 1.25 : 0.85) * (q === 'high' && w * h * devicePixelRatio ** 2 > 5e6 ? 0.75 : 1);
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h); this.composer.setPixelRatio(pr); this.composer.setSize(w, h); this.camera.aspect = w / h; this.camera.fov = w / h < 1.2 ? 66 : w / h < 1.5 ? 56 : 50; this.camera.updateProjectionMatrix();
    this.bloom.enabled = q !== 'low'; this.dust.visible = q !== 'low'; const sh = q === 'low' ? 1024 : 2048; if (this.key.shadow.mapSize.x !== sh) { this.key.shadow.mapSize.set(sh, sh); this.key.shadow.map?.dispose(); this.key.shadow.map = null; } this.face.castShadow = q !== 'low';
  }
  /** Световые состояния зала: обычная игра, суперигра, финал, коронация */
  mood(m: Mood, d = 1.6) {
    const T = { normal: [1, 1, 1, 1, 1, '#ffffff', 1], slot: [0.35, 0.42, 0.5, 0.75, 1.3, '#ffe2c8', 1.25], finale: [0.45, 0.72, 0.62, 0.95, 2.0, by('#ff9c84', '#ffc0a8'), 1.35], crown: [0.7, 1.7, 1.5, 1.35, 1.2, '#ffd890', 0.9] }[m] as [number, number, number, number, number, string, number];
    const a = { ...this.level }, c0 = hallLight.tint.value.clone(), c1 = new THREE.Color(T[5]); return tw.run(d, (k) => { this.level.cool = lerp(a.cool, T[0], k); this.level.warm = lerp(a.warm, T[1], k); this.level.key = lerp(a.key, T[2], k); this.level.face = lerp(a.face, T[3], k); this.level.rim = lerp(a.rim, T[4], k); this.level.vign = lerp(a.vign, T[6], k); hallLight.tint.value.lerpColors(c0, c1, k); }, ease.sine, 0, 'mood');
  }
  /** в меню ключевой свет уходит вбок: блик не бьёт в камеру, тени от карт длиннее */
  menuLight(on: boolean, d = 0.01) { const a = this.key.position.clone(), b = on ? new THREE.Vector3(0.95, 2.9, -2.5) : new THREE.Vector3(0.35, 4.3, 0.5), t = this.key.target.position, t0 = t.clone(), t1 = new THREE.Vector3(on ? 0.45 : 0, 0.78, 0.05); return tw.run(d, (k) => { this.key.position.lerpVectors(a, b, k); t.lerpVectors(t0, t1, k); }, ease.sine, 0, 'menuLight'); }
  /** отменённые на полпути твины не должны оставить экран тёмным */
  level0() { this.level.fade = this.level.fade > 0.98 ? 1 : 0; this.accent.intensity = 0; }
  fade(to: number, d = 0.8) { const a = this.level.fade; return tw.run(d, (k) => { this.level.fade = lerp(a, to, k); }, ease.sine, 0, 'fade'); }
  flash(color: string, power: number, d: number, pos = new THREE.Vector3(0, 1.4, -0.2)) { this.accent.color.set(color); this.accent.position.copy(pos); return tw.run(d, (k) => { this.accent.intensity = power * (1 - k) * Math.min(1, k * 12); }, ease.lin, 0, 'flash'); }
  render(dt: number) {
    this.shop?.update(dt); hallLight.time.value += dt; const t = hallLight.time.value, fl = 1 + 0.05 * Math.sin(t * 8.3) + 0.04 * Math.sin(t * 13.1 + 1), L = this.level;
    hallLight.cool.value = L.cool; hallLight.warm.value = L.warm; this.key.intensity = KEY * L.key * (0.985 + 0.015 * fl); this.face.intensity = FACE * L.face * this.faceAim.k; this.rim.intensity = 95 * L.rim; this.throne.intensity = 70 * L.warm; this.candle.intensity = 0.45 * fl * L.warm; (this.candle.userData.pair as THREE.PointLight).intensity = 0.45 * (2 - fl) * L.warm; for (const g of this.glass) g.emissiveIntensity = 1.5 * (0.25 + 0.75 * L.cool);
    this.grade.uniforms.fade!.value = L.fade; this.grade.uniforms.vign!.value = L.vign; this.grade.uniforms.t!.value = t % 10; this.composer.render(dt);
  }
}

