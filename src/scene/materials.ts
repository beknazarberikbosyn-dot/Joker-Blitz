import * as THREE from 'three';
import { XMAS } from '../edition';
import { grab, picture } from './loading';
/** Общие uniform-ы запечённого света: холодный (витражи) и тёплый (факелы и свечи) слои смешиваются в реальном времени. */
export const hallLight = { cool: { value: 1 }, warm: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) }, time: { value: 0 } };
const cache = new Map<string, THREE.Texture>();
/** рождественские версии общих текстур: имя то же, файл из textures/xmas */
const FESTIVE = new Set('velvet_c velvet_n velvet_r leather_c leather_n leather_r wood_c wood_n wood_r table_c table_n table_r carpet cards reel j_harl j_strp j_viol j_crim j_gold j_mask lm_cool_arch lm_cool_decor lm_warm_arch lm_warm_decor x_log_c x_log_n x_log_r x_floor_c x_floor_n x_floor_r x_roof_c x_roof_n x_roof_r x_fir x_ginger x_candy x_knit x_fur x_wrap x_list x_scarf x_tights s_face_santa s_face_elf s_face_deer s_face_grump s_face_krampus s_face_bear'.split(' '));
export let maxAniso = 8;
export const setAniso = (n: number) => { maxAniso = Math.min(8, n); };
export function tex(name: string, srgb = false): THREE.Texture {
  let t = cache.get(name);
  if (!t) { const own = (t = new THREE.Texture()); void grab(`./textures/${XMAS && FESTIVE.has(name) ? 'xmas/' : ''}${name}.webp`, picture, true).then((i) => { own.image = i; own.needsUpdate = true; ready.add(name); copies.get(name)?.forEach((c) => (c.needsUpdate = true)); }); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; cache.set(name, t); }
  return t;
}
const ready = new Set<string>(), copies = new Map<string, THREE.Texture[]>();
/** копия с собственным повтором и сдвигом; картинка в видеопамяти общая */
export function texCopy(name: string, srgb = false): THREE.Texture { const t = tex(name, srgb).clone(); if (ready.has(name)) t.needsUpdate = true; else copies.set(name, [...(copies.get(name) ?? []), t]); return t; }
const PLAIN: Record<string, THREE.MeshPhysicalMaterialParameters> = {
  wax: { color: '#e8d2a4', roughness: 0.5, emissive: '#ff8a30', emissiveIntensity: 0.22 }, black: { color: '#0d090a', roughness: 0.2 }, white: { color: '#efe9dc', roughness: 0.25 }, dark: { color: '#050404', roughness: 0.8 },
  gem_r: { color: '#a00818', roughness: 0.05, emissive: '#50000a', emissiveIntensity: 0.6 }, gem_b: { color: '#1428a0', roughness: 0.05, emissive: '#040a44', emissiveIntensity: 0.6 }, gem_g: { color: '#0a7a40', roughness: 0.05, emissive: '#02331a', emissiveIntensity: 0.6 },
  btn: { color: '#a80d16', roughness: 0.25 }, j_skin: { color: '#e2bfa8', roughness: 0.52 }, j_nail: { color: '#140a10', roughness: 0.15 }, j_eye: { color: '#080405', roughness: 0.05 }, j_iris: { color: '#d98a1c', roughness: 0.3, emissive: '#ff9a20', emissiveIntensity: 0.9 },
};
const PBR: Record<string, { n?: number; env?: number }> = { stone: { n: 1 }, plain: { n: 0.9 }, floor: { n: 0.6 }, wood: { n: 0.7 }, velvet: { n: 0.8 }, gold: { n: 0.55, env: 1.25 }, iron: { n: 0.8 }, leather: { n: 0.9 }, table: { n: 0.3 } };
const CLOTH: Record<string, [number, number, number]> = { j_harl: [0.62, 9, 0.35], j_strp: [0.58, 9, 0.35], j_viol: [0.6, 16, 0.4], j_crim: [0.6, 16, 0.4], j_gold: [0.42, 12, 0.3] };
/** Скины игроков. Одноцветные ткани используют общее плетение, волосы и сталь: оттенок поверх общей текстуры. */
const TINT: Record<string, [string, number]> = { s_grey: ['#3a3d46', 0.8], s_black: ['#25232c', 0.85], s_linen: ['#e2dac8', 0.85], s_brown: ['#50301b', 0.85], s_red: ['#9c1420', 0.7], s_maroon: ['#6e1c20', 0.8], s_pink: ['#a81a66', 0.7], s_ochre: ['#a8641f', 0.8], s_rope: ['#b98540', 0.9], s_feather: ['#b01622', 0.8] };
const HAIR: Record<string, string> = { s_hair_red: '#c2401c', s_hair_gold: '#f2bd4a', s_hair_white: '#f2eee6', s_hair_brown: '#7a3d1e' };
Object.assign(PLAIN, { s_skin: { color: '#dfa684', roughness: 0.55 }, s_skin_q: { color: '#efc4a6', roughness: 0.5 }, s_skin_x: { color: '#cf9673', roughness: 0.55 }, s_nail: { color: '#e8b8a0', roughness: 0.35 }, s_nail_r: { color: '#a01824', roughness: 0.15 }, s_mouth: { color: '#1c0606', roughness: 0.7 }, s_lash: { color: '#1a0d0a', roughness: 0.5 },
  s_iris_b: { color: '#2f86b8', roughness: 0.12, emissive: '#1a5f90', emissiveIntensity: 0.35 }, s_iris_n: { color: '#7a4a1e', roughness: 0.12, emissive: '#5a3010', emissiveIntensity: 0.3 }, s_iris_r: { color: '#ff2a18', roughness: 0.3, emissive: '#ff2010', emissiveIntensity: 1.6 } });
