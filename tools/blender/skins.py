"""Player skins: king, queen, knight, bishop, executioner, peasant. usage: skins.py [out.glb]
They share the Jester's skeleton layout and hands (jester.py), so the same IK clips drive everyone. Seated, facing -Y, origin = floor under the chair."""
from common import *
import jester as B, props
from jester import V, J, ARM, LEG, limb, segd, cmat, skin
def ml(u, smile=.07, m0=-.47): return m0 + smile * min(1.3, abs(u) / .42) ** 2   # mouth line, shared with skins_tex.py
ORDER = ['king', 'queen', 'knight', 'bishop', 'exec', 'peasant']
BASE.update({'s_skin': ('dba382', .55, 0), 's_skin_q': ('efc4a6', .5, 0), 's_skin_x': ('c98f6c', .55, 0), 's_nail': ('e8b8a0', .35, 0), 's_nail_r': ('a01824', .2, 0), 's_steel': ('9aa0a8', .32, 1), 's_grey': ('33363d', .8, 0), 's_black': ('17161a', .85, 0), 's_linen': ('e6dfd0', .85, 0),
             's_brown': ('4a2c18', .8, 0), 's_red': ('9c1019', .75, 0), 's_maroon': ('6b1a1c', .8, 0), 's_pink': ('b0186a', .7, 0), 's_ochre': ('b06c22', .8, 0), 's_rope': ('c08a3c', .85, 0), 's_mouth': ('2a0808', .7, 0), 's_iris_b': ('2f86b8', .2, 0), 's_iris_n': ('6a3c1a', .2, 0), 's_iris_r': ('ff2010', .2, 0),
             's_hair_red': ('a02812', .5, 0), 's_hair_gold': ('e0aa3c', .45, 0), 's_hair_white': ('e8e4dc', .6, 0), 's_hair_brown': ('5a2a14', .5, 0), 's_lash': ('1a0c0a', .5, 0), 's_feather': ('b01420', .8, 0)})
# ------------------------------------------------------------------ skeleton: no horns or petals, both feet on the floor
for k in [k for k in J if k.startswith(('horn', 'petal'))]: del J[k]
LEG['R'] = [(-x, y, z) for x, y, z in LEG['L']]
for s in 'RL': l = LEG[s]; J[f'thigh_{s}'] = (l[0], l[1], 'hips'); J[f'shin_{s}'] = (l[1], l[2], f'thigh_{s}'); J[f'foot_{s}'] = (l[2], l[3], f'shin_{s}')
FC = V((0, -.040, 1.368)); W, H, D = .088, .118, .082; ER = .0172; EU, EV = .40, .15; WM = .43
g = lambda x, c, s: math.exp(-((x - c) / s) ** 2)
cl = lambda x, a=0., b=1.: min(b, max(a, x))
def surf(u, v, sp, eyes=True):
    au = abs(u); w = max(0, 1 - abs(v) ** 2.7) ** .5 * (.84 + .16 * v - .06 * v * v + .10 * g(v, -.05, .5)) + sp.get('jaw', 0) * g(v, -.60, .30)
    x = u * W * w; y = D * max(0, 1 - au ** 2.3) ** .55 * max(0, 1 - abs(v) ** 3.2) ** .5 * (.92 + .05 * v); N = sp.get('nose', 1.); nw = sp.get('nw', 1.)
    nb = cl((.30 - v) / .45); y += .026 * N * nb ** 1.25 * g(u, 0, (.075 + .065 * nb) * nw) * (1 if v > -.13 else math.exp(-((v + .13) / .055) ** 2)); y += .010 * N * g(au, .125 * nw, .055 * nw) * g(v, -.155, .06)
    y += .008 * g(v, .36, .09) * g(au, .38, .26) * sp.get('ridge', 1); y += .010 * g(au, .58, .22) * g(v, -.14, .18) * sp.get('cheek', 1); y += .012 * sp.get('chin', 1) * g(u, 0, .24) * g(v, -.84, .13)
    if eyes: y -= .0125 * g(au, EU, .20) * g(v, EV, .125)
    d = v - ml(u, sp.get('smile', .07)); q = max(0, 1 - (u / WM) ** 2); y += (.0055 * g(d, .035, .03) + .0065 * g(d, -.045, .035)) * q ** .5 * sp.get('lips', 1) - .003 * g(d, 0, .016) * q
    return V((FC.x + x, FC.y - y, FC.z + v * H))
