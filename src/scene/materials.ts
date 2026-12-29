import * as THREE from 'three';
/** Общие uniform-ы запечённого света: холодный (витражи) и тёплый (факелы и свечи) слои смешиваются в реальном времени. */
export const hallLight = { cool: { value: 1 }, warm: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) }, time: { value: 0 } };
const loader = new THREE.TextureLoader();
const cache = new Map<string, THREE.Texture>();
export let maxAniso = 8;
export const setAniso = (n: number) => { maxAniso = Math.min(8, n); };
export function tex(name: string, srgb = false): THREE.Texture {
  let t = cache.get(name);
  if (!t) { t = loader.load(`./textures/${name}.webp`, () => { ready.add(name); copies.get(name)?.forEach((c) => (c.needsUpdate = true)); }); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; cache.set(name, t); }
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
  else if (name === 's_steel') m = new THREE.MeshStandardMaterial({ color: '#a9b0ba', metalness: 0.9, roughness: 0.47, normalMap: tex('iron_n'), envMapIntensity: 1.6, normalScale: new THREE.Vector2(0.22, 0.22) });
  else if (name === 's_mail') m = new THREE.MeshStandardMaterial({ map: tex('s_mail', true), metalness: 0.6, roughness: 0.5, bumpMap: tex('s_mail'), bumpScale: 2 });
  else if (name.startsWith('s_face')) m = new THREE.MeshPhysicalMaterial({ map: tex(name, true), roughness: 0.52, clearcoat: 0.12, clearcoatRoughness: 0.5 });
  else if (name === 'j_mask') m = new THREE.MeshPhysicalMaterial({ map: tex('j_mask', true), roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.22 });
  else if (name.startsWith('glass_')) m = new THREE.MeshStandardMaterial({ map: tex(name, true), emissiveMap: tex(name, true), emissive: '#ffffff', emissiveIntensity: 1.5, roughness: 0.4, side: THREE.DoubleSide });
  else m = new THREE.MeshStandardMaterial({ map: tex(name, true), roughness: 0.88 });
  m.name = name;
  if (name === 'velvet' || name.startsWith('tap')) m.side = THREE.DoubleSide;
  if (baked) bake(m, baked);
  mats.set(key, m); return m;
}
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
    s.fragmentShader = 'uniform sampler2D uWarmMap; uniform float uCool, uWarm, uTime; uniform vec3 uTint;\n' + s.fragmentShader.replace('#include <lights_fragment_maps>', chunk);
  };
  m.defines = { ...m.defines, LM_COOL: LM_MAX.cool.toFixed(2), LM_WARM: LM_MAX.warm.toFixed(2) };
}
export const LM_MAX = { cool: 6, warm: 12 };
export const lightmaps = () => lm;
/** заменяет материалы, пришедшие из glTF, на наши общие */
export function dress(root: THREE.Object3D, baked?: 'arch' | 'decor', shadows = true) {
  root.traverse((o) => { const x = o as THREE.Mesh; if (!x.isMesh) return; x.material = material((x.material as THREE.Material).name, baked); x.castShadow = shadows; x.receiveShadow = true; });
}