Object.assign(CLOTH, { s_blue: [0.6, 14, 0.4], s_cream: [0.62, 14, 0.4], s_ermine: [0.95, 10, 0.5] });
// ---- рождественская редакция
Object.assign(PBR, { x_log: { n: 1 }, x_floor: { n: 0.7 }, x_roof: { n: 0.9 } });
const flat = (list: Record<string, [string, number, number?]>) => { for (const k in list) { const [color, roughness, metalness = 0] = list[k]!; PLAIN[k] = { color, roughness, metalness }; } };
flat({ x_white: ['#f4f6f8', 0.75], x_red: ['#a81420', 0.55], x_green: ['#14603c', 0.55], x_skin: ['#e8b48e', 0.6], x_blush: ['#d9604c', 0.6], x_choc: ['#3a1c0e', 0.4], x_icing: ['#fbf8f2', 0.45], x_berry: ['#c0121e', 0.2], x_brown: ['#6b3f22', 0.8], x_tan: ['#b98a5a', 0.85], x_sack: ['#8a5f38', 0.95], x_ribbon: ['#c8a040', 0.35, 0.5], x_sugar: ['#ffffff', 0.6], x_pink: ['#ef7f9c', 0.4], x_mint: ['#5fbf94', 0.4], x_cocoa: ['#4a2412', 0.25], x_stone: ['#8d8578', 0.9], x_ash: ['#1a1512', 0.95], x_glove: ['#f0eee8', 0.85],
  x_orn_r: ['#b80f1c', 0.16, 0.55], x_orn_g: ['#d79a30', 0.18, 0.8], x_orn_b: ['#1f5fa0', 0.16, 0.55], x_orn_e: ['#14703f', 0.16, 0.55], s_snow: ['#f1f7fc', 0.82], s_bark: ['#4a2f1d', 0.9], s_carrot: ['#e0691c', 0.6], s_horn: ['#8b8680', 0.45], s_antler: ['#b98c5a', 0.6], s_tongue: ['#d4486a', 0.3], s_cigar: ['#5b3118', 0.8], s_ash: ['#9a958f', 0.9], s_skin_k: ['#8d6f5c', 0.6], s_skin_d: ['#6f4629', 0.7], s_skin_g: ['#57377a', 0.6], s_nose: ['#0d0a0b', 0.12], s_nose_g: ['#8a3d78', 0.35], s_hat: ['#8a4a22', 0.8], s_ice: ['#8fc3e0', 0.6], s_blush: ['#d98a86', 0.7], s_hoof: ['#2b211b', 0.4], s_pad: ['#2d2527', 0.8], s_claw: ['#1e1917', 0.35], s_coal: ['#17161b', 0.8], s_eye_d: ['#2c1509', 0.08] });
