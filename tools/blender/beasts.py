"""Звериные головы и лапы для рождественских скинов: олень, белый медведь и снеговик без человеческих лиц и кистей.
Форма лепится полями расстояний, мимика (те же ключи, что у людей) двигает челюсть, веки, уши и угольки."""
import skins as K, jester as B
from common import *
from skins import V, ARM, LEG, limb, skin, cl, g, cmat
KEYS = K.Face.KEYS
# ------------------------------------------------------------------ поля расстояний
A_ = lambda p: np.array(p, np.float32)
def ell(X, c, r): return (np.linalg.norm((X - A_(c)) / A_(r), axis=-1) - 1) * min(r)
def cone(X, a, b, ra, rb, sq=(1, 1, 1)): X, a, b = X / A_(sq), A_(a) / A_(sq), A_(b) / A_(sq); ab = b - a; t = np.clip(((X - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(X - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
def smin(a, b, k): q = np.clip(k - np.abs(a - b), 0, None) / k; return np.minimum(a, b) - q * q * k * .25
def blend(k, *f):
    o = f[0]
    for q in f[1:]: o = smin(o, q, k)
    return o
def carve(f, h, k=.004): return -smin(-f, h, k)
def sculpt(name, fn, lo, hi, h, m, tris, M=None, mirror=False):
    X = np.stack(np.meshgrid(*[np.arange(lo[i], hi[i], h) for i in range(3)], indexing='ij'), -1).astype(np.float32); vs, f, _, _ = B.measure.marching_cubes(fn(X), 0, spacing=(h,) * 3); vs = vs + A_(lo); f = f[:, ::-1] if mirror else f
    o = obj(name, [(M @ V(v)) if M is not None else V(v) for v in vs.tolist()], f.tolist(), m, [(v[0] * 5, v[2] * 5) for v in vs.tolist()]); cmat(m)
    s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = 3; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / len(f)); apply(o)
    for p in o.data.polygons: p.use_smooth = True
    return o
# ------------------------------------------------------------------ голова с мимикой
class Head:
    """части с метками: up (череп), jaw (челюсть), ear, lid, fix; deform двигает их для каждого ключа"""
    def __init__(s, who, **k): s.who, s.k, s.eyes = who, k, []; s.vs, s.tag, s.f, s.uv, s.mi, s.mats = [], [], [], [], [], []
    def add(s, o, tag, uv=None, mfn=None):
        b = len(s.vs); me = o.data; M = o.matrix_world.copy(); co = [M @ v.co for v in me.vertices]; s.vs += co; s.tag += [tag] * len(co); lay = me.uv_layers[0].data if me.uv_layers else None; ms = [m.name for m in me.materials]
        for p in me.polygons:
            m = ms[p.material_index]; m = mfn(M @ p.center, m) if mfn else m; cmat(m)
            if m not in s.mats: s.mats.append(m)
            s.f.append([b + i for i in p.vertices]); s.mi.append(s.mats.index(m)); s.uv.append([uv(co[i]) if uv else tuple(lay[l].uv) if lay else (0, 0) for i, l in zip(p.vertices, p.loop_indices)])
        bpy.data.objects.remove(o)
    def build(s, big=1., at=(0, .04, 1.36)):
        S = Matrix.Translation(at) @ Matrix.Scale(big, 4) @ Matrix.Translation(-V(at)); [tf(e, m=S) for e in s.eyes]
        o = obj('face_' + s.who, s.vs, s.f, None, s.uv)
        for m in s.mats: o.data.materials.append(cmat(m))
        for p, k in zip(o.data.polygons, s.mi): p.material_index = k
        o.shape_key_add(name='Basis')
        for k in KEYS: q = o.shape_key_add(name=k, from_mix=False); q.data.foreach_set('co', np.array([s.deform(k, V(p), t) for p, t in zip(s.vs, s.tag)], np.float32).ravel())
        o.data.transform(S, shape_keys=True)
        for b in K.J: o.vertex_groups.new(name=b)
        o.vertex_groups['head'].add(range(len(s.vs)), 1, 'REPLACE'); return o
    def deform(s, key, p, t):
        if callable(t): return t(key, p)
        k = s.k; rot = lambda c, a, ax='X': V(c) + Matrix.Rotation(a, 3, ax) @ (p - V(c))
        if t == 'jaw': return rot(k['hinge'], {'open': .42, 'grin': .17, 'evil': .10}.get(key, 0))
        if t == 'up':
            c = V(k['corner']); w = g(abs(p.x), c.x, .030) * g(p.y, c.y, .040) * g(p.z, c.z, .026)
            if key == 'grin': p.z += .015 * w; p.y += .007 * w; p.x += math.copysign(.006 * w, p.x)
            if key == 'sad': p.z -= .011 * w
            if key in ('evil', 'brow', 'sad'): e = k['eye']; w = g(abs(p.x), e.x * .75, .030) * g(p.y, e.y, .035) * g(p.z, e.z + .022, .018); p.z += {'evil': -.008, 'brow': .007, 'sad': .004}[key] * w
        if t[0] == 'ear': b = V(k['ear']); b.x *= t[1]; return rot(b, t[1] * {'brow': -.28, 'sad': .75, 'evil': .30, 'grin': -.10}.get(key, 0), 'Y')
        if t[0] == 'lid': q = {'blink': -1, 'evil': -.34, 'brow': .26, 'sad': -.22, 'grin': -.12}.get(key, 0); return p + s.lidmove(t, q, p)
        return p
    # глаз утоплен в череп, веко скользит по нему
    def eye(s, fn, start, aim, r, sink, iris, pupil, m, op=(34, -36)):
        n = V(aim).normalized(); q = V(start) + n * .15
        while float(fn(A_(q)[None])[0]) > 0: q -= n * .0005
        c = q - n * r * sink; s.k['eye'] = c; s.fr = []
        for sx in (1, -1):
            C, N = V((c.x * sx, c.y, c.z)), V((n.x * sx, n.y, n.z)); up = (V((0, 0, 1)) - N * N.z).normalized(); sd = up.cross(N); s.fr.append((sx, C, N, up, sd, r, op)); F = Matrix((sd, -N, up)).transposed().to_4x4(); F.translation = C
            e = [sphere('e', (0, 0, 0), r, iris, 20, 14)]
            if pupil: e.append(sphere('p', (0, -r * .30, 0), 1, 'black', 18, 12, (r * .74, r * .735, r * .56)))
            e += [sphere('h', (r * .30, -r * .90, r * .36), r * .17, 'white', 8, 6), sphere('h', (-r * .28, -r * .95, -r * .22), r * .08, 'white', 6, 4)]; s.eyes.append(skin(tf(join(e, 'eye'), m=F), ['head']))
            for up_ in (True, False):
                vs = s.lid(s.fr[-1], up_, 0); f = [[j * 15 + i, j * 15 + i + 1, (j + 1) * 15 + i + 1, (j + 1) * 15 + i] for j in range(6) for i in range(14)]; o = obj('lid', vs, f, m, [(v.y * 6, v.z * 6) for v in vs])
                if (o.data.polygons[7].center - C).dot(o.data.polygons[7].normal) < 0: o.data.flip_normals()
                b = len(s.vs); s.add(o, 'fix'); s.tag[b:] = [('lid', len(s.fr) - 1, up_, i) for i in range(len(vs))]
    def lid(s, fr, up_, bl):
        """bl: 0 покой, -1 закрыто, + распахнуто"""
        sx, C, N, U, S, r, op = fr; vs = []; base = (op[0] + (op[0] + 22) * bl if bl < 0 else op[0] + 60 * bl) if up_ else op[1]; end = 100 if up_ else -100
        for j in range(7):
            for i in range(15): az = math.radians(-108 + 216 * i / 14); el = math.radians(base + (end - base) * j / 6); R = r * (1.10 if j else 1.16); vs.append(C + (N * cos(az) * cos(el) + S * sin(az) * cos(el) + U * sin(el)) * R)
        return vs
    def lidmove(s, t, q, p):
        c = s.__dict__.setdefault('_c', {}); key = (t[1], t[2], q)
        if key not in c: a, b = s.lid(s.fr[t[1]], t[2], 0), s.lid(s.fr[t[1]], t[2], q); c[key] = [y - x for x, y in zip(a, b)]
        return c[key][t[3]]
BOX = (-.26, .16, 1.22, 1.54)                       # боковая проекция (y, z), в ней же нарисованы s_face_deer и s_face_bear
side = lambda p: ((p.y - BOX[0]) / (BOX[1] - BOX[0]), (p.z - BOX[2]) / (BOX[3] - BOX[2]))
def fang(c, L, r, d=(0, 0, -1), m='white', sq=1.): d = V(d).normalized(); o = lathe('t', [(r, 0), (r * .85, L * .4), (r * .45, L * .8), (.0001, L)], m, 9, 3, 3); return tf(o, m=Matrix.Translation(c) @ V((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4() @ Matrix.Diagonal((sq, 1, 1, 1)))
def snout(h, up, jaw, nose, tongue):
    """череп, челюсть, нос; пасть внутри тёмная: грани, которые соприкасаются, получают материал рта"""
    face = 's_face_' + h.who; inside = lambda fn, e: (lambda c, m: 's_mouth' if float(fn(A_(c)[None])[0]) < e else m)
    h.add(sculpt('up', up, (-.14, -.25, 1.24), (.14, .16, 1.55), .0032, face, 7000), 'up', side, inside(jaw, .0015)); h.add(sculpt('jw', jaw, (-.10, -.24, 1.23), (.10, .06, 1.42), .0030, face, 2600), 'jaw', side, inside(up, .0015))
    h.add(sculpt('ns', nose, (-.05, -.26, 1.28), (.05, -.12, 1.42), .0016, 's_nose', 1400), 'fix'); c, r = tongue; h.add(sphere('tg', c, 1, 's_tongue', 16, 10, r), 'jaw')
def bear_head(m):
    up = lambda X: blend(.035, ell(X, (0, .035, 1.408), (.100, .104, .094)), cone(X, (0, -.030, 1.394), (0, -.158, 1.368), .064, .037, (1.06, 1, .92)), ell(X, (.058, -.012, 1.372), (.048, .056, .048)), ell(X, (-.058, -.012, 1.372), (.048, .056, .048)))
    jaw = lambda X: blend(.02, cone(X, (0, .010, 1.338), (0, -.140, 1.333), .044, .023, (1.15, 1, .80)))
    def nose(X): f = blend(.01, ell(X, (0, -.194, 1.386), (.026, .017, .016)), ell(X, (0, -.196, 1.372), (.010, .011, .016))); return carve(carve(f, ell(X, (.0135, -.211, 1.384), (.0062, .010, .0050))), ell(X, (-.0135, -.211, 1.384), (.0062, .010, .0050)))
    h = Head('bear', hinge=(0, .020, 1.350), corner=(.046, -.088, 1.352), ear=(.070, .050, 1.470)); snout(h, up, jaw, nose, ((0, -.080, 1.350), (.023, .072, .008))); h.eye(up, (0, -.036, 1.424), (.52, -.82, .24), .0135, .42, 's_nose', False, m, (44, -40))
    for k in (-1, 1):
        h.add(tf(join([sphere('er', (0, 0, 0), 1, m, 18, 12, (.034, .017, .035)), sphere('ei', (0, -.0105, -.002), 1, 's_pad', 14, 9, (.019, .010, .020))], 'ear'), m=Matrix.Translation((k * .084, .052, 1.480)) @ Matrix.Rotation(k * .55, 4, 'Y') @ Matrix.Rotation(k * .25, 4, 'Z')), ('ear', k))
        h.add(fang((k * .023, -.150, 1.352), .023, .0056), 'fix'); h.add(fang((k * .018, -.142, 1.342), .019, .0048, (0, -.1, 1)), 'jaw')
        for i in range(3): h.add(fang((k * (.004 + .0062 * i), -.166 + .003 * i, 1.350), .0085, .0034), 'fix')
    return h.build(1.17)
def deer_head(m):
    up = lambda X: blend(.030, ell(X, (0, .035, 1.425), (.078, .086, .078)), cone(X, (0, -.010, 1.412), (0, -.110, 1.376), .056, .040, (.94, 1, 1.05)), cone(X, (0, -.110, 1.376), (0, -.182, 1.346), .038, .034, (1.02, 1, .96)), ell(X, (.050, -.018, 1.436), (.028, .036, .026)), ell(X, (-.050, -.018, 1.436), (.028, .036, .026)))
    jaw = lambda X: blend(.02, cone(X, (0, .020, 1.362), (0, -.090, 1.338), .042, .027, (.92, 1, 1)), cone(X, (0, -.090, 1.338), (0, -.166, 1.316), .027, .021, (1.05, 1, .85)))
    def nose(X): f = blend(.014, ell(X, (0, -.207, 1.362), (.032, .015, .020)), ell(X, (0, -.206, 1.344), (.012, .010, .014))); return carve(carve(f, ell(X, (.019, -.222, 1.363), (.0066, .010, .0088))), ell(X, (-.019, -.222, 1.363), (.0066, .010, .0088)))
    h = Head('deer', hinge=(0, .030, 1.375), corner=(.036, -.098, 1.348), ear=(.066, .040, 1.455)); snout(h, up, jaw, nose, ((0, -.105, 1.343), (.017, .068, .007))); h.eye(up, (0, -.012, 1.438), (.86, -.48, .16), .0225, .50, 's_eye_d', True, m, (36, -44))
    for k in (-1, 1):
        a = limb('er', [(k * .062, .040, 1.452), (k * .115, .055, 1.466), (k * .185, .070, 1.462), (k * .240, .075, 1.440)], [.015, .036, .033, .003], m, 1, 1, 16, 7, ov=(1, .36)); h.add(a, ('ear', k)); h.add(limb('ei', [(k * .085, .036, 1.459), (k * .140, .045, 1.467), (k * .205, .058, 1.456)], [.007, .023, .003], 'f_cream', 1, 1, 12, 6, ov=(1, .34)), ('ear', k))
        for i in range(3): h.add(fang((k * (.0042 + .0082 * i), -.170 + .0025 * i, 1.330), .014, .0050, (0, -.35, 1), 'white', .85), 'jaw') # у оленей резцы только снизу
    return h.build()
def snow_face(R, C):
    """угольки, морковка и веточки-брови прямо на снежном шаре"""
    rg = np.random.default_rng(4); h = Head('snowman'); at = lambda x, z, off=.004: V((x, C.y - math.sqrt(max(1e-5, R * R - x * x - (z - C.z) ** 2)) - off, z))
    def coal(c, r, sq=(1, .75, 1)):
        o = sphere('co', (0, 0, 0), 1, 's_coal', 9, 6)
        for v in o.data.vertices: v.co *= rg.uniform(.86, 1.12)
        o.data.materials[0] = cmat('s_coal'); o = tf(o, m=Matrix.Translation(c) @ Matrix.Diagonal((r * sq[0], r * sq[1], r * sq[2], 1)))
        for p in o.data.polygons: p.use_smooth = False
        return o
    for k in (-1, 1):
        c = at(k * .046, C.z + .036)
        def eye(key, p, c=c, k=k): return c + V(((p.x - c.x) * 1.15, p.y - c.y, (p.z - c.z) * .16)) if key == 'blink' else c + (p - c) * 1.22 if key == 'brow' else p
        h.add(coal(c, .0185), eye); a, b = at(k * .022, C.z + .070), at(k * .076, C.z + .071)
        def brow(key, p, a=a, k=k):
            t = cl((abs(p.x) - .022) / .054); d = {'brow': (.020, .016), 'evil': (-.020, .010), 'sad': (.012, -.010), 'grin': (.005, .006)}.get(key)
            if not d: return p
            z = p.z + d[0] * (1 - t) + d[1] * t; q = at(p.x, z); return V((p.x, p.y + q.y - at(p.x, p.z).y, z))
        h.add(limb('bw', [a, a.lerp(b, .5) + V((0, -.004, .008)), b], [.0050, .0056, .0030], 's_bark', 1, 2, 7, 5, wr=.2), brow)
    z0 = C.z - .062
    def mouth(key, u): return {'open': (.040 * u, z0 - .034 * (1 - u * u) + .012), 'grin': (.074 * u, z0 - .010 + .050 * u * u), 'sad': (.050 * u, z0 + .010 - .030 * u * u), 'evil': (.052 * u, z0 + .004 + .012 * u)}.get(key, (.058 * u, z0 + .026 * u * u))
    for i in range(7):
        u = i / 3 - 1; c = at(*mouth('', u))
        h.add(coal(c, .0100 + .002 * (i % 2)), lambda key, p, u=u, c=c: p + (at(*mouth(key, u)) - c))
    n = at(0, C.z - .004, 0); d = V((.07, -.99, -.03)).normalized(); P = bez([n - d * .03, n + d * .03, n + d * .10 + V((0, 0, .004)), n + d * .19 + V((.008, 0, -.006))], 7); P, T, N, Bn = frames(P); KK = len(P)
    h.add(loft('ca', [[P[j] + (N[j] * cos(a) + Bn[j] * sin(a)) * (.0290 * (1 - j / (KK - 1)) ** .8 + .0015) * (1 - .09 * (j % 4 == 0)) for a in [2 * pi * i / 16 for i in range(16)]] for j in range(KK)], 's_carrot', 3, 3), 'fix'); return h.build()
# ------------------------------------------------------------------ кисти: копыто, лапа, ветка
def hoofhand(s, fur):
    M = B.handM(s); mr = s == 'L'; b = (f'hand_{s}',)
    skin(limb('ps', [M @ V((-.055, 0, 0)), M @ V((-.010, 0, 0)), M @ V((.018, 0, -.001)), M @ V((.044, 0, 0))], [.0265, .0240, .0285, .0230], fur, 1, 1, 18, 6), [f'farm_{s}', f'hand_{s}'], .012)
    for k in (-1, 1):
        f = lambda X, k=k: np.maximum(np.maximum(cone(X, (.034, k * .0145, 0), (.125, k * .0170, .002), .0165, .0205, (1, .92, 1.02)), X[..., 0] - .116), .0022 - k * X[..., 1])
        skin(sculpt('hf', f, (.012, -.045, -.03), (.13, .045, .03), .0020, 's_hoof', 700, M, mr), b); skin(tf(sphere('dw', (0, 0, 0), 1, 's_hoof', 10, 7, (.013, .0075, .0075)), m=M @ Matrix.Translation((.012, k * .0155, -.0235))), b)
def paw(s, fur):
    M = B.handM(s) @ Matrix.Diagonal((1.12, 1.25, 1.04, 1)); mr = s == 'L'; Y = [-.047, -.0245, 0, .0245, .046]; X0 = [.068, .084, .090, .084, .070]; bone = ('index', 'index', 'middle', 'ring', 'pinky')
    f = lambda X: blend(.018, cone(X, (-.07, 0, 0), (.0, 0, 0), .040, .038, (1, 1, .85)), ell(X, (.040, 0, -.002), (.058, .055, .024)), *[cone(X, (x - .035, y * .9, -.001), (x + .012, y, .000), .0165, .0150) for x, y in zip(X0, Y)])
    skin(sculpt('pw', f, (-.12, -.080, -.05), (.13, .080, .05), .0026, fur, 2600, M, mr), [f'hand_{s}', f'farm_{s}'], .012)
    pad = lambda c, r: skin(tf(sphere('pd', (0, 0, 0), 1, 's_pad', 14, 9, r), m=M @ Matrix.Translation(c)), [f'hand_{s}']); pad((.036, 0, .0175), (.026, .037, .0065))
    for x, y in zip(X0, Y): pad((x + .010, y, .0115), (.0105, .0090, .0055)); a = V((x + .022, y, -.002)); skin(limb('cw', [M @ a, M @ (a + V((.016, 0, .001))), M @ (a + V((.030, 0, .009)))], [.0056, .0046, .0006], 's_claw', 1, 1, 8, 5), [f'hand_{s}'])
def twigs(s):
    """ветка раздваивается: сучки гнутся теми же костями, что пальцы"""
    M = B.handM(s); m = 's_bark'; w0 = M @ V((-.03, 0, 0))
    for k, r in (('index', .0085), ('ring', .0080), ('thumb', .0070)):
        P = [M @ V(q) for q in B.finger_pts(k)]; e = P[-1] + (P[-1] - P[-2]) * .7; b = [f'hand_{s}'] + [f'{k}{i}_{s}' for i in range(3)]; skin(limb('tw', [w0, w0.lerp(P[0], .6), P[0], P[1], P[2], P[3], e], [r * 1.9, r * 1.5, r * 1.05, r * .95, r * .75, r * .55, r * .15], m, 1, 3, 8, 4, wr=.16), b, .006)
        d = (P[2] - P[1]).normalized(); q = (d * .7 + V(M.to_3x3() @ V((0, 1 if k == 'ring' else -1, -.5))).normalized() * .7).normalized(); skin(limb('tw', [P[1], P[1] + q * .018, P[1] + q * .036], [r * .6, r * .45, r * .08], m, 1, 2, 6, 4), [f'{k}1_{s}'])
# ------------------------------------------------------------------ ноги
def deerleg(s, m):
    """бедро, тонкая плюсна с пяточным суставом назад и раздвоенное копыто"""
    L = [V(p) for p in LEG[s]]; k = -1 if s == 'R' else 1; hk = L[1].lerp(L[2], .46) + V((0, .062, 0)); an = L[2]
    skin(limb('th', [(k * .085, .03, .655), L[0], L[0].lerp(L[1], .5) + V((0, 0, .008)), L[1] + V((0, 0, .004)), L[1].lerp(L[2], .12)], [.105, .118, .116, .094, .072], m, 3, 3, 22, 7, wr=.02), [f'thigh_{s}', f'shin_{s}'], .03)
    skin(limb('sn', [L[1].lerp(L[2], .02), L[1].lerp(L[2], .22) + V((0, .030, 0)), hk, L[1].lerp(L[2], .72) + V((0, .028, 0)), an + V((0, .004, .012)), an + V((0, -.012, -.022))], [.076, .062, .043, .030, .031, .036], m, 2, 3, 18, 7), [f'shin_{s}', f'foot_{s}'], .012)
    for j in (-1, 1):
        f = lambda X, j=j: np.maximum(np.maximum(cone(X, (j * .021, .000, .075), (j * .025, -.060, .022), .027, .034, (.86, 1, 1)), .002 - X[..., 2]), .003 - j * X[..., 0])
        o = sculpt('hf', f, (-.07, -.12, -.01), (.07, .05, .13), .0030, 's_hoof', 700, Matrix.Translation((an.x, an.y - .022, 0))); skin(o, [f'foot_{s}'])
def bearfoot(s, m):
    an = V(LEG[s][2]); M = Matrix.Translation((an.x, an.y, 0)); xs = (-.052, -.027, 0, .027, .052); f = lambda X: np.maximum(blend(.03, cone(X, (0, .020, .10), (0, .010, .055), .058, .056), cone(X, (0, .025, .045), (0, -.105, .034), .052, .056, (1.15, 1, .82)), *[cone(X, (x * .9, -.120, .030), (x, -.163 + abs(x) * .35, .024), .021, .0195) for x in xs]), .002 - X[..., 2])
    skin(sculpt('ft', f, (-.11, -.22, -.01), (.11, .11, .18), .0042, m, 2400, M), [f'foot_{s}'])
    for x in xs: a = M @ V((x, -.178 + abs(x) * .35, .024)); skin(limb('cw', [a, a + V((0, -.020, .002)), a + V((0, -.036, -.013))], [.0074, .0060, .0007], 's_claw', 1, 1, 8, 5), [f'foot_{s}'])