_e = surf(EU, EV, dict(ridge=.6, cheek=.6), False); EYE = V((.0345, _e.y + ER * .80, _e.z))
for s, k in (('R', -1), ('L', 1)): J[f'eye_{s}'] = ((k * EYE.x, EYE.y, EYE.z), (k * EYE.x, EYE.y - .03, EYE.z), 'head')
# ------------------------------------------------------------------ face mesh with morphs
class Face:
    KEYS = ('open', 'grin', 'sad', 'brow', 'evil', 'blink')
    def __init__(s, who, sp): s.who, s.sp = who, sp; s.vs, s.tag, s.f, s.uv, s.mi, s.mats = [], [], [], [], [], []
    def add(s, vs, f, uv, m, tags):
        b = len(s.vs); s.vs += [V(v) for v in vs]; s.tag += tags
        if m not in s.mats: s.mats.append(m)
        for p in f: s.f.append([b + i for i in p]); s.uv.append([uv[i] for i in p]); s.mi.append(s.mats.index(m))
    def grid(s, vs, uv, nu, m, tags, flip=False):
        nv = len(vs) // nu; f = [[j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i] for j in range(nv - 1) for i in range(nu - 1)]; s.add(vs, [p[::-1] for p in f] if flip else f, uv, m, tags)
    def lid(s, sx, up, bl):
        """partial shell over the eyeball; bl 0 = open, 1 = shut"""
        op = s.sp.get('lid', (30, -34)); sl = s.sp.get('slant', 0); vs, uv = [], []
        for j in range(7):
            for i in range(15):
                az = math.radians(-105 + 210 * i / 14); base = (op[0] * (1 - bl) - 14 * bl + sl * math.degrees(az) / 90) if up else (op[1] * (1 - bl) - 14 * bl); end = 92 if up else -92; el = math.radians(base + (end - base) * (j / 6) ** 1.1); r = ER * (1.10 if j else 1.13)
                vs.append(V((sx * EYE.x, EYE.y, EYE.z)) + V((sx * sin(az) * cos(el), -cos(az) * cos(el), sin(el))) * r); uv.append((.5 + sx * .5 * (EU + .10 * sin(az)), .5 + .5 * (.33 if up else -.02)))
        return vs, uv
    def build(s):
        sp = s.sp; nu = 49; T = 's_face_' + s.who; sm = sp.get('smile', .07)
        for lo in (True, False):
            nv = 15 if lo else 34; vs, uv, tg = [], [], []
            for j in range(nv):
                for i in range(nu):
                    u = i / (nu - 1) * 2 - 1; m = ml(u, sm); t = j / (nv - 1); v = -1 + (m + 1) * t ** .85 if lo else m + (1 - m) * t ** 1.08; vs.append(surf(u, v, sp)); uv.append(((u + 1) / 2, (v + 1) / 2)); tg.append(('lo' if lo else 'hi', u, v))
            s.grid(vs, uv, nu, T, tg)
        # mouth: dark cavity and a row of teeth behind the lips
        for m, z0, z1, dp, wd in (('s_mouth', -.030 * sp.get('cav', 1), .012, .010 / sp.get('cav', 1), 1.0), ('white', -.0075, .006, .0062, .86)):
            vs, uv, tg = [], [], []
            for j in range(4):
                for i in range(21): u = (i / 20 * 2 - 1) * WM * wd; p = surf(u, ml(u, sm), sp); z = z0 + (z1 - z0) * j / 3; vs.append(p + V((0, dp + (.006 * (1 - j / 3) if m == 's_mouth' else 0), z))); uv.append((i / 20, j / 3)); tg.append(('in' if m == 's_mouth' else 'teeth', u, -.47))
            s.grid(vs, uv, 21, m, tg)
        for sx in (-1, 1):
            for up in (True, False):
                vs, uv = s.lid(sx, up, 0); s.grid(vs, uv, 15, T, [('lid', sx, up)] * len(vs), (sx > 0) == (not up))
            e, _ = s.lid(sx, True, 0); P = e[1:14]; s.tube([p + (p - V((sx * EYE.x, EYE.y, EYE.z))).normalized() * .0006 for p in P], [.0012 + (.0010 if sp.get('lash') else .0002) * k / 12 for k in range(13)], 5, 's_lash', ('lash', sx, 0))
            if 'brow' in sp:
                m, th, h, arch, tilt = sp['brow']; P = []
                for k in range(9): t = k / 8; u = sx * (.13 + .56 * t); v = h + arch * sin(pi * min(1, t * 1.15)) + tilt * (t - .3); P.append(surf(u, v, sp) + V((0, -.0015, 0)))
                s.tube(P, [th * (.55 + 1.0 * sin(pi * min(1, .25 + t * .75)) ** .8) * (1 if t < 1 else .3) for t in [k / 8 for k in range(9)]], 8, m, ('brow', sx, 0), .5)
        for path, r, m in sp.get('locks', []): s.tube(path, r, 9, m, ('lock', 0, 0), .8, 5)
        o = obj('face_' + s.who, s.vs, s.f, None, s.uv)
        for m in s.mats: o.data.materials.append(cmat(m))
        for p, k in zip(o.data.polygons, s.mi): p.material_index = k
        o.shape_key_add(name='Basis')
        for k in s.KEYS: sk = o.shape_key_add(name=k, from_mix=False); sk.data.foreach_set('co', np.array([s.deform(k, p, t, i) for i, (p, t) in enumerate(zip(s.vs, s.tag))], np.float32).ravel())
        for b in J: o.vertex_groups.new(name=b)
        o.vertex_groups['head'].add(range(len(s.vs)), 1, 'REPLACE'); return o
    def tube(s, path, r, n, m, tag, flat=1., sub=0):
        P = bez(path, sub) if sub else path; P, T, N, Bn = frames(P); K = len(P); rs = np.interp(np.linspace(0, 1, K), np.linspace(0, 1, len(r)), r); vs, uv, L = [], [], 0
        for k in range(K):
            L += (P[k] - P[k - 1]).length if k else 0
            for i in range(n + 1): a = 2 * pi * i / n; q = rs[k] * ((1 if i % 2 else .80) if n >= 8 else 1); vs.append(P[k] + N[k] * cos(a) * q + Bn[k] * sin(a) * q * flat); uv.append((i / n * 1.5, L * 7))
        tg = [(tag[0], (p.x / W), (p.z - FC.z) / H) if tag[0] == 'lock' else (*tag, k) for k, p in enumerate(vs)]; b = [(j * (n + 1) + i) for j in range(K) for i in range(n + 1)]; f = [[j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i] for j in range(K - 1) for i in range(n)]
        f = [p for p in f]; s.add(vs, f, uv, m, tg)
    def deform(s, key, p, t, idx):
        p = p.copy(); k = t[0]; sm = s.sp.get('smile', .07)
        if key == 'blink':
            if k == 'lid': s._c = getattr(s, '_c', {}); c = s._c.setdefault((t[1], t[2]), (idx, s.lid(t[1], t[2], 1)[0])); return c[1][idx - c[0]]
            if k == 'lash': e = s.lid(t[1], True, 1)[0]; o = s.lid(t[1], True, 0)[0]; i = 1 + min(12, t[3] // 6); return p + e[i] - o[i]
            return p
        if k in ('lo', 'hi', 'lock', 'in', 'teeth'):
            u, v = t[1], t[2]; au = abs(u); m = ml(u, sm); d = v - m; q = max(0, 1 - (u / WM) ** 2) ** .6; sg = 1 if u > 0 else -1; low = k == 'lo' or (k == 'lock' and d < -.03)
            if key == 'open':
                if low: a = (q + (1 - q) * cl(-d / .35)) * (1 - cl((au - .60) / .4)); p.z -= .021 * a; p.y += .004 * a
                elif k == 'in': p.z -= .008
                else: p.z += .003 * q * g(d, 0, .1) if k == 'hi' else 0
            if key == 'grin' and k != 'in':
                c = g(au, .46, .18) * g(d, 0, .2); p.z += .0085 * c; p.x += sg * .005 * c; p.y += .002 * c
                if k == 'lo': p.z -= .0085 * q * g(d, 0, .22)
                if k == 'hi': p.z += .0025 * q * g(d, 0, .1); p.y -= .005 * g(au, .56, .18) * g(v, -.10, .16); p.z += .003 * g(au, .5, .2) * g(v, -.06, .14)
            if key == 'sad' and k != 'in': c = g(au, .44, .18) * g(d, 0, .2); p.z -= .0085 * c; p.x -= sg * .002 * c
        if k == 'brow' or (k == 'hi' and t[2] > .24):
            au = abs(p.x) / W; f = 1 if k == 'brow' else .5 * cl((t[2] - .24) / .15) * (1 - cl((t[2] - .6) / .3))
            if key == 'brow': p.z += .010 * f
            if key == 'evil': p.z += (-.010 * g(au, .13, .22) + .004 * g(au, .62, .2)) * f; p.y -= .002 * g(au, .13, .2) * f
            if key == 'sad': p.z += (.009 * g(au, .13, .22) - .005 * g(au, .62, .22)) * f
        if k == 'lid' and key in ('brow', 'grin'):
            up = t[2]; c = V((t[1] * EYE.x, EYE.y, EYE.z)); a = {('brow', True): -.22, ('grin', False): -.22, ('grin', True): .06}.get((key, up), 0); return c + Matrix.Rotation(a, 3, 'X') @ (p - c)
        return p
# ------------------------------------------------------------------ shared body parts
def eyes(iris, glow=False):
    for s, k in (('R', -1), ('L', 1)):
        c = V((k * EYE.x, EYE.y, EYE.z)); R = Matrix.Translation(c) @ Matrix.Rotation(pi / 2, 4, 'X'); a = math.asin(.54); e = [sphere('e', c, ER, 's_mouth' if glow else 'white', 20, 14)]
        cap = lambda a0, dr, m: tf(lathe('i', [((ER + dr) * sin(t), (ER + dr) * cos(t)) for t in np.linspace(a0, .001, 5)], m, 20), m=R); e += [cap(a * 1.08, .0002, 's_lash'), cap(a * .97, .0004, iris), cap(a * .48, .0006, 'black')]; e.append(sphere('h', c + V((.0050, -ER * .93, .0062)), .0021, 'white', 8, 6)); skin(join(e, 'eye'), [f'eye_{s}'])
def skull(m, ears=True, neck=.052):
    sk = sphere('sk', (0, .028, 1.378), 1, m, 24, 16, (.0985, .106, .126))
    for v in sk.data.vertices: # the skull narrows below the cheekbones so it never shows beside the jaw
        t = cl((1.385 - v.co.z) / .13); v.co.x *= 1 - .38 * t; v.co.y += .030 * t * (v.co.y < .03)
    skin(sk, ['head']); skin(limb('nk', [(0, .045, 1.12), (0, .040, 1.20), (0, .025, 1.32)], [neck * 1.12, neck, neck * .98], m, 1, 1, 18, 6), ['chest', 'neck', 'head'], .03)
    if ears:
        for k in (-1, 1): e = [sphere('ea', (0, 0, 0), 1, m, 14, 10, (.008, .021, .031)), tube('ea', [V((k * .005, .019 * cos(a) * (1 - .1 * (a > 3)), .029 * sin(a))) for a in np.linspace(-1.4, 3.6, 16)], lambda t: .0052 - .002 * t, m, 8), sphere('ea', (k * .003, -.004, -.022), .0095, m, 10, 8)]; skin(tf(join(e, 'ear'), m=Matrix.Translation((k * .101, .012, 1.370)) @ Matrix.Rotation(k * .35, 4, 'Z')), ['head'])
PROF = [(.60, .160, .120, .03), (.66, .165, .122, .03), (.72, .152, .114, .033), (.79, .138, .102, .038), (.86, .143, .105, .042), (.94, .160, .115, .043), (1.02, .176, .118, .045), (1.09, .172, .106, .048), (1.14, .130, .088, .046), (1.18, .075, .068, .040), (1.22, .058, .058, .034)]
class Torso:
    """fn(z) -> extra (rx, ry) scale; at(a, z, off): a = 0 is the front"""
    def __init__(s, m, k=1.0, belly=0., rep=2, vr=2.4, top=1.20):
        zs = np.linspace(.60, 1.22, 40); c = [np.interp(zs, [p[0] for p in PROF], [p[i] for p in PROF]) for i in (1, 2, 3)]
        for a, b in ((0, 1), (1, 2), (2, 0)): c[a] = np.convolve(np.pad(c[a], 1, mode='edge'), [.25, .5, .25], 'valid')
        s.zs, s.rx, s.ry, s.cy = zs, c[0] * k, c[1] * k + belly * np.exp(-((zs - .84) / .14) ** 2), c[2] - belly * .5 * np.exp(-((zs - .84) / .14) ** 2)
        if m: o = loft('torso', [[s.at(2 * pi * i / 40, z) for i in range(40)] for z in zs if z <= top], m, caps=(False, False), uv01=True); s.uv(o, rep, vr); skin(o, ['hips', 'spine', 'chest', 'neck'], .035)
    def uv(s, o, a, b):
        for l in o.data.uv_layers[0].data: l.uv = (l.uv.x * a, l.uv.y * b)
    def at(s, a, z, off=0): f = lambda A: float(np.interp(z, s.zs, A)); return V(((f(s.rx) + off) * sin(a), f(s.cy) - (f(s.ry) + off) * cos(a), z))
    def panel(s, a0, a1, z0, z1, off, m, rep=1, vr=2, nu=9, trim=None, shape=lambda t: 1):
        """strip lying on the torso; angles may narrow with height through shape(t)"""
        a0, a1 = min(a0, a1), max(a0, a1); zs = np.linspace(z0, z1, 22); o = loft('pn', [[s.at((a0 + (a1 - a0) * i / (nu - 1)) * shape((z - z0) / (z1 - z0)), z, off) for i in range(nu)] for z in zs], m, caps=(False, False), closed=False, uv01=True); s.uv(o, rep, vr); skin(o, ['hips', 'spine', 'chest', 'neck'], .035)
        if trim:
            for a in (a0, a1): s.line([s.at(a * shape((z - z0) / (z1 - z0)), z, off + .001) for z in zs], trim)
    def line(s, P, r, m='gold'): return skin(tube('ln', P, r, m, 8, None, 3, 3), ['hips', 'spine', 'chest', 'neck'], .035)
    def belt(s, z, h, m, off=.004): return s.line([s.at(a, z + .006 * cos(a), off) for a in np.linspace(0, 2 * pi, 49)], (h, .006), m)
def sheet(name, rows, a0, a1, m, nu=41, rep=4, vr=2, fold=0., bones=('chest',), sigma=.05, thick=.006, k=9):
    """cape / mantle: rows of (z, rx, ry, cy); angle 0 = front, pi = back"""
    z = np.linspace(0, 1, 18); R = [np.interp(z, np.linspace(0, 1, len(rows)), [r[i] for r in rows]) for i in range(4)]; A = np.linspace(a0, a1, nu); full = abs(a1 - a0 - 2 * pi) < .01; rings = []
    for i in range(4): R[i] = np.convolve(np.pad(R[i], 1, mode='edge'), [.25, .5, .25], 'valid') if i else R[i]
    for j in range(18): f = lambda a: 1 + fold * z[j] * cos(k * a); rings.append([(R[1][j] * f(a) * sin(a), R[3][j] - R[2][j] * f(a) * cos(a), R[0][j]) for a in (A[:-1] if full else A)])
    o = loft(name, rings, m, caps=(False, False), closed=full, flip=True, uv01=True)
    for l in o.data.uv_layers[0].data: l.uv = (l.uv.x * rep, l.uv.y * vr)
    e = o.modifiers.new('s', 'SOLIDIFY'); e.thickness = thick; apply(o); skin(o, list(bones), sigma); return rings
def edge(P, w, m='s_ermine', bones=('chest',), sigma=.05, th=.007, us=9): return skin(tube('ed', P, (w, th), m, 10, None, us, us), list(bones), sigma)
CLV = ('chest', 'clav_R', 'clav_L')
ARMB = ('chest', 'clav_R', 'clav_L', 'uarm_R', 'uarm_L')
def sleeve(s, m, radii, end=.045, rep=2, vr=2, wr=.05, start=0.):
    A = ARM[s]; sx = -1 if s == 'R' else 1; up, el, wr_ = V(A[1]), V(A[2]), V(A[3]); d = (wr_ - el).normalized(); P = [V((sx * .115, .05, 1.10)), up, up.lerp(el, .5) + V((sx * .008, 0, .004)), el, el.lerp(wr_, .5), wr_ - d * end]
    skin(limb('arm' + s, P, radii, m, rep, vr, 20, 7, wr=wr), [f'clav_{s}', f'uarm_{s}', f'farm_{s}'], .022)
def along(s, bone, t=0., m=None):
    """matrix placing +Z along the arm: bone 'uarm' or 'farm', t metres from its start"""
    a, b = (V(ARM[s][1]), V(ARM[s][2])) if bone == 'uarm' else (V(ARM[s][2]), V(ARM[s][3])); d = (b - a).normalized(); return Matrix.Translation(a + d * t) @ V((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
def cuff(s, prof, m, t, bone='farm', rep=3, n=26): c = lathe('cf', prof, m, n, rep, rep); cmat(m); skin(tf(c, m=along(s, bone, t)), [f'{bone}_{s}'])
def ring(s, r, w, t, bone='farm', m='gold'): skin(tf(props.ring_tube('rg', (0, 0, 0), r, w, m, 26, 8), m=along(s, bone, t)), [f'{bone}_{s}'])
FL = .2826 # forearm length
def shoe(s, m, buckle=False, r=1., tip=0.):
    L = LEG[s]; an, toe = V(L[2]), V(L[3]); P = [an + V((0, .010, .045)), an + V((0, -.010, -.030)), an + V((0, -.070, -.062)), toe + V((0, 0, .002)), toe + V((0, -.05, -.002 + tip))]; skin(limb('sh', P, [.044 * r, .047 * r, .050 * r, .049 * r, .042 * r, .026 * r, .010], m, 1, 2, 18, 7), [f'foot_{s}']); skin(sphere('hl', an + V((0, .014, -.068)), .037 * r, m, 14, 8, (1, 1.2, 1)), [f'foot_{s}'])
    if buckle: c = toe.lerp(an, .42) + V((0, -.01, .040)); fr = [box('b', (0, 0, z), (.050, .008, .008), 'gold', .002) for z in (-.017, .017)] + [box('b', (x, 0, 0), (.008, .008, .040), 'gold', .002) for x in (-.022, .022)]; skin(tf(join(fr, 'bk'), m=Matrix.Translation(c) @ Matrix.Rotation(-.95, 4, 'X')), [f'foot_{s}'])
def leg(s, up, lo, ru, rl, wr=.03, band=None, knee=.0):
    L = [V(p) for p in LEG[s]]; k = -1 if s == 'R' else 1; e = L[1].lerp(L[2], .12 + knee)
    skin(limb('th', [(k * .085, .03, .655), L[0], L[0].lerp(L[1], .5) + V((0, 0, .008)), L[1] + V((0, 0, .004)), e], ru, up, 3, 3, 22, 7, wr=wr), [f'thigh_{s}', f'shin_{s}'], .03)
    skin(limb('sn', [L[1].lerp(L[2], .06), L[1].lerp(L[2], .45) + V((0, .016, 0)), L[2] + V((0, 0, .02))], rl, lo, 2, 3, 18, 8), [f'shin_{s}'])
    if band: skin(tf(props.ring_tube('bd', (0, 0, 0), ru[-1] * 1.02, .011, band, 22, 8), m=Matrix.Translation(e) @ V((0, 0, 1)).rotation_difference((L[2] - L[1]).normalized()).to_matrix().to_4x4()), [f'shin_{s}'])
def lap(rows, m, rep=6, vr=3, fold=.05, k=11, name='lap'):
    """skirt of a seated figure: rows of ((x, y, z), half width, half depth)"""
    P = bez([r[0] for r in rows], 5); K = len(P); t = np.linspace(0, 1, K); q = np.linspace(0, 1, len(rows)); rx = np.interp(t, q, [r[1] for r in rows]); rn = np.interp(t, q, [r[2] for r in rows]); P, T, N, Bn = frames(P); X = V((1, 0, 0)); rings = []
    for j in range(K):
        up = X.cross(T[j]).normalized(); rings.append([P[j] + X * rx[j] * cos(a) * (1 + fold * t[j] * cos(k * a)) + up * rn[j] * sin(a) * (1 + fold * t[j] * cos(k * a + 1)) for a in np.linspace(0, 2 * pi, 57)[:-1]])
    o = loft(name, rings, m, caps=(False, False), flip=False, uv01=True)
    for l in o.data.uv_layers[0].data: l.uv = (l.uv.x * rep, l.uv.y * vr)
    if sum((p.center - V((0, -.25, .55))).dot(p.normal) for p in o.data.polygons) < 0: o.data.flip_normals()
    e = o.modifiers.new('s', 'SOLIDIFY'); e.thickness = .006; e.offset = -1; apply(o); skin(o, ['hips', 'thigh_R', 'thigh_L', 'shin_R', 'shin_L'], .05); return rings
def lock(path, r, m, bones=('head',), flat=.8, n=10, sub=6):
    P = bez(path, sub); P, T, N, Bn = frames(P); K = len(P); rs = np.interp(np.linspace(0, 1, K), np.linspace(0, 1, len(r)), r); o = loft('lk', [[P[k] + N[k] * cos(a) * rs[k] * (1 if i % 2 else .80) + Bn[k] * sin(a) * rs[k] * flat * (1 if i % 2 else .80) for i, a in enumerate([2 * pi * i / n for i in range(n)])] for k in range(K)], m, 3, 7, uv01=False); cmat(m); return skin(o, list(bones), .03)
def curls(m, rows, seed=1, span=2.5, lift=1.0):
    """bulky wavy hair: rows of (z start, radius, length, lock radius, count)"""
    r = np.random.default_rng(seed)
    for z, R, L, w, n in rows:
        for i in range(n):
            a = (i / (n - 1) * 2 - 1) * span; a += pi + r.uniform(-.06, .06); o = V((sin(a), -cos(a) * 1.02, 0)); c = V((0, .030, z)); s = r.choice((-1, 1)); sd = V((o.y, -o.x, 0)) * s; l = L * r.uniform(.85, 1.15)
            lock([c + o * (R - .022), c + o * (R + w * .55 * lift) + V((0, 0, -l * .25)), c + o * (R + w * .15) + sd * w * .7 + V((0, 0, -l * .60)), c + o * (R + w * 1.1 * lift) + sd * w * .2 + V((0, 0, -l * .92)), c + o * (R + w * 1.7 * lift) - sd * w * .5 + V((0, 0, -l * .86))], [w * .75, w * 1.1, w, w * .75, w * .15], m)
def beard(sp, m, w, L, rows=3, span=.92, seed=3, stache=1.):
    """locks living in the face mesh so the jaw moves them"""
    r = np.random.default_rng(seed); out = []
    for j in range(rows):
        n = 13 - 2 * j
        for i in range(n):
            t = (i / (n - 1) * 2 - 1); u = t * (span - .10 * j); v = (-.30 - .42 * (1 - abs(t) ** 2.2) ** .9) - .10 * j * (1 - abs(t)) + (.12 * (abs(t) > .9)); p = surf(cl(u, -.96, .96), v, sp); n_ = V((t * 1.1, -.9 * (1 - .75 * abs(t)), -.15)).normalized(); l = L * (1 - .45 * abs(t)) * r.uniform(.85, 1.1) * (.7 + .25 * j); k = r.uniform(-1, 1)
            out.append(([p + n_ * -.006, p + n_ * w * .9 + V((0, 0, -l * .25)), p + n_ * w * .7 + V((k * w * .5, 0, -l * .65)), p + n_ * w * .4 + V((-k * w * .6, .004, -l))], [w * .7, w * 1.05, w * .85, w * .12], m))
    for sx in (-1, 1): P = [surf(sx * u, v, sp) + V((0, -.004, 0)) for u, v in ((.01, -.27), (.16, -.305), (.36, -.36), (.52, -.46))]; out.append((P + [P[-1] + V((sx * .010, 0, -.004 + .012 * stache))], [w * .5, w * .82, w * .78, w * .5, w * .08], m))
    return out
def gear(objs, x=-.46, y=.30, tilt=0.): return tf(join(objs, 'gear'), m=Matrix.Translation((x, y, 0)) @ Matrix.Rotation(tilt, 4, 'Y'))
# ------------------------------------------------------------------ characters: fill B.parts, return (face, hat objects, gear objects)
def king():
    T = Torso('j_viol', 1.10, .035, 3, 3); T.panel(-.30, .30, .74, 1.17, .004, 's_blue', 1, 3, trim=.0045)
    for z in (.80, .88, .96, 1.04): p = prism('d', [(0, -.027), (.017, 0), (0, .027), (-.017, 0)], .007, 'gold', .0015, 1, 3); skin(tf(p, tuple(T.at(0, z, .006))), ['spine', 'chest'], .035)
    T.belt(.765, .018, 's_grey', .006); bk = props.ring_tube('bk', (0, 0, 0), .026, .005, 'gold', 24, 8, 'y'); skin(tf(bk, tuple(T.at(0, .768, .016))), ['hips', 'spine'])
    sheet('skt', [(.76, .150, .125, .03), (.70, .185, .165, .02), (.66, .20, .20, .0)], 0, 2 * pi, 'j_viol', rep=6, vr=.6, fold=.05, bones=('hips',))
    for s in 'RL': sleeve(s, 'j_viol', [.070, .074, .070, .062, .060, .056, .050, .044], .06, 1, 2); cuff(s, [(.040, -.07), (.054, -.065), (.061, .0), (.058, .004), (.046, -.03)], 'j_gold', FL - .012); ring(s, .056, .0045, FL - .078); ring(s, .062, .0045, FL - .012); B.hand(s, 's_skin', 's_nail'); leg(s, 's_grey', 's_linen', [.100, .112, .122, .112, .085, .066], [.050, .054, .047, .034], .05, 's_black'); shoe(s, 's_black', True)
    # cape: crimson with ermine edge, blue mantle on top
    C = sheet('cape', [(1.16, .135, .105, .055), (1.02, .235, .135, .075), (.82, .265, .125, .095), (.62, .285, .115, .110), (.50, .30, .115, .115)], .95, 2 * pi - .95, 's_red', rep=5, vr=3, fold=.035, bones=ARMB[:3] + ('spine', 'hips'), k=12)
    for i in (0, -1): edge([r[i] for r in C[2:]], .020, bones=ARMB[:3] + ('spine', 'hips'))
    edge(C[-1], .022, bones=('hips', 'spine')); M = sheet('mant', [(1.195, .070, .068, .040), (1.150, .165, .120, .045), (1.080, .246, .160, .040), (1.015, .270, .178, .030)], .22, 2 * pi - .22, 's_blue', rep=5, vr=1, fold=.02, bones=CLV, k=10); edge(M[-1], .019, bones=CLV); [edge([r[i] for r in M], .012, bones=CLV) for i in (0, -1)]; edge([V(p) + V((0, 0, .004)) for p in M[0]], .012, bones=('neck', 'chest'))
    br = [sphere('br', (0, 0, 0), 1, 'gem_r', 16, 10, (.017, .010, .023)), tf(props.ring_tube('br', (0, 0, 0), .021, .005, 'gold', 24, 8, 'y'), m=Matrix.Diagonal((1, 1, 1.25, 1)))]; skin(tf(join(br, 'br'), tuple(T.at(0, 1.145, .026))), ['chest'])
    skull('s_skin'); eyes('s_iris_n'); curls('s_hair_red', [(1.475, .092, .13, .030, 13), (1.43, .100, .15, .030, 14), (1.375, .100, .15, .029, 13)], 4, 2.25)
    for i in range(7): t = i / 6 * 2 - 1; lock([(t * .060, -.040 + .03 * t * t, 1.492), (t * .078, -.098 + .035 * t * t, 1.487), (t * .098, -.106 + .055 * t * t, 1.462), (t * .108 + .012 * (1 if t > 0 else -1), -.088 + .06 * t * t, 1.438)], [.022, .024, .017, .003], 's_hair_red')
    sp = dict(nose=1.15, nw=1.1, ridge=1.3, cheek=1.2, smile=.08, brow=('s_hair_red', .0085, .37, .07, .06), lid=(30, -34)); sp['locks'] = beard(sp, 's_hair_red', .0215, .085, 4, .95)
    return Face('king', sp).build(), [tf(props.crown('c', 1.06, False), m=Matrix.Translation((0, .022, 1.482)) @ Matrix.Rotation(-.06, 4, 'X'))], []
def queen():
    T = Torso('j_crim', .90, 0, 3, 3, 1.115); T.panel(-.62, .62, .74, 1.12, .003, 's_linen', 2, 3, 15, .0045, lambda t: .30 + .70 * t); T.line([T.at(a, 1.12 - .010 * cos(a), .005) for a in np.linspace(-1.5, 1.5, 25)], .0075); T.belt(.772, .013, 'gold')
    for k in range(-3, 4): T.line([T.at(.95 * (1 if k > 0 else -1) + .10 * abs(k), z, .003) for z in np.linspace(.80, 1.10, 14)], .002) if k else None
    br = [sphere('br', (0, 0, 0), 1, 'gem_r', 16, 10, (.017, .010, .023)), tf(props.ring_tube('br', (0, 0, 0), .021, .006, 'gold', 24, 8, 'y'), m=Matrix.Diagonal((1, 1, 1.25, 1)))]; skin(tf(join(br, 'br'), tuple(T.at(0, .775, .014))), ['hips', 'spine'])
    skin(sphere('dc', (0, .040, 1.105), 1, 's_skin_q', 24, 14, (.142, .088, .078)), ['chest'])
    for s in 'RL':
        sleeve(s, 's_linen', [.058, .050, .043, .040, .038, .035, .032, .030], .03, 1, 2, .02); k = [(.030, -.045), (.066, -.02), (.090, .03), (.092, .08), (.076, .125), (.050, .145)]; cuff(s, k, 's_linen', .01, 'uarm', 3, 30); ring(s, .050, .006, .155, 'uarm')
        fl = [[((r * (1 + .10 * sin(5 * a) * q)) * cos(a), (r * (1 + .10 * sin(5 * a) * q)) * sin(a), z + .022 * q * sin(5 * a + 1)) for a in np.linspace(0, 2 * pi, 41)[:-1]] for r, z, q in ((.040, .02, 0), (.046, .07, .2), (.058, .13, .5), (.078, .19, .8), (.100, .235, 1))]
        o = loft('fl', fl, 'j_crim', caps=(False, False), uv01=True); [setattr(l, 'uv', (l.uv.x * 2, l.uv.y)) for l in o.data.uv_layers[0].data]; e = o.modifiers.new('s', 'SOLIDIFY'); e.thickness = .005; apply(o); skin(tf(o, m=along(s, 'farm')), [f'farm_{s}']); skin(tf(tube('fe', fl[-1] + fl[-1][:1], .006, 'gold', 8, None, 3, 3, (False, False)), m=along(s, 'farm')), [f'farm_{s}']); B.hand(s, 's_skin_q', 's_nail_r'); shoe(s, 'j_crim', False, .9)
    R = [((0, .035, .80), .125, .100), ((0, .0, .72), .195, .125), ((0, -.16, .665), .245, .130), ((0, -.36, .625), .262, .135), ((0, -.50, .52), .285, .150), ((0, -.555, .32), .335, .175), ((0, -.575, .05), .385, .215)]
    lap(R, 's_linen', 8, 4, .05); over = [(c, w * 1.045, d * 1.05) for c, w, d in R[:-1]]
    P = bez([r[0] for r in over], 6); K = len(P); t = np.linspace(0, 1, K); q = np.linspace(0, 1, len(over)); rx = np.interp(t, q, [r[1] for r in over]); rn = np.interp(t, q, [r[2] for r in over]); _, TT, _, _ = frames(P); X = V((1, 0, 0))
    for sx in (-1, 1): # overskirt halves opening towards the hem, scalloped gold edge
        rg = [[P[j] + X * sx * rx[j] * cos(a) * (1 + .03 * t[j] * cos(9 * a)) + X.cross(TT[j]).normalized() * rn[j] * sin(a) for a in np.linspace(-1.35, 1.50 - 1.15 * t[j] ** .8, 21)] for j in range(K)]; o = loft('ov', rg, 'j_crim', caps=(False, False), closed=False, uv01=True); [setattr(l, 'uv', (l.uv.x * 3, l.uv.y * 4)) for l in o.data.uv_layers[0].data]
        if sum((p.center - V((0, -.25, .55))).dot(p.normal) for p in o.data.polygons) < 0: o.data.flip_normals()
        e = o.modifiers.new('s', 'SOLIDIFY'); e.thickness = .007; e.offset = 1; apply(o); lb = ['hips', 'thigh_R', 'thigh_L', 'shin_R', 'shin_L']; skin(o, lb, .05); edge([r[-1] for r in rg], .014, 'gold', lb); edge([r[0] for r in rg], .010, 'gold', lb); edge(rg[-1], .015, 'gold', lb); edge(rg[int(K * .62)], .009, 'gold', lb)
    skull('s_skin_q', False, .045); eyes('s_iris_b'); h = 's_hair_gold'
    skin(sphere('hr', (0, .040, 1.392), 1, h, 28, 18, (.110, .108, .124)), ['head'])
    for sx in (-1, 1):
        for i in range(6): f = i / 4 - .25; lock([(sx * .010, -.062 + .02 * f, 1.500 + .004 * i), (sx * (.048 + .012 * f), -.116 + .045 * f, 1.474 - .003 * i), (sx * (.094 + .008 * f), -.082 + .05 * f, 1.425), (sx * (.112 + .006 * f), -.030 + .045 * f, 1.375), (sx * (.100 + .008 * f), -.002 + .045 * f, 1.310 + .008 * f), (sx * .060, .085, 1.300)], [.014, .025, .029, .028, .022, .010], h, flat=.7)
    skin(sphere('bn', (.0, .148, 1.340), 1, h, 20, 14, (.058, .046, .052)), ['head']); [skin(tf(props.ring_tube('nt', (0, 0, 0), .054, .003, 'gold', 24, 6, 'y'), m=Matrix.Translation((0, .150, 1.340)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(b, 4, 'X')), ['head']) for a, b in ((0, 0), (.9, .3), (-.9, .3), (0, 1.2), (1.5, 0))]
    for sx in (-1, 1): skin(sphere('er', (sx * .094, -.020, 1.312), .0085, 'gem_r', 10, 8), ['head']); skin(sphere('er', (sx * .094, -.020, 1.325), .0045, 'gold', 8, 6), ['head'])
    nl = [V((.092 * sin(a), .034 - .092 * cos(a), 1.170 - .030 * (1 + cos(a)) / 2)) for a in np.linspace(0, 2 * pi, 41)]; skin(tube('nk', nl, .0045, 'gold', 8, None, 3, 3), ['chest']); skin(sphere('pd', nl[0] + V((0, -.006, -.014)), .012, 'gem_r', 12, 8), ['chest'])
    sp = dict(nose=.72, nw=.80, ridge=.4, cheek=.95, chin=.8, jaw=-.09, smile=.09, lips=1.4, lash=1, brow=(h, .0040, .40, .075, .02), lid=(34, -36), slant=-6)
    return Face('queen', sp).build(), [tf(props.crown('c', .74, False), m=Matrix.Translation((0, .020, 1.502)) @ Matrix.Rotation(-.08, 4, 'X'))], []
def knight():
    T = Torso('s_steel', 1.14, .012, 2, 2); [T.line([T.at(a * (.45 + .55 * t), .80 + .33 * t, .003) for t in np.linspace(0, 1, 16)], .0055) for a in (-.55, .55)]; T.line([T.at(a, 1.125 + .012 * abs(a), .004) for a in np.linspace(-1.3, 1.3, 25)], .007); T.belt(.785, .010, 'gold'); T.line([T.at(0, z, .010 * sin(pi * (z - .80) / .34)) for z in np.linspace(.80, 1.13, 16)], .004, 's_steel')
    for i in range(3): z = .765 - i * .035; sheet('fd', [(z + .012, .152 + .016 * i, .122 + .018 * i, .03 - .006 * i), (z - .032, .175 + .018 * i, .148 + .022 * i, .02 - .008 * i)], 0, 2 * pi, 's_steel', rep=4, vr=.4, bones=('hips',))
    E = sheet('ml', [(.695, .195, .185, .01), (.655, .225, .245, -.02), (.635, .235, .29, -.05)], 0, 2 * pi, 's_mail', rep=9, vr=1, bones=('hips', 'thigh_R', 'thigh_L'), fold=.02)
    skin(lathe('gg', [(.098, 1.135), (.082, 1.155), (.070, 1.185), (.068, 1.215), (.071, 1.245), (.076, 1.262), (.068, 1.264)], 's_steel', 30, 3, 3, (0, .038, 0)), ['chest', 'neck'], .04); skin(props.ring_tube('gr', (0, .038, 1.262), .076, .0055, 'gold', 32, 8), ['neck'])
    for s in 'RL':
        sx = -1 if s == 'R' else 1; sleeve(s, 's_steel', [.060, .064, .058, .050, .050, .054, .050, .042], .05, 2, 2, 0)
        for t, k in ((.10, 1.0), (.14, .93), (.18, .86)): cuff(s, [(.048 * k, .030), (.068 * k, .018), (.070 * k, -.018), (.060 * k, -.030)], 's_steel', t, 'uarm')
        pd = [[((.098 * sin(ph)) * (1 + .10 * (sin(a) * sx > 0)) * cos(a), .104 * sin(ph) * sin(a), .100 * cos(ph)) for a in np.linspace(0, 2 * pi, 33)[:-1]] for ph in np.linspace(.02, 1.60, 12)]; o = loft('pd', pd, 's_steel', 3, 3, caps=(True, False), flip=True); e = o.modifiers.new('s', 'SOLIDIFY'); e.thickness = .006; apply(o); M = Matrix.Translation(V(ARM[s][1]) + V((sx * .012, 0, .004))) @ Matrix.Rotation(sx * .62, 4, 'Y'); w = [f'clav_{s}', f'uarm_{s}']
        skin(tf(o, m=M), w, .05); skin(tf(tube('pr', [V(p) for p in pd[-1]] + [V(pd[-1][0])], .0062, 'gold', 8, None, 3, 3, (False, False)), m=M), w, .05); skin(tf(sphere('el', (0, 0, 0), .058, 's_steel', 18, 12), m=Matrix.Translation(ARM[s][2])), [f'farm_{s}', f'uarm_{s}'], .03); skin(tf(props.ring_tube('eg', (0, 0, 0), .060, .005, 'gold', 26, 8), m=along(s, 'farm', .0)), [f'farm_{s}'])
        cuff(s, [(.038, -.10), (.048, -.095), (.052, -.05), (.066, .0), (.063, .002), (.042, -.03)], 's_steel', FL - .025); ring(s, .066, .005, FL - .025); B.hand(s, 's_steel', 's_steel')
        leg(s, 's_steel', 's_steel', [.085, .088, .084, .078, .068, .060], [.055, .060, .050, .038], 0); L = LEG[s]; skin(sphere('kn', V(L[1]) + V((0, -.012, .010)), 1, 'gold', 18, 12, (.078, .070, .072)), [f'shin_{s}', f'thigh_{s}'], .04); shoe(s, 's_steel')
        for i in range(3): p = V(L[2]).lerp(V(L[3]), .25 + .25 * i) + V((0, -.02, .012)); skin(tf(props.ring_tube('sb', (0, 0, 0), .048 - .003 * i, .004, 's_steel', 20, 6, 'y'), tuple(p)), [f'foot_{s}'])
    # helmet: skull, pointed visor with a slit, crest, plume
    hy = .020; rad = lambda z: max(0, 1 - ((z - 1.392) / .142) ** 2) ** .5
    def hel(a, z, off=0, vis=0): r = rad(z) if z > 1.392 else 1 - .20 * ((1.392 - z) / .13) ** 1.5; k = max(0, cos(a)) ** 3 * vis; return V(((.110 + off) * r * sin(a), hy - (.124 + off + .030 * k * (1 - .6 * abs(z - 1.37) / .1)) * r * cos(a), z))
    o = loft('hl', [[hel(a, z) for a in np.linspace(0, 2 * pi, 41)[:-1]] for z in list(np.linspace(1.262, 1.392, 7)) + [1.392 + .1415 * sin(t) for t in np.linspace(.12, pi / 2, 10)]], 's_steel', 3, 3, caps=(False, True)); skin(o, ['head'])
    vz = lambda a, k: (1.288 + .028 * abs(a) / 1.35) + (.152 - .030 * abs(a) / 1.35) * k; A = np.linspace(-1.35, 1.35, 37)
    o = loft('vs', [[hel(a, vz(a, k), .007, 1) for a in A] for k in np.linspace(0, 1, 14)], 's_steel', 3, 3, caps=(False, False), closed=False); e = o.modifiers.new('s', 'SOLIDIFY'); e.thickness = .005; apply(o); skin(o, ['head'])
    ez = EYE.z; A2 = np.linspace(-.98, .98, 27); skin(loft('sl', [[hel(a, ez + dz * (1 - (a / 1.05) ** 4), .0140, 1) for a in A2] for dz in (-.0105, .0105)], 'dark', caps=(False, False), closed=False), ['head'])
    for dz in (-.0125, .0125): skin(tube('sr', [hel(a, ez + dz * (1 - (a / 1.05) ** 4) + .0003, .0135, 1) for a in A2], .0040, 's_steel', 8, None, 3, 3), ['head'])
    for sx in (-1, 1):
        for i in range(3):
            for j in range(3): p = hel(sx * (.22 + .20 * i), 1.312 + .017 * j + .004 * i, .0136, 1); n = V((p.x, p.y - hy, 0)).normalized(); d = lathe('bh', [(.0042, 0), (.0001, .0006)], 'dark', 10); skin(tf(d, m=Matrix.Translation(p) @ V((0, 0, 1)).rotation_difference(n).to_matrix().to_4x4()), ['head'])
        skin(tf(lathe('pv', [(.021, 0), (.021, .006), (.012, .011), (.0001, .013)], 'gold', 20, 3, 3), m=Matrix.Translation((sx * .113, hy, 1.385)) @ Matrix.Rotation(sx * pi / 2, 4, 'Y')), ['head'])
        # glint of the eyes in the slit
        skin(sphere('gl', hel(sx * .30, ez, .0135, 1), 1, 's_iris_b', 10, 8, (.0085, .004, .0045)), [f"eye_{'R' if sx < 0 else 'L'}"])
    skin(tube('vr', [hel(a, vz(a, 1), .010, 1) for a in A], .005, 'gold', 8, None, 3, 3), ['head']); skin(tube('hb', [hel(a, 1.264, .001) for a in np.linspace(0, 2 * pi, 41)], .006, 'gold', 8, None, 3, 3), ['head'])
    cr = [V((0, hy - (.132) * cos(t), 1.392 + .150 * sin(t))) for t in np.linspace(.85, 2.7, 22)]; skin(tube('cr', cr, lambda t: (.016 * sin(pi * min(1, .15 + t * .85)) ** .5, .0045), 's_steel', 10, None, 3, 3), ['head'])
    r = np.random.default_rng(2)
    for i in range(9): k = (i - 4) / 4; lock([(0, .060, 1.515), (k * .016, .085, 1.585 + .012 * r.uniform(-1, 1)), (k * .040, .150 + .012 * abs(k), 1.600 - .02 * abs(k)), (k * .058, .205, 1.530 - .02 * r.uniform(0, 1)), (k * .062, .215, 1.430 + .03 * abs(k))], [.008, .017, .021, .017, .003], 's_feather', flat=.45)
    h = [tube('p', [(0, 0, 0), (0, 0, 1.70)], .012, 'wood', 10, None, 2, 2), lathe('f', [(.012, 1.52), (.018, 1.53), (.018, 1.63), (.024, 1.64), (.014, 1.70)], 'gold', 14, 3, 3), tube('t', [(0, 0, 1.70), (0, 0, 2.05)], lambda t: .013 * (1 - t) + .0005, 's_steel', 4, None, 3, 3, smooth=False)]
    h.append(prism('ax', [(.0, 1.72), (.05, 1.74), (.13, 1.66), (.165, 1.75), (.16, 1.86), (.115, 1.95), (.055, 1.85), (0, 1.87)], .010, 's_steel', .003, 1, 3)); h.append(prism('sp', [(0, 1.75), (0, 1.85), (-.05, 1.84), (-.14, 1.76), (-.05, 1.77)], .012, 's_steel', .003, 1, 3)); return None, [], h
def bishop():
    T = Torso('s_red', 1.16, .045, 3, 3)
    for sx in (-1, 1): T.panel(sx * .20, sx * .62, .70, 1.16, .006, 's_cream', 1, 3, trim=.004)
    def cross(c, s, m, d=.004, bn=('chest', 'spine')): skin(tf(join([box('x', (0, 0, 0), (s * .24, d, s), m, .0008, 3), box('x', (0, 0, s * .14), (s * .66, d, s * .24), m, .0008, 3)], 'x'), tuple(c)), list(bn), .035)
    for sx in (-1, 1): [cross(T.at(sx * .40, z, .010), .052, 's_red', .006) for z in (.80, .97)]
    for i in range(7): skin(sphere('bt', T.at(0, .74 + i * .046, .004), .0065, 'gold', 10, 8), ['hips', 'spine', 'chest'], .035)
    M = sheet('yk', [(1.205, .072, .070, .038), (1.16, .165, .122, .045), (1.10, .225, .148, .045)], 0, 2 * pi, 's_cream', rep=6, vr=1, bones=CLV); edge(M[-1] + M[-1][:1], .006, 'gold', CLV, .05, .006); skin(lathe('cl', [(.060, 1.185), (.062, 1.215), (.057, 1.236), (.050, 1.232)], 'white', 28, 3, 3, (0, .036, 0)), ['neck', 'chest'], .04)
    cross((0, T.at(0, .985, .030).y, .975), .088, 'gold', .010, ('chest',)); ch = [T.at(a, 1.02 + .15 * abs(a / .75) ** .9, .036 + .012 * abs(a)) for a in np.linspace(-.75, .75, 25)]; skin(tube('ch', ch, .0036, 'gold', 8, None, 3, 3), ['chest'])
    for s in 'RL': sleeve(s, 's_linen', [.050, .050, .046, .044, .044, .042, .040, .037], .02, 1, 2, .03); A = ARM[s]; sx = -1 if s == 'R' else 1; u, e, w = V(A[1]), V(A[2]), V(A[3]); skin(limb('bs', [(sx * .11, .05, 1.09), u, u.lerp(e, .5) + V((sx * .008, 0, -.004)), e + V((0, 0, -.010)), e.lerp(w, .30), e.lerp(w, .58)], [.080, .088, .088, .088, .092, .098, .104, .106], 's_red', 2, 2, 24, 7, wr=.035, caps=(True, False)), [f'clav_{s}', f'uarm_{s}', f'farm_{s}'], .022); ring(s, .104, .006, FL * .57); B.hand(s, 's_skin', 's_nail'); shoe(s, 's_black')
    lap([((0, .03, .78), .165, .130), ((0, -.03, .72), .215, .140), ((0, -.20, .670), .240, .125), ((0, -.38, .630), .245, .125), ((0, -.50, .52), .245, .125), ((0, -.540, .32), .265, .135), ((0, -.555, .08), .285, .150)], 's_linen', 7, 3, .05); lap([((0, .03, .80), .172, .140), ((0, -.03, .735), .225, .150), ((0, -.20, .685), .252, .135), ((0, -.38, .645), .258, .135), ((0, -.50, .52), .262, .138), ((0, -.525, .40), .268, .142)], 's_red', 6, 3, .035); lap([((0, -.545, .20), .290, .160), ((0, -.553, .13), .302, .168), ((0, -.558, .06), .310, .175)], 's_pink', 7, 1, .05)
    skull('s_skin'); eyes('s_iris_b')
    for sx in (-1, 1):
        for i in range(6): f = i / 5; a = 1.25 + 1.7 * f; o = V((sx * sin(a), -cos(a), 0)); c = V((0, .030, 1.40)); lock([c + o * .085 + V((0, 0, .035)), c + o * .118 + V((0, 0, .012)), c + o * .114 + V((0, .006 * sx, -.022)), c + o * .126 + V((0, 0, -.046))], [.016, .023, .020, .004], 's_hair_white')
    z0 = 1.448
    def mit(a, t, off=0): h = .115 + .165 * abs(cos(a)) ** 1.6; k = (1 + .16 * sin(pi * min(1, t * 1.05)) - .10 * t); q = 1 - .93 * max(0, t) ** 2.4; return V(((.110 + off) * k * sin(a), .020 - ((.120 + off) * k * q + off * t) * cos(a), z0 + h * t))
    ob = loft('mt', [[mit(a, t) for a in np.linspace(0, 2 * pi, 57)[:-1]] for t in np.linspace(0, 1, 16)], 's_cream', caps=(False, True), uv01=True); [setattr(l, 'uv', (l.uv.x * 5, l.uv.y * 2)) for l in ob.data.uv_layers[0].data]; hat = [ob]
    bd = lambda t0, t1, m, off: loft('mb', [[mit(a, (t0 + (t1 - t0) * k / 3) * .115 / (.115 + .165 * abs(cos(a)) ** 1.6), off) for a in np.linspace(0, 2 * pi, 57)[:-1]] for k in range(4)], m, 4, 4, caps=(False, False)); hat += [bd(0, .42, 's_red', .003), bd(-.03, .05, 'gold', .006), bd(.38, .46, 'gold', .006)]
    for y in (0, pi): st = lambda x0, x1, m, off: loft('ms', [[mit(y + math.asin(cl(x / .125, -.9, .9)), t, off) for x in np.linspace(x0, x1, 7)] for t in np.linspace(.12, .97, 18)], m, 4, 4, caps=(False, False), closed=False, flip=False); hat += [st(-.021, .021, 's_red', .004), st(-.025, -.020, 'gold', .006), st(.020, .025, 'gold', .006)]
    for i in range(4): p = mit(0, .28 + .17 * i, .008); hat.append(tf(prism('dm', [(0, -.013), (.010, 0), (0, .013), (-.010, 0)], .005, 'gold', .001, 1, 3), tuple(p)))
    for a in (-.75, -.38, .38, .75): hat.append(sphere('gm', mit(a, .21 * .115 / (.115 + .165 * abs(cos(a)) ** 1.6), .004), .0095, 'gem_b' if abs(a) > .5 else 'gem_g', 10, 8))
    sp = dict(nose=1.25, nw=1.15, ridge=.9, cheek=1.35, chin=1.1, smile=.12, brow=('s_hair_white', .0075, .41, .06, -.03), lid=(24, -32), slant=6)
    cz = [tube('p', bez([(0, 0, 0), (0, 0, .9), (0, 0, 1.58), (.012, 0, 1.70), (.055, 0, 1.80), (.075, 0, 1.92), (.030, 0, 2.03), (-.065, 0, 2.04), (-.125, 0, 1.96), (-.115, 0, 1.87), (-.06, 0, 1.85), (-.035, 0, 1.90)], 8), lambda t: .0135 - .003 * t, 'gold', 12, None, 3, 3)] + [lathe('k', [(.014, z), (.026, z + .012), (.026, z + .026), (.014, z + .038)], 'gold', 16, 3, 3) for z in (1.54, 1.60)] + [sphere('k', (0, 0, 1.589), .021, 'gem_r', 14, 10)]
    return Face('bishop', sp).build(), hat, cz
def executioner():
    T = Torso('s_grey', 1.20, .025, 2, 3); T.belt(.775, .022, 'leather', .008); skin(tf(join([box('b', (0, 0, z), (.066, .010, .009), 'iron', .002) for z in (-.022, .022)] + [box('b', (x, 0, 0), (.009, .010, .052), 'iron', .002) for x in (-.029, .029)], 'bk'), tuple(T.at(0, .782, .018))), ['hips', 'spine'], .035)
    st = [T.at(a, 1.16 - .52 * (a / .9 + 1) / 2 * .8, .008) for a in np.linspace(-.9, .9, 25)]; T.line(st, (.016, .005), 'leather'); [skin(sphere('sd', st[i] + V((0, -.006, 0)), .006, 'iron', 8, 6), ['spine', 'chest'], .035) for i in range(2, 24, 4)]
    sheet('tn', [(.77, .185, .155, .03), (.70, .222, .205, .015), (.655, .240, .265, -.02), (.63, .245, .30, -.05)], 0, 2 * pi, 's_grey', rep=6, vr=1, fold=.05, bones=('hips', 'thigh_R', 'thigh_L'))
    for s in 'RL':
        sleeve(s, 's_skin_x', [.080, .088, .084, .062, .066, .062, .048, .038], .0, 1, 1, 0); cuff(s, [(.050, -.055), (.098, -.030), (.100, .010), (.094, .030), (.088, .028)], 's_grey', .02, 'uarm'); cuff(s, [(.034, -.075), (.049, -.070), (.050, -.03), (.044, .0), (.038, .004)], 'leather', FL - .01); ring(s, .050, .0045, FL - .078, m='iron'); [skin(tf(sphere('sp', (.052 * cos(a), .052 * sin(a), 0), .0065, 'iron', 8, 6), m=along(s, 'farm', FL - .05)), [f'farm_{s}']) for a in np.linspace(0, 2 * pi, 9)[:-1]]
        B.hand(s, 's_skin_x', 's_nail', ('leather', .118)); leg(s, 's_maroon', 's_maroon', [.092, .094, .090, .080, .068, .060], [.054, .060, .050, .042], .02); L = LEG[s]; skin(limb('bt', [V(L[1]).lerp(V(L[2]), .50) + V((0, .016, 0)), V(L[1]).lerp(V(L[2]), .8), V(L[2])], [.074, .066, .058, .054], 'leather', 2, 1, 20, 7, wr=.05), [f'shin_{s}']); shoe(s, 'leather', False, 1.12, .02)
    skull('s_skin_x', True, .066); eyes('s_iris_r', True)
    sp = dict(nose=1.35, nw=1.35, ridge=1.3, cheek=1.1, chin=1.9, jaw=.13, smile=.05, lid=(20, -26), slant=-10); sp['mask'] = 1; m = 's_black'
    # hood: front mask follows the face with eye holes, back wraps the skull, long crumpled tip
    nu, nv = 61, 34; vs, f, uv = [], [], []
    for j in range(nv):
        for i in range(nu): u = i / (nu - 1) * 2 - 1; v = -.19 - .16 * abs(u) ** 1.5 + (1.19 + .16 * abs(u) ** 1.5) * j / (nv - 1); p = surf(u, v, sp, False); vs.append(p + V((u * .006, -.0062 - .003 * g(u, 0, .3), 0))); uv.append((u * 1.2, v * 1.5))
    for j in range(nv - 1):
        for i in range(nu - 1):
            a = j * nu + i; q = [a, a + 1, a + nu + 1, a + nu]; c = sum((vs[k] for k in q), V()) / 4; e = ((abs(c.x) - EYE.x) / .0195) ** 2 + ((c.z - EYE.z - .1 * (abs(c.x) - EYE.x)) / .0125) ** 2
            if e > 1: f.append(q)
    skin(obj('mk', vs, f, m, uv), ['head'])
    for sx in (-1, 1):
        P = []
        for k in range(25): a = 2 * pi * k / 24; x = EYE.x + .0195 * cos(a); z = EYE.z + .0125 * sin(a) + .00195 * cos(a); w = surf(.5, (z - FC.z) / H, sp, False).x / .5; p = surf(x / w, (z - FC.z) / H, sp, False); P.append(V((sx * x, p.y - .0072, z)))
        skin(tube('eh', P, .0036, 'leather', 8, None, 3, 3, (False, False)), ['head'])
    skin(tube('me', [vs[i] for i in range(nu)], .0045, 'leather', 8, None, 3, 3), ['head'])
    vs, f, uv = [], [], []; hc = V((0, .030, 1.385))
    for j in range(24):
        ph = pi * j / 23 * .80
        for i in range(41): th = 2 * pi * i / 40; r = sin(ph); vs.append(hc + V((.117 * r * sin(th), -.124 * r * cos(th) + .006, .136 * cos(ph)))); uv.append((i / 40 * 3, j / 23 * 2))
    for j in range(23):
        for i in range(40): a = j * 41 + i; q = [a, a + 1, a + 42, a + 41]; c = sum((vs[k] for k in q), V()) / 4; (f.append(q) if not (c.y < -.030 and (c.x / .100) ** 2 + ((c.z - 1.355) / .118) ** 2 < 1) else None)
    o = obj('hd', vs, f, m, uv); (o.data.flip_normals() if sum((p.center - hc).dot(p.normal) for p in o.data.polygons) < 0 else None); e = o.modifiers.new('s', 'SOLIDIFY'); e.thickness = .006; e.offset = -1; apply(o); skin(o, ['head', 'neck'], .03)
    skin(limb('tp', [(0, .035, 1.455), (.004, .045, 1.555), (.012, .075, 1.655), (.050, .125, 1.715), (.105, .165, 1.690), (.130, .180, 1.610)], [.106, .092, .080, .066, .054, .040, .026, .008], m, 3, 5, 22, 9, wr=.10), ['head'])
    S = sheet('hs', [(1.27, .098, .100, .035), (1.21, .110, .100, .040), (1.15, .195, .130, .045), (1.08, .245, .160, .045)], 0, 2 * pi, m, rep=5, vr=1, fold=.05, bones=CLV + ('neck',), k=7); edge(S[-1] + S[-1][:1], .006, 'leather', CLV)
    ax = [tube('p', [(0, 0, 0), (0, 0, 1.75)], lambda t: .017 - .002 * t, 'wood', 12, None, 2, 2), lathe('f', [(.017, 1.50), (.026, 1.505), (.026, 1.70), (.017, 1.705)], 'iron', 14, 3, 3)]
    ax.append(prism('bl', [(.015, 1.54), (.10, 1.50), (.20, 1.37), (.262, 1.50), (.275, 1.63), (.255, 1.76), (.205, 1.87), (.11, 1.72), (.015, 1.68)], .016, 's_steel', .004, 1, 3)); ax.append(prism('bk', [(-.015, 1.56), (-.015, 1.66), (-.07, 1.65), (-.07, 1.57)], .03, 'iron', .004, 1, 3)); return Face('exec', sp).build(), [], ax
def peasant():
    T = Torso('s_linen', 1.0, .010, 2, 3); br = 'leather'; bn = ('chest', 'spine', 'hips', 'clav_R', 'clav_L')
    vs = Torso(None, 1.07, .012); o = loft('ve', [[vs.at(a, z, .010) for a in np.linspace(.13 + .28 * cl((z - .95) / .2) ** 1.5, 2 * pi - .13 - .28 * cl((z - .95) / .2) ** 1.5, 45)] for z in np.linspace(.70, 1.155, 24)], 's_brown', caps=(False, False), closed=False, uv01=True); T.uv(o, 4, 3); e = o.modifiers.new('s', 'SOLIDIFY'); e.thickness = .010; apply(o); skin(o, ['hips', 'spine', 'chest', 'clav_R', 'clav_L'], .035)
    for i in range(5):
        z = .84 + i * .048; L, R = vs.at(-.17 - .02 * i, z, .016), vs.at(.17 + .02 * i, z, .016); L2, R2 = vs.at(-.17 - .02 * i, z + .040, .016), vs.at(.17 + .02 * i, z + .040, .016)
        for a, b in ((L, R2), (R, L2)): T.line([a, a.lerp(b, .5) + V((0, -.004, 0)), b], .0026, 's_rope')
    skt = sheet('vs', [(.775, .150, .122, .03), (.70, .182, .165, .02), (.665, .198, .205, .0)], .18, 2 * pi - .18, 's_brown', rep=6, vr=1, fold=.03, bones=('hips',)); rp = [[T.at(a, .770 + .010 * cos(a) + .006 * sin(14 * a + ph), .018 + .005 * cos(14 * a + ph)) for a in np.linspace(0, 2 * pi, 121)] for ph in (0, pi)]; [T.line(p, .0075, 's_rope') for p in rp]
    kn = T.at(0, .772, .026); skin(sphere('kt', kn, .020, 's_rope', 12, 8, (1.2, .8, 1)), ['hips']); [skin(limb('ke', [kn, kn + V((x * .03, -.022, -.03)), kn + V((x * .045, -.030, -.10))], [.009, .009, .011], 's_rope', 1, 2, 10, 6), ['hips']) for x in (-1, .6)]
    C = sheet('co', [(1.235, .072, .070, .032), (1.20, .092, .086, .036), (1.165, .125, .104, .042)], .30, 2 * pi - .30, 's_linen', rep=3, vr=.5, bones=('chest', 'neck'), thick=.008)
    for s in 'RL':
        sleeve(s, 's_linen', [.062, .076, .080, .070, .072, .070, .058, .040], .065, 1, 2, .07); cuff(s, [(.036, -.080), (.049, -.078), (.050, -.03), (.046, .0), (.038, .002)], 's_brown', FL - .012); ring(s, .049, .004, FL - .080, m='s_rope'); B.hand(s, 's_skin', 's_nail'); sx = -1 if s == 'R' else 1; o = tf(props.ring_tube('ar', (0, 0, 0), .080, .012, 's_brown', 26, 8), m=along(s, 'uarm', -.005)); skin(o, [f'clav_{s}', f'uarm_{s}'], .04)
        leg(s, 's_maroon', 's_linen', [.092, .100, .108, .106, .092, .070], [.050, .054, .045, .036], .06, 's_ochre', .06); L = LEG[s]; a, b = V(L[1]).lerp(V(L[2]), .30), V(L[2]) + V((0, 0, .02)); P = [a.lerp(b, k / 40) + V((cos(k * .63), sin(k * .63) * 1.0, 0)) * (.060 - .018 * k / 40) + V((0, .014 * sin(pi * k / 40), 0)) for k in range(41)]; skin(tube('wr', P, (.0085, .0035), 's_ochre', 8, None, 3, 3), [f'shin_{s}']); shoe(s, 's_ochre', False, 1.0, .012)
    skull('s_skin'); eyes('s_iris_n'); h = 's_hair_brown'; skin(sphere('hr', (0, .042, 1.400), 1, h, 24, 16, (.106, .104, .120)), ['head']); r = np.random.default_rng(8)
    curls(h, [(1.455, .096, .12, .024, 14), (1.40, .102, .125, .023, 13)], 6, 2.05, .8)
    for i in range(9): t = i / 8 * 2 - 1; k = r.uniform(-.006, .006); lock([(.030 + t * .030, .005, 1.525), (.010 + t * .070, -.070 + .02 * t * t, 1.518 + k), (-.006 + t * .098, -.110 + .045 * t * t, 1.482 + k), (-.004 + t * .116, -.098 + .075 * t * t, 1.440 + k + .008 * (1 - abs(t)))], [.014, .022, .020, .003], h)
    sp = dict(nose=1.05, nw=1.05, ridge=1.0, cheek=1.0, smile=.06, brow=(h, .0070, .39, .06, .0), lid=(32, -34)); sp['locks'] = beard(sp, h, .0165, .042, 3, .94, 5, .4)
    fk = [tube('p', [(0, 0, 0), (0, 0, 1.55)], .0125, 'wood', 10, None, 2, 2), lathe('f', [(.013, 1.46), (.020, 1.47), (.018, 1.56), (.010, 1.58)], 'iron', 12, 3, 3)] + [tube('t', bez([(0, 0, 1.55), (x * .6, 0, 1.575), (x, 0, 1.64), (x * 1.05, -.015, 1.88)], 7), lambda t: .0095 * (1 - t ** 3) + .001, 's_steel', 8, None, 3, 3) for x in (-.085, 0, .085)]
    return Face('peasant', sp).build(), [], fk
BUILD = dict(king=king, queen=queen, knight=knight, bishop=bishop, exec=executioner, peasant=peasant)
def light(o, limit):
    """collapse to a triangle budget; eight players share the table"""
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > limit: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = limit / n; m.use_collapse_triangulate = True; apply(o)
    if o.data.has_custom_normals: # stale after the collapse: shows as facets
        bpy.context.view_layer.objects.active = o; bpy.ops.mesh.customdata_custom_splitnormals_clear()
    return o
def rigid(objs, name, bone):
    n = len(B.parts); o = skin(join(objs, name), [bone]); del B.parts[n:]; return o
def armature():
    ad = bpy.data.armatures.new('skin_rig'); arm = bpy.data.objects.new('skin_rig', ad); bpy.context.scene.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
    for n, (h, t, p) in J.items(): b = ad.edit_bones.new(n); b.head = h; b.tail = t; b.parent = ad.edit_bones[p] if p else None
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
    return arm
def build(names=ORDER):
    reset(); out = []
    for n in names:
        B.parts.clear(); f, hat, gr = BUILD[n](); body = light(join(list(B.parts), 'body_' + n), 42000 if n in ('king', 'peasant') else 32000); objs = [body] + ([f] if f else []) + ([light(rigid(hat, 'hat_' + n, 'head'), 4500)] if hat else []) + ([rigid([gear(gr)], 'gear_' + n, 'root')] if gr else []); out += objs
        print(n, 'tris', [(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), len(o.data.materials)) for o in objs])
    arm = armature()
    for o in out: o.parent = arm; m = o.modifiers.new('Armature', 'ARMATURE'); m.object = arm
    return arm, out
if __name__ == '__main__':
    a = sys.argv[1:]; path = a[0] if a else ROOT + '/public/models/skins.glb'; arm, objs = build(a[1].split(',') if len(a) > 1 else ORDER)
    import skins_anim; skins_anim.make(arm)
    export(path, [arm] + objs, export_animations=True, export_animation_mode='ACTIONS', export_def_bones=True, export_morph=True, export_morph_normal=True, export_force_sampling=True, export_frame_step=2, export_optimize_animation_size=True, export_apply=False, export_skins=True, export_influence_nb=4, export_nla_strips=True)