const glow = (list: Record<string, [string, number]>) => { for (const k in list) { const [c, i] = list[k]!; PLAIN[k] = { color: c, roughness: 0.4, emissive: c, emissiveIntensity: i }; } };
glow({ x_glow: ['#ffc060', 1.6], x_bulb: ['#ffe0a0', 2.4], s_ember: ['#ff5a14', 2.6], s_lamp_r: ['#ff3a2a', 1.5], s_lamp_y: ['#ffb63a', 1.5], s_lamp_g: ['#3fdc68', 1.2], s_lamp_b: ['#4a96ff', 1.6], s_iris_g: ['#2f8f6a', 0.3], s_iris_y: ['#e8b020', 0.7] });
TINT.s_green = ['#1d6b35', 0.8];
/** мех: общая текстура с оттенком */
const FUR: Record<string, string> = { x_fur: '#ffffff', f_white: '#f6f6f4', f_brown: '#8a5a36', f_cream: '#efe2ca', f_black: '#1d1918', f_plum: '#6b459a', f_lilac: '#b598dc' };
if (XMAS) HAIR.s_hair_white = '#ffffff';
const mats = new Map<string, THREE.Material>();
let lm: { cool: THREE.Texture; warm: THREE.Texture } | null = null;

/** Материал по имени из Blender. baked: 'arch' | 'decor' добавляет карту света. */
export function material(name: string, baked?: 'arch' | 'decor'): THREE.Material {
  const key = name + (baked ?? ''); const have = mats.get(key); if (have) return have;
  let m: THREE.MeshStandardMaterial;
  if (PLAIN[name]) m = new THREE.MeshStandardMaterial(PLAIN[name] as THREE.MeshStandardMaterialParameters);
  else if (PBR[name]) { const p = PBR[name]!, r = tex(name + '_r'); m = new THREE.MeshStandardMaterial({ map: tex(name + '_c', true), normalMap: tex(name + '_n'), roughnessMap: r, metalnessMap: r, roughness: 1, metalness: 1, envMapIntensity: p.env ?? 1 }); m.normalScale.setScalar(p.n ?? 1); if (name === 'table') m.roughness = 1.35; }
  else if (CLOTH[name]) { const [r, rep, n] = CLOTH[name]!; const nt = texCopy('fabric_n'); nt.repeat.set(rep, rep); m = new THREE.MeshPhysicalMaterial({ map: tex(name, true), normalMap: nt, roughness: r, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color(name === 'j_viol' ? '#6a50b0' : '#80504a') }); m.normalScale.setScalar(n); }
  else if (TINT[name]) { const [c, r] = TINT[name]!, nt = texCopy('fabric_n'); nt.repeat.set(5, 5); m = new THREE.MeshPhysicalMaterial({ color: c, normalMap: nt, roughness: r, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color(c).lerp(new THREE.Color('#fff'), 0.25) }); m.normalScale.setScalar(0.45); }
  else if (HAIR[name]) { const t = tex('s_hair', true); m = new THREE.MeshPhysicalMaterial({ map: t, color: HAIR[name], roughness: 0.5, sheen: 0.35, sheenColor: new THREE.Color(HAIR[name]), bumpMap: tex('s_hair'), bumpScale: 1.5 }); }
  else if (FUR[name]) { const c = new THREE.Color(FUR[name]); m = new THREE.MeshPhysicalMaterial({ map: tex('x_fur', true), color: c, roughness: 0.95, bumpMap: tex('x_fur'), bumpScale: 1.3, sheen: 0.35, sheenRoughness: 0.6, sheenColor: c.clone().lerp(new THREE.Color('#fff'), 0.12) }); }
  else if (name === 'x_fir') m = new THREE.MeshStandardMaterial({ map: tex(name, true), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 });
  else if (name === 'x_wrap') m = new THREE.MeshPhysicalMaterial({ map: tex(name, true), roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  else if (name === 'glass_snow') return keep(key, blizzard()); else if (name === 'x_bulb_set') return keep(key, bulbs()); else if (name === 'x_belt') m = belt();
  else if (name === 's_steel') m = new THREE.MeshStandardMaterial({ color: '#a9b0ba', metalness: 0.9, roughness: 0.47, normalMap: tex('iron_n'), envMapIntensity: 1.6, normalScale: new THREE.Vector2(0.22, 0.22) });
  else if (name === 's_mail') m = new THREE.MeshStandardMaterial({ map: tex('s_mail', true), metalness: 0.6, roughness: 0.5, bumpMap: tex('s_mail'), bumpScale: 2 });
  else if (name === 's_face_deer' || name === 's_face_bear') { const f = texCopy('x_fur'); f.repeat.set(2, 2); m = new THREE.MeshPhysicalMaterial({ map: tex(name, true), roughness: 0.95, bumpMap: f, bumpScale: 1.3, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color('#fff') }); m.name = name; } // морда в той же шерсти, что и тело
  else if (name.startsWith('s_face')) m = new THREE.MeshPhysicalMaterial({ map: tex(name, true), roughness: 0.52, clearcoat: 0.12, clearcoatRoughness: 0.5 });
  else if (name === 'j_mask') m = new THREE.MeshPhysicalMaterial({ map: tex('j_mask', true), roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.22 });
  else if (name.startsWith('glass_')) m = new THREE.MeshStandardMaterial({ map: tex(name, true), emissiveMap: tex(name, true), emissive: '#ffffff', emissiveIntensity: 1.5, roughness: 0.4, side: THREE.DoubleSide });
  else m = new THREE.MeshStandardMaterial({ map: tex(name, true), roughness: 0.88 });
  m.name = name;
  if (name === 'velvet' || name.startsWith('tap')) m.side = THREE.DoubleSide;
  if (name === 'table') { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -4; } // крышка обода лежит ровно в плоскости столешницы и просвечивала пятнами
  if (baked) bake(m, baked);
  mats.set(key, m); return m;
}
const keep = (key: string, m: THREE.Material) => { mats.set(key, m); return m; };
/** Метель за окном. UV заданы в метрах, поэтому хлопья одного размера во всех окнах. */
const blizzard = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: hallLight.time, k: hallLight.cool }, vertexShader: `varying vec2 q; varying vec3 e; void main(){ q=uv; vec4 w=modelMatrix*vec4(position,1.); e=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform float t,k; varying vec2 q; varying vec3 e; float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){ vec3 d=normalize(e); float side=abs(d.x)>abs(d.z)?d.z:d.x; float up=d.y; vec3 c=mix(vec3(.30,.42,.66),vec3(.07,.12,.27),smoothstep(-.05,.55,up)); float hill=.015+.05*n(vec2(side*5.,1.))+.02*n(vec2(side*17.,4.)); c=mix(c,vec3(.44,.55,.76),smoothstep(hill+.012,hill-.012,up)*.85); float tr=n(vec2(side*46.,9.)); c=mix(c,vec3(.05,.09,.15),smoothstep(.02,-.02,up-hill-.09*tr*tr)*smoothstep(-.02,.02,up-hill+.015)*.8);
      c+=vec3(.26,.32,.44)*(.35+.65*n(vec2(q.x*.7-t*.9,q.y*.6+t*.25)))*n(vec2(q.x*2.3-t*2.2,q.y*1.7+t*.5));
      for(int i=0;i<5;i++){ float f=float(i),s=5.+f*4.2; vec2 p=q*s; float gust=.7+.3*sin(t*.37+f); p.x+=t*(2.6+f*1.1)*gust+sin(t*.8+q.y*2.+f*2.)*.35; p.y+=t*(2.4+f*1.3); vec2 g=floor(p); float r=h(g+f*17.); vec2 o=fract(p)-.5-.36*vec2(r-.5,h(g.yx+f*5.)-.5)*2.; o.x-=o.y*.45; float z=.055+.10*r; c+=vec3(.85,.92,1.)*smoothstep(z,z*.25,length(o*vec2(1.,.78)))*step(.38,r)*(1.-f*.13); }
      gl_FragColor=vec4(c*(.35+.65*k)*1.15,1.); }` });
