"""The Jester: rigged, skinned, animated. usage: jester.py [preview.png [clip frame]]
Modelled in his seated, cross-legged signature pose (the rest pose). Faces -Y; origin = floor under the chair."""
from common import *
from skimage import measure
V = Vector
BASE.update({'j_skin': ('e3bfa6', .5, 0), 'j_nail': ('140a10', .18, 0), 'j_eye': ('0a0506', .08, 0), 'j_iris': ('d98a1c', .2, 0)})
def cmat(n, r=.7):
    m = mat(n)
    if n.startswith('j_') and n not in BASE: b = next(k for k in m.node_tree.nodes if k.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = r
    return m
for_mats = [('j_harl', .62), ('j_strp', .6), ('j_viol', .62), ('j_crim', .62), ('j_gold', .42), ('j_mask', .28)]
# ------------------------------------------------------------------ skeleton (armature space = world)
J = {'root': ((0, .02, .50), (0, .02, .60), None), 'hips': ((0, .03, .64), (0, .035, .76), 'root'), 'spine': ((0, .035, .76), (0, .045, .93), 'hips'), 'chest': ((0, .045, .93), (0, .045, 1.16), 'spine'),
     'neck': ((0, .045, 1.16), (0, .02, 1.27), 'chest'), 'head': ((0, .02, 1.27), (0, .02, 1.48), 'neck'), 'eye_R': ((-.033, -.085, 1.388), (-.033, -.115, 1.388), 'head'), 'eye_L': ((.033, -.085, 1.388), (.033, -.115, 1.388), 'head')}
ARM = {'R': [(-.045, .045, 1.13), (-.175, .055, 1.105), (-.385, -.03, .905), (-.555, -.175, 1.085)]}
ARM['L'] = [(-x, y, z) for x, y, z in ARM['R']]
HANDF = {'R': V((-.80, -.52, .28)).normalized(), 'L': V((.80, -.52, .28)).normalized()}; HANDP = {'R': V((.25, .05, .97)), 'L': V((-.25, .05, .97))}
for s in 'RL':
    a = ARM[s]; J[f'clav_{s}'] = (a[0], a[1], 'chest'); J[f'uarm_{s}'] = (a[1], a[2], f'clav_{s}'); J[f'farm_{s}'] = (a[2], a[3], f'uarm_{s}'); J[f'hand_{s}'] = (a[3], tuple(V(a[3]) + HANDF[s] * .09), f'farm_{s}')
LEG = {'R': [(-.10, .0, .655), (.035, -.40, .845), (.455, -.50, .675), (.63, -.575, .555)], 'L': [(.10, .0, .645), (.165, -.42, .615), (.150, -.455, .115), (.165, -.60, .045)]}
for s in 'RL': l = LEG[s]; J[f'thigh_{s}'] = (l[0], l[1], 'hips'); J[f'shin_{s}'] = (l[1], l[2], f'thigh_{s}'); J[f'foot_{s}'] = (l[2], l[3], f'shin_{s}')
HORN = {'R': [(-.030, .035, 1.425), (-.105, .040, 1.530), (-.205, .030, 1.560), (-.290, .010, 1.480), (-.325, -.010, 1.360)]}; HORN['L'] = [(-x, y, z) for x, y, z in HORN['R']]
for s in 'RL':
    for i in range(3): J[f'horn_{s}{i}'] = (HORN[s][i + 1 if i else 1], HORN[s][i + 2], 'head' if i == 0 else f'horn_{s}{i - 1}')
NP = 9
def petal_path(i):
    a = 2 * pi * i / NP; dx, dy = sin(a), -cos(a); fr = max(0, -dy); bk = max(0, dy); side = abs(dx)
    pts = [(.050, 1.215), (.105, 1.232 + .01 * bk), (.175, 1.205 - .035 * fr + .05 * bk), (.245, 1.135 - .075 * fr + .10 * bk + .025 * side), (.300 + .03 * side, 1.055 - .12 * fr + .20 * bk + .055 * side)]
    ey = .80 + .1 * fr
    return [V((dx * r * (1.0 if bk == 0 else 1), .025 + dy * r * ey - (.030 * fr if r > .1 else 0), z)) for r, z in pts], a
for i in range(NP): p, _ = petal_path(i); J[f'petal_{i}'] = (tuple(p[1]), tuple(p[4]), 'chest')
# hand canonical: +X fingers, +Z palm normal, right hand thumb at -Y
FI = {'index': ((.094, -.029, 0), (.046, .028, .022), -.07), 'middle': ((.098, -.009, .002), (.051, .032, .023), -.01), 'ring': ((.092, .011, .001), (.047, .030, .022), .06), 'pinky': ((.083, .029, -.002), (.037, .022, .019), .15), 'thumb': ((.026, -.026, .004), (.046, .035, .027), None)}
RAD = {'index': (.0092, .0082, .0074, .0060), 'middle': (.0094, .0084, .0076, .0061), 'ring': (.0090, .0080, .0072, .0058), 'pinky': (.0080, .0070, .0062, .0051), 'thumb': (.0135, .0108, .0098, .0078)}
def finger_pts(k):
    b, L, yaw = FI[k]; p = [V(b)]; 
    if k == 'thumb': d = V((.60, -.72, .30)).normalized(); ax = V((.55, .55, .3)).normalized(); 
    else: d = V((cos(yaw), sin(yaw), .10)).normalized()
    for i, l in enumerate(L):
        if i:
            if k == 'thumb': d = (d + V((.22, .12, .10))).normalized()
            else: a = (.20, .16)[i - 1] + (.05 if k in ('ring', 'pinky') else 0); h = math.hypot(d.x, d.y); e = math.atan2(d.z, h) + a; d = V((d.x / h * cos(e), d.y / h * cos(e), sin(e)))
        p.append(p[-1] + d * l)
    return p
def handM(s):
    f = HANDF[s]; p = HANDP[s]; p = (p - f * p.dot(f)).normalized(); y = p.cross(f); m = Matrix((f, y, p)).transposed().to_4x4(); m.translation = V(ARM[s][3])
    if s == 'L': m = m @ Matrix.Diagonal((1, -1, 1, 1))
    return m
for s in 'RL':
    M = handM(s)
    for k in FI:
        P = [M @ q for q in finger_pts(k)]
        for i in range(3): J[f'{k}{i}_{s}'] = (tuple(P[i]), tuple(P[i + 1]), f'hand_{s}' if i == 0 else f'{k}{i - 1}_{s}')
# ------------------------------------------------------------------ helpers
parts = []
def segd(p, a, b): a, b = V(a), V(b); ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (p - a - ab * t).length
def skin(o, bones, sigma=.02, fn=None):
    """soft nearest-bone weights limited to the listed bones"""
    for b in J: o.vertex_groups.new(name=b)
    acc = {b: {} for b in J}
    for v in o.data.vertices:
        if fn: w = fn(v.co, v.index)
        elif len(bones) == 1: w = {bones[0]: 1}
        else:
            d = {b: segd(v.co, J[b][0], J[b][1]) for b in bones}; m = min(d.values()); w = {b: math.exp(-((x - m) / sigma) ** 1.0) for b, x in d.items()}; w = dict(sorted(w.items(), key=lambda k: -k[1])[:4]); t = sum(w.values()); w = {b: x / t for b, x in w.items() if x / t > .01}
        for b, x in w.items(): o.vertex_groups[b].add([v.index], x, 'REPLACE')
    parts.append(o); return o
def subdiv(o, n=1): m = o.modifiers.new('s', 'SUBSURF'); m.levels = n; m.render_levels = n; m.uv_smooth = 'PRESERVE_BOUNDARIES'; apply(o); return o
def limb(name, path, radii, material, rep=4, vrep=None, n=20, sub=10, half=None, caps=(True, True), wr=0.0, ov=(1, 1)):
    """tube through joints; UV: u=rep columns, v proportional"""
    P = bez(path, sub); P, T, N, B = frames(P); K = len(P); rs = np.interp(np.linspace(0, 1, K), np.linspace(0, 1, len(radii)), radii); rings = []; r_ = np.random.default_rng(len(name))
    ph = r_.uniform(0, 6, 4)
    for k, p in enumerate(P):
        t = k / (K - 1); row = []
        for i in range(n): a = 2 * pi * i / n; r = rs[k] * (1 + wr * (sin(t * 46 + ph[0] + 2 * sin(a + ph[1])) * .5 + .5 * sin(t * 29 + a * 2 + ph[2]))); row.append(p + (N[k] * cos(a) * ov[0] + B[k] * sin(a) * ov[1]) * r)
        rings.append(row)
    o = loft(name, rings, material, caps=caps, uv01=True); L = sum((P[k + 1] - P[k]).length for k in range(K - 1)); vr = vrep or max(1, round(L / (2 * pi * np.mean(rs) / rep * 1.45)))
    for l in o.data.uv_layers[0].data: l.uv = (l.uv.x * rep, l.uv.y * vr)
    cmat(material); return o
def bell(c, r, bone, d=(0, 0, -1)):
    o = [sphere('b', (0, 0, 0), r, 'gold', 14, 10), box('b', (0, 0, -r * .60), (r * 1.50, r * .20, r * .72), 'dark'), sphere('b', (0, 0, -r * .42), r * .22, 'dark', 8, 6)]
    import props; o.append(props.ring_tube('b', (0, 0, 0), r * .98, r * .09, 'gold', 20, 6)); o.append(props.ring_tube('b', (0, 0, r * 1.12), r * .24, r * .08, 'gold', 12, 6, 'y')); b = join(o, 'bell'); q = V((0, 0, -1)).rotation_difference(V(d).normalized()); tf(b, m=Matrix.Translation(c) @ q.to_matrix().to_4x4()); return skin(b, [bone])
def leaf(name, path, width, material, normal_up=None, puff=.02, bones=None, nu=9, nv=16, fn=None, uvs=(2, 2), wave=0):
    P = bez(path, nv // (len(path) - 1)); P, T, N, B = frames(P); K = len(P); vs, uv, f = [], [], []
    for k, p in enumerate(P):
        t = k / (K - 1); w = width(t); c = V((0, .03, p.z)); out = (normal_up(p) if normal_up else V((0, 0, 1))); side = T[k].cross(out).normalized(); up = side.cross(T[k]).normalized()
        for i in range(nu): u = i / (nu - 1) * 2 - 1; h = puff * (1 - u * u) * sin(pi * min(1, t * 1.02)) ** .6 + (.004 * sin(u * 9 + t * 7) * wave); vs.append(p + side * (u * w) + up * (h - abs(u) ** 2 * w * .25)); uv.append(((u * w * 4 + .5) * uvs[0], t * uvs[1]))
    for k in range(K - 1):
        for i in range(nu - 1): a = k * nu + i; f.append([a, a + 1, a + nu + 1, a + nu])
    o = obj(name, vs, f, material, uv); cmat(material); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .007; m.offset = -1; m.use_even_offset = False; apply(o)
    e = [vs[k * nu] for k in range(K)] + [vs[k * nu + nu - 1] for k in range(K - 2, -1, -1)]; tr = tube('t', e, .0032, 'gold', 6, None, 3, 3)
    o = join([o, tr], name); return skin(o, bones, .02, fn)
# ------------------------------------------------------------------ hands
def hand(s, skin_m='j_skin', nail_m='j_nail', glove=None):
    """glove: (material, reach) covers the hand from the wrist up to reach (canonical metres)"""
    M = handM(s); h = .0021; lo, hi = np.array([-.062, -.105, -.03]), np.array([.215, .060, .075]); g = [np.arange(lo[i], hi[i], h) for i in range(3)]; X = np.stack(np.meshgrid(*g, indexing='ij'), -1).astype(np.float32)
    def cone(a, b, ra, rb): a, b = np.array(a, np.float32), np.array(b, np.float32); ab = b - a; t = np.clip(((X - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(X - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
    smin = lambda a, b, k: (lambda q: np.minimum(a, b) - q * q * k * .25)(np.clip(k - np.abs(a - b), 0, None) / k)
    palm = None
    for k in ('index', 'middle', 'ring', 'pinky'): b = FI[k][0]; c = cone((.012, b[1] * .52, -.001), (b[0] - .006, b[1], b[2] - .001), .0150, .0118); palm = c if palm is None else smin(palm, c, .012)
    palm = smin(palm, cone((.012, -.017, .007), (.048, -.036, .009), .016, .0135), .014); palm = smin(palm, cone((.015, .018, .006), (.055, .028, .006), .0135, .0105), .014); palm = smin(palm, cone((-.07, 0, 0), (.008, 0, 0), .0215, .0205), .018)
    palm = np.maximum(palm, -(np.sqrt(((X[..., 0] - .058) / .032) ** 2 + ((X[..., 1] + .001) / .020) ** 2 + ((X[..., 2] - .026) / .014) ** 2) - 1) * .012)
    fs = None
    for k in FI:
        P = finger_pts(k); r = RAD[k]; c = None
        for i in range(3): q = cone(P[i], P[i + 1], r[i], r[i + 1]); c = q if c is None else smin(c, q, .003)
        for i in (1, 2): c = smin(c, np.linalg.norm(X - np.array(P[i], np.float32) + np.array([0, 0, .0016]), axis=-1) - r[i] * 1.01, .004)
        fs = c if fs is None else np.minimum(fs, c)
    d = smin(palm, fs, .0085); vs, fc, _, _ = measure.marching_cubes(d, 0, spacing=(h,) * 3); vs = vs + lo; vs = [M @ V(v) for v in vs.tolist()]; fc = fc.tolist() if s == 'R' else fc[:, ::-1].tolist()
    o = obj('hand', vs, fc, skin_m, [(v.x * 5, v.z * 5) for v in vs])
    if sum((p.center - V(M @ V((.05, 0, 0)))).dot(p.normal) for p in o.data.polygons) < 0: o.data.flip_normals()
    m = o.modifiers.new('sm', 'SMOOTH'); m.factor = .5; m.iterations = 4; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .16; apply(o)
    for p in o.data.polygons: p.use_smooth = True
    MI = M.inverted()
    if glove:
        o.data.materials.append(cmat(glove[0]))
        for p in o.data.polygons: q = MI @ p.center; p.material_index = 1 if q.x < glove[1] and not (q.y < -.045 and q.x > .058) else 0
    FP = {k: finger_pts(k) for k in FI}
    def fn(co, i):
        q = MI @ co; best = {}
        for k in FI:
            for j in range(3): best[f'{k}{j}_{s}'] = segd(q, FP[k][j], FP[k][j + 1]) - RAD[k][j] * .8
        mb = min(best, key=best.get); fam = mb[:-3]; w = {b: math.exp(-max(0, x - best[mb]) / .0035) for b, x in best.items() if b.startswith(fam)}
        base = FP[fam][0]; ax = (FP[fam][1] - base).normalized(); t = (q - base).dot(ax); k = 1 - min(1, max(0, (t + .004) / .018)) if fam != 'thumb' else 1 - min(1, max(0, (t - .004) / .026)); w = {b: x / sum(w.values()) * (1 - k) for b, x in w.items()}; w[f'hand_{s}'] = k; w = dict(sorted(w.items(), key=lambda a: -a[1])[:4]); t = sum(w.values()); return {b: x / t for b, x in w.items() if x > .01}
    skin(o, None, fn=fn)
    for k in FI:
        P = FP[k]; d = (P[3] - P[2]).normalized(); up = V((0, 0, 1)) if k != 'thumb' else V((-.35, -.35, .75)); up = (up - d * up.dot(d)).normalized(); c = P[3] - d * .0035 - up * RAD[k][3] * .72; sd = up.cross(d); n = sphere('n', (0, 0, 0), 1, nail_m, 10, 8); R = Matrix((d, sd, up)).transposed().to_4x4(); tf(n, m=M @ Matrix.Translation(c) @ R @ Matrix.Rotation(-.10, 4, 'Y') @ Matrix.Diagonal((.0092 if k != 'thumb' else .011, RAD[k][3] * .80, .0024, 1))); 
        if s == 'L': n.data.flip_normals()
        skin(n, [f'{k}2_{s}'])
# ------------------------------------------------------------------ mask
FC = V((0, -.040, 1.368)); FW, FH, FD = .082, .114, .078
def mouth_v(u): return -.50 + .62 * u * u
def mask_shape(key=None):
    nu, nv = 81, 101; vs = []; g = lambda x, c, s: math.exp(-((x - c) / s) ** 2)
    for j in range(nv):
        v = j / (nv - 1) * 2 - 1
        for i in range(nu):
            u = i / (nu - 1) * 2 - 1; au = abs(u); w = FW * (max(0, 1 - abs(v) ** 2.6) ** .5 * (.80 + .20 * v - .06 * v * v + .10 * g(v, -.05, .5))) ; x = u * w * .98 + u * .004; z = v * FH; y = FD * (max(0, 1 - au ** 2.3) ** .55) * (max(0, 1 - abs(v) ** 3.2) ** .5) * (.92 + .05 * v)
            nb = max(0, min(1, (.30 - v) / .62)); y += (.030 * nb ** 1.4 * g(u, 0, .085 + .07 * nb) * (1 if v > -.27 else math.exp(-((v + .27) / .055) ** 2))) + .010 * g(au, .11, .07) * g(v, -.21, .07) + .006 * g(u, 0, .10) * g(v, .28, .16)
            y += .007 * g(v, .43 + .06 * (1 - ((au - .44) / .33) ** 2), .10) * g(au, .40, .30); y += .013 * g(au, .60, .22) * g(v, -.12, .20); y += .012 * g(u, 0, .20) * g(v, -.86, .11); y -= .005 * g(au, .60 - .0, .08) * g(v, -.42, .16)
            ex = (au - .42) / .205; ev = v - .155 - .045 * ex; e = 0
            if abs(ex) < 1.25: up = .165 * max(0, 1 - ex * ex) ** .5 * (1 + .25 * ex); lo = .10 * max(0, 1 - ex * ex) ** .5; dd = min(up - ev, ev + lo); e = max(0, min(1, (dd + .01) / .05)); e = e * e * (3 - 2 * e)
            y -= .017 * e; y += .003 * (g(ev, .17, .035) + g(ev, -.12, .03)) * max(0, 1 - ex * ex * .7)
            ml = mouth_v(u); q = max(0, 1 - (u / .60) ** 2); dy = v - ml; hu, hl = .062 * q ** .8, .070 * q ** .8
            if q > 0: y += (.0075 * g(dy, hu + .028, .035) + .009 * g(dy, -hl - .038, .04)) * q ** .4; ins = max(0, min(1, (min(hu - dy, dy + hl) + .005) / .03)); y -= .006 * ins; y += .010 * g(u, 0, .55) * g(dy, 0, .20)
            jw = 1 / (1 + math.exp((dy + .015) / .022)) if au < .75 else 1 / (1 + math.exp((v - mouth_v(.75) + .015) / .05)); jaw = jw * max(0, 1 - max(0, au - .5) / .5 * .8)
            if key == 'open': z -= .021 * jaw; y -= .004 * jaw * (1 + v)
            if key == 'grin': k = g(au, .56, .20) * g(dy, 0, .17); z += .009 * k; x += (1 if u > 0 else -1) * .005 * k; y += .005 * g(au, .60, .2) * g(v, -.08, .2); z += .003 * g(au, .6, .2) * g(v, -.1, .15)
            if key == 'sad': k = g(au, .52, .20) * g(dy, 0, .17); z -= .010 * k; k = g(au, .22, .16) * g(v, .5, .16); z += .008 * k
            if key == 'brow': k = g(au, .44, .32) * g(v, .5, .20); z += .009 * k; y += .003 * k
            if key == 'evil': k = g(au, .22, .18) * g(v, .47, .17); z -= .010 * k; y += .004 * k; k = g(au, .68, .14) * g(v, .52, .16); z += .006 * k
            vs.append((FC.x + x, FC.y - y, FC.z + z))
    return vs, nu, nv
def mask():
    vs, nu, nv = mask_shape(); f, uv = [], [(i / (nu - 1), j / (nv - 1)) for j in range(nv) for i in range(nu)]
    for j in range(nv - 1):
        for i in range(nu - 1): a = j * nu + i; f.append([a, a + 1, a + nu + 1, a + nu])
    o = obj('jester_face', vs, f, 'j_mask', uv); cmat('j_mask'); o.shape_key_add(name='Basis')
    for k in ('open', 'grin', 'sad', 'brow', 'evil'):
        sk = o.shape_key_add(name=k, from_mix=False); w = mask_shape(k)[0]; sk.data.foreach_set('co', np.array(w, np.float32).ravel())
    for b in J: o.vertex_groups.new(name=b)
    o.vertex_groups['head'].add(range(len(vs)), 1, 'REPLACE'); rim = [V(vs[i]) for i in range(0)]
    n = 60; e = []
    for k in range(n): # gold rim along the outline
        a = 2 * pi * k / n; t = max(abs(cos(a)), abs(sin(a))); bu, bv = cos(a) / t, sin(a) / t; e.append(vs[int(round((bv + 1) / 2 * (nv - 1))) * nu + int(round((bu + 1) / 2 * (nu - 1)))])
    return o
def face_outline(n=64):
    r = []
    for k in range(n):
        a = 2 * pi * k / n; v = sin(a) * .992; w = FW * (max(0, 1 - abs(v) ** 2.6) ** .5 * (.80 + .20 * v - .06 * v * v + .10 * math.exp(-((v + .05) / .5) ** 2))); r.append(V(((1 if cos(a) > 0 else -1) * w * 1.03, FC.y - .004, FC.z + v * FH * 1.02)))
    return r
# ------------------------------------------------------------------ build
def build():
    reset(); [cmat(n, r) for n, r in for_mats]
    # torso halves
    prof = [(.60, .160, .120, .03), (.66, .165, .122, .03), (.72, .152, .114, .033), (.79, .138, .102, .038), (.86, .143, .105, .042), (.94, .160, .115, .043), (1.02, .176, .118, .045), (1.09, .172, .106, .048), (1.14, .130, .088, .046), (1.18, .075, .068, .040), (1.22, .056, .056, .034), (1.29, .052, .054, .025)]
    zs = np.linspace(.60, 1.29, 40); cs = [np.interp(zs, [p[0] for p in prof], [p[i] for p in prof]) for i in (1, 2, 3)]
    for a, b in ((0, 1), (1, 2), (2, 0)): cs[a] = np.convolve(np.pad(cs[a], 1, mode='edge'), [.25, .5, .25], 'valid')
    for s, mt, rep in ((-1, 'j_viol', 1.2), (1, 'j_harl', 4)):
        rings = []
        for k, z in enumerate(zs): rings.append([(s * cs[0][k] * sin(pi * i / 20), cs[2][k] - cs[1][k] * cos(pi * i / 20) * (1.0 + .02 * sin(z * 60 + i)), z) for i in range(21)])
        o = loft('torso', rings, mt, caps=(False, False), closed=False, flip=s < 0, uv01=True)
        for l in o.data.uv_layers[0].data: l.uv = (l.uv.x * rep, l.uv.y * (8 if mt == 'j_harl' else 2.6))
        skin(o, ['hips', 'spine', 'chest', 'neck'], .035)
    pl = [(0, cs[2][k] - cs[1][k] - .003, z) for k, z in enumerate(zs) if .76 < z < 1.17]; skin(tube('placket', pl, (.004, .011), 'gold', 8, None, 3, 3), ['hips', 'spine', 'chest', 'neck'], .035)
    for i in range(6): z = .82 + i * .052; k = int((z - .60) / .69 * 39); skin(sphere('btn', (0, cs[2][k] - cs[1][k] - .008, z), .0085, 'gold', 12, 8), ['spine', 'chest'], .035)
    belt = [(cs[0][10] * 1.045 * cos(a), cs[2][10] + cs[1][10] * 1.05 * sin(a), .775) for a in np.linspace(0, 2 * pi, 49)]; skin(tube('belt', belt, (.017, .007), 'gold', 10, None, 3, 3), ['hips', 'spine'], .035)
    # arms
    for s, mt, rep in (('R', 'j_viol', 1), ('L', 'j_harl', 4)):
        A = ARM[s]; sx = -1 if s == 'R' else 1; up = V(A[1]); el = V(A[2]); wr = V(A[3]); d = (wr - el).normalized()
        skin(limb('arm' + s, [V((sx * .125, .05, 1.10)), up, up.lerp(el, .5) + V((sx * .008, 0, .004)), el, el.lerp(wr, .5), wr - d * .045], [.064, .066, .060, .053, .050, .046, .041, .036], mt, rep, None if mt == 'j_harl' else 2, 22, 9, wr=.045), [f'clav_{s}', f'uarm_{s}', f'farm_{s}'], .022)
        ax = (el - up).normalized(); q = V((0, 0, 1)).rotation_difference(ax).to_matrix().to_4x4() # shoulder puff
        rings = [[(r * (1 + .10 * abs(sin(6 * a)) * sin(pi * t)) * cos(a), r * (1 + .10 * abs(sin(6 * a)) * sin(pi * t)) * sin(a), -.035 + .155 * t) for a in np.linspace(0, 2 * pi, 49)[:-1]] for t, r in [(k / 14, .030 + .062 * sin(pi * min(1, (k / 14) ** .8 * .93 + .04)) ** .6) for k in range(15)]]
        pf = loft('puff', rings, 'j_strp', caps=(True, False), uv01=True)
        for l in pf.data.uv_layers[0].data: l.uv = (l.uv.x * 6, l.uv.y * .5)
        tf(pf, m=Matrix.Translation(up) @ q); skin(pf, [f'clav_{s}', f'uarm_{s}', 'chest'], .025); import props
        skin(tf(props.ring_tube('pr', (0, 0, .118), .0545, .006, 'gold', 28, 8), m=Matrix.Translation(up) @ q), [f'uarm_{s}'])
        q = V((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4(); pr = [(.034, -.085), (.045, -.075), (.052, -.05), (.063, -.015), (.071, .006), (.069, .008), (.058, -.012), (.040, -.035), (.028, -.045)]; c = lathe('cuff', pr, 'j_gold', 32, 3, 3); cmat('j_gold')
        for v in c.data.vertices: a = math.atan2(v.co.y, v.co.x); k = max(0, (v.co.z + .05) / .056); v.co.x *= 1 + .05 * k * cos(7 * a); v.co.y *= 1 + .05 * k * cos(7 * a); v.co.z += .010 * k * cos(7 * a)
        skin(tf(c, m=Matrix.Translation(wr) @ q), [f'farm_{s}']); skin(tf(props.ring_tube('cr', (0, 0, -.076), .046, .005, 'gold', 28, 8), m=Matrix.Translation(wr) @ q), [f'farm_{s}']); hand(s)
    # legs
    L = LEG['R']; skin(limb('legR', [(-.095, .03, .66), L[0], V(L[0]).lerp(V(L[1]), .5) + V((0, 0, .012)), L[1], V(L[1]).lerp(V(L[2]), .45) + V((0, -.012, .010)), V(L[2]).lerp(V(L[1]), .08)], [.088, .090, .087, .080, .070, .064, .060, .056, .046, .037], 'j_strp', 5, 5, 26, 9, wr=.022), ['thigh_R', 'shin_R'], .03)
    L = LEG['L']; skin(limb('legL', [(.095, .03, .65), L[0], V(L[0]).lerp(V(L[1]), .5) + V((0, 0, .008)), L[1], V(L[1]).lerp(V(L[2]), .45) + V((0, .018, 0)), V(L[2]).lerp(V(L[1]), .08)], [.088, .090, .086, .078, .069, .063, .060, .056, .046, .037], 'j_harl', 5, 12, 26, 9, wr=.022), ['thigh_L', 'shin_L'], .03)
    # shoes
    for s, mt, alt in (('R', 'j_crim', 'j_gold'), ('L', 'j_viol', 'j_gold')):
        L = LEG[s]; an, toe = V(L[2]), V(L[3]); d = (toe - an).normalized(); sh = (V(L[1]) - an).normalized(); 
        if s == 'R': path = [an + sh * .03, an + d * .01, an + d * .075 - sh * .008, toe, toe + V((.075, -.045, -.055)), toe + V((.125, -.075, -.125)), toe + V((.135, -.09, -.185))]; tip = path[-1]
        else: path = [an + V((0, .012, .03)), an + V((0, -.012, -.035)), an + V((.004, -.075, -.066)), toe + V((0, 0, .0)), toe + V((.006, -.09, .002)), toe + V((.010, -.15, .045)), toe + V((.008, -.155, .10))]; tip = path[-1]; skin(sphere('heel', an + V((0, .012, -.070)), .036, mt, 14, 10, (1, 1.2, 1)), ['foot_L'])
        skin(limb('shoe' + s, path, [.044, .047, .048, .046, .044, .034, .020, .009], mt, 1, 2, 20, 8), [f'foot_{s}', f'shin_{s}'] if 0 else [f'foot_{s}']); skin(sphere('pom', tip, .024, 'j_viol' if s == 'R' else 'j_crim', 14, 10), [f'foot_{s}'])
        for i in range(4):
            a = pi / 2 * i + .5; q = V((0, 0, 1)).rotation_difference(sh).to_matrix(); o = q @ V((cos(a), sin(a), 0)); b = an + sh * .055; pth = [b + o * .030, b + o * .062 + sh * .012, b + o * .098 - sh * .004, b + o * .120 - sh * .045]
            leaf('ank', pth, lambda t: .034 * (1 - t) ** .7 + .001, [mt, alt][i % 2], lambda p, o=o, sh=sh: (o + sh), .004, [f'shin_{s}'], 7, 12); bell(pth[-1] - sh * .012, .0125, f'shin_{s}', -sh)
    # skirt petals
    for i in range(8):
        a = 2 * pi * (i + .5) / 8; dx, dy = sin(a), -cos(a); fr = max(0, -dy); r0 = .150
        pth = [V((dx * .143, .035 + dy * .108, .770)), V((dx * .195, .035 + dy * .165, .775 + .015 * fr)), V((dx * .265, .03 + dy * .235, .755 + .035 * fr)), V((dx * .325, .03 + dy * .295, .700 + .055 * fr))]
        if dy > .3: continue
        if fr > .3 and dx < 0: pth = [p + V((0, 0, .035 * k)) for k, p in enumerate(pth)]
        leaf('skirt', pth, lambda t: .062 * (1 - t ** 1.6) ** .8 + .001, ['j_viol', 'j_crim', 'j_gold'][i % 3], lambda p: (V((p.x, p.y - .03, 0)).normalized() + V((0, 0, 1.6))), .008, ['hips']); bell(pth[-1] + V((0, 0, -.014)), .0135, 'hips')
    # collar: under-ruff + petals
    rf = []
    for k in range(9): t = k / 8; rf.append([((.055 + .085 * t) * (1 + .0 * a) * sin(a), .030 - (.055 + .080 * t) * .88 * cos(a), 1.205 - .028 * t ** 1.5 + .012 * t * sin(18 * a)) for a in np.linspace(0, 2 * pi, 145)[:-1]])
    o = loft('ruff', rf, 'j_gold', caps=(False, False), uv01=True); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .004; apply(o); skin(o, ['chest', 'neck'], .03)
    for i in range(NP):
        p, a = petal_path(i); c = V((0, .03, 1.0))
        def fn(co, idx, i=i): t = min(1, max(0, segd_t(co, J[f'petal_{i}'][0], J[f'petal_{i}'][1]) * 1.3)); return {'chest': 1 - t, f'petal_{i}': t} if t > 0 else {'chest': 1}
        leaf('petal', p, lambda t: (.030 + .062 * sin(pi * min(1, t * 1.12 + .02)) ** .9) * (1 - t ** 3) ** .8 + .001, ['j_crim', 'j_gold', 'j_viol'][i % 3], lambda q: (V((q.x, q.y - .03, 0)).normalized() * .75 + V((0, 0, 1))), .020, None, 11, 20, fn); bell(p[-1] + V((0, 0, -.015)), .0145, f'petal_{i}')
    # chain + medallion
    ch = bez([(-.095, -.062, 1.155), (-.085, -.092, 1.08), (-.055, -.108, 1.00), (-.02, -.098, .945), (0, -.096, .932)], 9); ch = ch + [V((-p.x, p.y, p.z)) for p in ch[::-1][1:]]; import props
    lk = []
    for i in range(len(ch) - 1): d = (ch[i + 1] - ch[i]); r = props.ring_tube('l', (0, 0, 0), .0085, .0021, 'gold', 12, 6); r.data.transform(Matrix.Diagonal((1.25, .8, 1, 1))); lk.append(tf(r, m=Matrix.Translation((ch[i] + ch[i + 1]) / 2) @ d.to_track_quat('X', 'Z').to_matrix().to_4x4() @ Matrix.Rotation(pi / 2 * (i % 2), 4, 'X')))
    md = [props.ring_tube('m', (0, 0, 0), .034, .0045, 'gold', 36, 8, 'y'), prism('m', [(x * .021, z * .021) for x, z in [(-.9, -.8), (-1.1, .5), (-.5, 0), (0, .95), (.5, 0), (1.1, .5), (.9, -.8)]], .005, 'gold', .001, 1, 3)]; lk.append(tf(join(md, 'm'), (0, -.103, .893))); skin(join(lk, 'chain'), ['chest'])
    # head: mask, eyes, hood, horns
    mk = mask()
    for s, x in (('R', -.0345), ('L', .0345)):
        c = V((x, -.0885, FC.z + .0178)); e = [sphere('e', c, .0145, 'j_eye', 18, 12)]; ir = lathe('i', [(.0064, 0), (.0040, .0009), (.0001, .0010)], 'j_iris', 20); tf(ir, m=Matrix.Translation(c + V((0, -.0137, 0))) @ Matrix.Rotation(pi / 2, 4, 'X')); pu = lathe('i', [(.0030, 0), (.0001, .0006)], 'j_eye', 16); tf(pu, m=Matrix.Translation(c + V((0, -.0146, 0))) @ Matrix.Rotation(pi / 2, 4, 'X')); skin(join(e + [ir, pu], 'eye' + s), [f'eye_{s}'])
    hc = V((0, .030, 1.378))
    for s, mt, rep, vr in ((-1, 'j_harl', 4, 5), (1, 'j_strp', 2, 3)):
        nu, nv = 25, 33; vs, uv, f = [], [], []
        for j in range(nv):
            ph = pi * j / (nv - 1) * .90
            for i in range(nu): th = pi * i / (nu - 1); r = sin(ph); vs.append(hc + V((s * .104 * r * sin(th), -.112 * r * cos(th) + .008, .128 * cos(ph)))); uv.append((i / (nu - 1) * rep, j / (nv - 1) * vr))
        for j in range(nv - 1):
            for i in range(nu - 1):
                a = j * nu + i; q = [a, a + 1, a + nu + 1, a + nu]; c = sum((vs[k] for k in q), V()) / 4
                if c.y < -.035 and ((c.x / FW) ** 2 + ((c.z - FC.z) / FH) ** 2) < .80: continue
                f.append(q if s < 0 else q[::-1])
        o = obj('hood', vs, f, mt, uv)
        if sum((p.center - hc).dot(p.normal) for p in o.data.polygons) < 0: o.data.flip_normals()
        skin(o, ['head', 'neck'], .03)
    fo = face_outline(); skin(tube('rim', fo + [fo[0]], .0062, 'gold', 8, None, 3, 3, (False, False)), ['head'])
    for s, mt, rep, vr in (('R', 'j_harl', 5, 9), ('L', 'j_strp', 4, 3)):
        H = HORN[s]; sx = -1 if s == 'R' else 1
        def fn(co, i, s=s, H=H):
            d = {'head': segd(co, (0, .03, 1.38), H[1]), **{f'horn_{s}{k}': segd(co, *J[f'horn_{s}{k}'][:2]) for k in range(3)}}; m = min(d.values()); w = {b: math.exp(-(x - m) / .025) for b, x in d.items()}; t = sum(w.values()); return {b: x / t for b, x in w.items() if x / t > .02}
        o = limb('horn' + s, H, [.088, .088, .083, .074, .062, .047, .031, .014], mt, rep, vr, 26, 11, wr=.030); skin(o, None, fn=fn); bell(V(H[4]) + V((sx * .004, 0, -.024)), .023, f'horn_{s}2')
    # armature
    ad = bpy.data.armatures.new('jester_rig'); arm = bpy.data.objects.new('jester_rig', ad); bpy.context.scene.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
    for n, (h, t, p) in J.items(): b = ad.edit_bones.new(n); b.head = h; b.tail = t; b.parent = ad.edit_bones[p] if p else None
    for s in 'RL': # animator IK handles (non deforming, influence 0 in the shipped clips)
        b = ad.edit_bones.new(f'ik_hand_{s}'); b.head = ARM[s][3]; b.tail = V(ARM[s][3]) + V((0, -.08, 0)); b.use_deform = False; b.parent = ad.edit_bones['root']
        b = ad.edit_bones.new(f'ik_elbow_{s}'); b.head = V(ARM[s][2]) + V((0, .25, -.1)); b.tail = b.head + V((0, .06, 0)); b.use_deform = False; b.parent = ad.edit_bones['root']
    bpy.ops.object.mode_set(mode='OBJECT')
    body = join(parts, 'jester_body')
    for o in (body, mk): o.parent = arm; m = o.modifiers.new('Armature', 'ARMATURE'); m.object = arm
    for s in 'RL': c = arm.pose.bones[f'farm_{s}'].constraints.new('IK'); c.target = arm; c.subtarget = f'ik_hand_{s}'; c.pole_target = arm; c.pole_subtarget = f'ik_elbow_{s}'; c.chain_count = 2; c.influence = 0
    for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
    print('tris', sum(len(p.vertices) - 2 for p in body.data.polygons), len(mk.data.polygons) * 2); return arm, body, mk
def segd_t(p, a, b): a, b = V(a), V(b); ab = b - a; return (p - a).dot(ab) / ab.length_squared

if __name__ == '__main__':
    arm, body, mk = build()
    import jester_anim; clips = jester_anim.make(arm, J, ARM, HANDF, HANDP)
    a = sys.argv[1:]
    if not a or a[0] == 'export':
        bpy.ops.wm.save_as_mainfile(filepath=ROOT + '/assets-src/jester.blend', compress=True)
        kw = dict(export_animations=True, export_animation_mode='ACTIONS', export_def_bones=True, export_morph=True, export_morph_normal=True, export_force_sampling=True, export_frame_step=2, export_optimize_animation_size=True, export_apply=False, export_skins=True, export_influence_nb=4, export_nla_strips=True)
        export(ROOT + '/public/models/jester.glb', [arm, body, mk], **kw)
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in (arm, body, mk)]; bpy.ops.export_scene.fbx(filepath=ROOT + '/assets-src/jester.fbx', use_selection=True, object_types={'ARMATURE', 'MESH'}, use_armature_deform_only=True, add_leaf_bones=False, bake_anim=True, bake_anim_use_all_actions=True, bake_anim_use_nla_strips=False, bake_anim_step=2, path_mode='STRIP')
    else:
        import props; ch = props.jester_chair(); world((.35, .4, .6), .35); light('AREA', (1.6, -2.4, 2.6), 90, (1, .82, .62), 1.2, (0, 0, 1)); light('AREA', (-2.2, -1.2, 1.8), 35, (.6, .7, 1), 1.5, (0, 0, 1.1)); light('AREA', (0, 2, 2.6), 60, (1, .6, .4), 1, (0, 0, 1.2)); w = int(a[2]) if len(a) > 2 else 800
        for spec in a[1].split(','):
            nm, fr, view = spec.split(':'); jester_anim.show(arm, clips, nm, int(fr)); cam = {'full': ((0, -3.1, 1.25), (0.03, 0, .86), 40), 'face': ((.12, -.95, 1.42), (0, 0, 1.36), 45), 'bust': ((0, -2.4, 1.3), (0, 0, 1.18), 46), 'hand': ((-.75, -1.0, 1.45), (-.6, -.2, 1.12), 55), 'side': ((2.2, -1.6, 1.4), (0, -.1, 1.0), 40)}[view]
            render(f'{a[0]}_{nm}_{fr}_{view}.png', cam[0], cam[1], w, w, cam[2], 14)