/** Гирлянды: uv.x это цвет лампочки, uv.y сдвиг мигания. */
const bulbs = () => new THREE.ShaderMaterial({ uniforms: { t: hallLight.time, k: hallLight.warm }, vertexShader: `varying vec2 q; varying float f; void main(){ q=uv; vec3 n=normalize(normalMatrix*normal); vec4 v=modelViewMatrix*vec4(position,1.); f=max(0.,dot(n,normalize(-v.xyz))); gl_Position=projectionMatrix*v; }`,
  fragmentShader: `uniform float t,k; varying vec2 q; varying float f; void main(){ int i=int(q.x*5.); vec3 c=i==0?vec3(1.,.72,.34):i==1?vec3(1.,.13,.08):i==2?vec3(.16,.95,.28):i==3?vec3(.18,.42,1.):vec3(1.,.55,.10); float w=.55+.45*sin(t*1.7+q.y*6.283)*sin(t*.61+q.y*17.); w=mix(.35,1.,smoothstep(.15,.7,w)); gl_FragColor=vec4((c*(1.1+1.5*f)+vec3(.55)*f*f*f)*w*(.45+.55*min(k,1.6))*1.25,1.); }` });
let strip: THREE.Texture | null = null;
/** лента конвейера: сдвигается текстурой */
function belt() { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d')!; g.fillStyle = '#2b2624'; g.fillRect(0, 0, 64, 128); g.fillStyle = '#1b1716'; for (let y = 0; y < 128; y += 16) g.fillRect(0, y, 64, 3); g.fillStyle = '#b3202c'; g.fillRect(3, 0, 4, 128); g.fillRect(57, 0, 4, 128); strip = new THREE.CanvasTexture(c); strip.colorSpace = THREE.SRGBColorSpace; strip.wrapS = strip.wrapT = THREE.RepeatWrapping; strip.anisotropy = maxAniso; return new THREE.MeshStandardMaterial({ map: strip, roughness: 0.75 }); }
export const rollBelt = (v: number) => { if (strip) strip.offset.y = v % 1; };
function bake(m: THREE.MeshStandardMaterial, set: 'arch' | 'decor') {
  const cool = tex(`lm_cool_${set}`), warm = tex(`lm_warm_${set}`); for (const t of [cool, warm]) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.channel = 1; t.anisotropy = 1; }
  lm = { cool, warm }; m.lightMap = cool; m.lightMapIntensity = 1; m.envMapIntensity = 0.55;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uWarmMap: { value: warm }, uCool: hallLight.cool, uWarm: hallLight.warm, uTint: hallLight.tint, uTime: hallLight.time });
    // текстуры света хранятся как sqrt(L / LM_MAX); IBL-рассеянный свет здесь не нужен, он уже в запечке
    const chunk = THREE.ShaderChunk.lights_fragment_maps.replace(/vec4 lightMapTexel[\s\S]*?irradiance \+= lightMapIrradiance;/, `
      vec3 lc = texture2D( lightMap, vLightMapUv ).rgb, lw = texture2D( uWarmMap, vLightMapUv ).rgb;
      float fl = 1.0 + .05 * sin( uTime * 9.1 + vLightMapUv.x * 40.0 ) + .045 * sin( uTime * 14.7 + vLightMapUv.y * 55.0 );
      irradiance += ( lc * lc * LM_COOL * uCool + lw * lw * LM_WARM * uWarm * fl ) * uTint * PI;`).replace('irradiance += getIBLIrradiance( geometryNormal );', '');
    s.fragmentShader = 'uniform sampler2D uWarmMap; uniform float uCool, uWarm, uTime; uniform vec3 uTint;\n' + s.fragmentShader.replace('#include <lights_fragment_maps>', chunk).replace('#include <opaque_fragment>', `outgoingLight = clamp( outgoingLight, vec3( 0.0 ), vec3( 300.0 ) ); if ( ! ( dot( outgoingLight, vec3( 1.0 ) ) >= 0.0 ) ) outgoingLight = vec3( 0.0 );\n#include <opaque_fragment>`); // одна вырожденная грань с NaN испортила бы карту окружения и свечение целиком
  };
  m.defines = { ...m.defines, LM_COOL: LM_MAX.cool.toFixed(2), LM_WARM: LM_MAX.warm.toFixed(2) };
}
export const LM_MAX = { cool: 6, warm: 12 };
export const lightmaps = () => lm;
/** заменяет материалы, пришедшие из glTF, на наши общие */
export function dress(root: THREE.Object3D, baked?: 'arch' | 'decor', shadows = true) {
  root.traverse((o) => { const x = o as THREE.Mesh; if (!x.isMesh) return; x.material = material((x.material as THREE.Material).name, baked); x.castShadow = shadows; x.receiveShadow = true; });
}
