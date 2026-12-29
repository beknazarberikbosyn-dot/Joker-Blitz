"""Рождественские скины: Санта, эльф, северный олень, снеговик, Бурчун (лохматый тролль в вязаном колпаке, обмотанный гирляндой), Крампус, белый медведь.
usage: xmas_skins.py [out.glb] [имя,имя]   Скелет, лица и клипы те же, что в skins.py."""
import os
os.environ['JB_EDITION'] = 'xmas'
from common import *
import skins as K, jester as B, props, xmas_props as X
from skins import V, J, ARM, LEG, FC, EYE, ER, FL, Torso, Face, limb, skin, skull, sheet, edge, sleeve, along, cuff, ring, shoe, leg, lap, lock, curls, beard, gear, cl, g, cmat, CLV, ARMB
TR, R3 = X.TR, X.R3
ORDER = ['santa', 'elf', 'deer', 'snowman', 'grump', 'krampus', 'bear']
BASE.update({'s_green': ('1d6b35', .8, 0), 'f_brown': ('6f4629', .95, 0), 'f_cream': ('e6d8bf', .95, 0), 'f_white': ('f2f2ef', .95, 0), 'f_black': ('1d1918', .95, 0), 'f_plum': ('57377a', .95, 0), 'f_lilac': ('9d7fc0', .95, 0), 's_snow': ('f3f8fc', .8, 0), 's_bark': ('4a2f1d', .9, 0), 's_carrot': ('e0691c', .6, 0), 's_horn': ('8b8680', .5, 0), 's_antler': ('b98c5a', .6, 0),
             's_tongue': ('d4486a', .35, 0), 's_ember': ('ff5a14', .6, 0), 's_cigar': ('5b3118', .8, 0), 's_ash': ('9a958f', .9, 0), 's_iris_g': ('2f8f6a', .2, 0), 's_iris_y': ('e8b020', .2, 0), 's_skin_k': ('8d6f5c', .6, 0), 's_skin_d': ('6f4629', .7, 0), 's_skin_g': ('57377a', .7, 0), 's_nose': ('0d0a0b', .15, 0), 's_nose_g': ('8a3d78', .35, 0), 's_hat': ('8a4a22', .8, 0), 's_ice': ('8fc3e0', .7, 0)})
# ------------------------------------------------------------------ морда: лицо человека с вытянутой серединой
_surf = K.surf
def surf(u, v, sp, eyes=True):
    p = _surf(u, v, sp, eyes); m = sp.get('muz')
    if m: d, wu, vc, wv = m; k = d * g(u, 0, wu) ** .9 * g(v, vc, wv); p.y -= k; p.z -= k * sp.get('droop', .15)
    r = sp.get('round')
    if r: p.x *= 1 + r * g(v, -.45, .5); p.y -= r * .012 * g(v, -.6, .35)
    return p
K.surf = surf
# ------------------------------------------------------------------ мех и детали
def tufts(pts, L, w, m, bones, seed=1, down=.75, flat=.55, n=6, sub=2, jit=.35):
    """клочья меха: (точка, нормаль) -> загнутые вниз пряди"""
    r = np.random.default_rng(seed)
    for p, q in pts:
        p, q = V(p), V(q).normalized(); l = L * r.uniform(1 - jit, 1 + jit); s = V((r.uniform(-1, 1), r.uniform(-1, 1), 0)) * .30; w_ = w; d = (q * (1 - down) * .7 + V((0, 0, -1)) * down + s).normalized(); a, b = p - q * w * .4, p + q * w * .7 + d * l * .35; lock([a, b, p + q * w * .35 + d * l], [w * .75, w * .82, w * .03], m, bones, flat, n, sub)
def shag(T, z0, z1, rows, n, L, w, m, a0=-pi, a1=pi, seed=1, off=-.004, **k):
    pts = []
    for j in range(rows):
        z = z0 + (z1 - z0) * j / max(1, rows - 1)
        for i in range(n): a = a0 + (a1 - a0) * (i + .5 * (j % 2)) / n; p = T.at(a, z, off); q = T.at(a, z, off + .05) - p; pts.append((p, q))
    tufts(pts, L, w, m, ('hips', 'spine', 'chest'), seed, **k)
def armshag(s, L, w, m, seed=1, n=6, rows=5, t0=.05, t1=.95, r=.055, low=True):
    A = ARM[s]; rg = np.random.default_rng(seed)
    for bone, a, b in ((f'uarm_{s}', V(A[1]), V(A[2])), (f'farm_{s}', V(A[2]), V(A[3]))):
        d = (b - a).normalized(); x = d.orthogonal().normalized(); y = d.cross(x)
        for j in range(rows):
            for i in range(n): t = t0 + (t1 - t0) * (j + .5 * (i % 2)) / rows; q = x * cos(2 * pi * i / n + j) + y * sin(2 * pi * i / n + j); rr = r * (1.15 - .35 * t if bone[0] == 'u' else .95 - .30 * t); tufts([(a.lerp(b, t) + q * rr, q)], L * rg.uniform(.8, 1.1), w, m, (bone,), int(rg.integers(1e6)), .55)
def ruff(m, L, w): # грива вокруг шеи
    for j, (z, R) in enumerate(((1.285, .070), (1.245, .080), (1.205, .098), (1.175, .125))): tufts([(V((R * sin(a), .034 - R * cos(a), z)), V((sin(a), -cos(a), 0))) for a in np.linspace(0, 2 * pi, 17 + 2 * j)[:-1] + j * .2], L, w, m, ('neck', 'chest'), 20 + j, .78)
def hoof(s, m='s_nose', r=1.):
    L = LEG[s]; an, toe = V(L[2]), V(L[3])
    for k in (-1, 1): skin(tf(lathe('hf', [(.0001, 0), (.034 * r, 0), (.036 * r, .012), (.026 * r, .075), (.0001, .085)], m, 14, 3, 3), m=TR((an.x + k * .021, an.y - .035, .0)) @ Matrix.Diagonal((.9, 1.5, 1, 1))), [f'foot_{s}'])
    skin(limb('ft', [an + V((0, .0, .06)), an + V((0, -.012, -.02)), an + V((0, -.02, -.05))], [.046 * r, .042 * r, .040 * r], cur['fur'], 1, 1, 14, 5), [f'foot_{s}'])
cur = {'fur': 'f_brown'}
def furleg(s, m, ru=(.098, .108, .112, .104, .084, .068), rl=(.058, .062, .052, .044)): leg(s, m, m, list(ru), list(rl), .02)
def dots(iris=None, r=1.12, white='white'):
    """пуговичные глаза: чёрные, с бликом"""
    for s, k in (('R', -1), ('L', 1)): c = V((k * EYE.x, EYE.y, EYE.z)); skin(join([sphere('e', c, ER * 1.0, 's_nose', 20, 14), sphere('h', c + V((.0055, -ER * .90, .0070)), .0030, 'white', 8, 6), sphere('h', c + V((-.0050, -ER * .92, -.0045)), .0014, 'white', 6, 4)], 'eye'), [f'eye_{s}'])
def ball(c, r, m, n=28, sq=(1, 1, 1), bones=('head',), sig=.03): return skin(sphere('bl', c, r, m, n, int(n * .65), sq), list(bones), sig)
def santahat(s=1., m='s_red', tilt=-.10, pom='f_white'):
    P = bez([(0, .012, 1.455), (0, .020, 1.530), (.020, .045, 1.610), (.085, .080, 1.660), (.155, .095, 1.610), (.180, .095, 1.520)], 6); o = [limb0('ht', P, [.112 * s, .106 * s, .088 * s, .062, .040, .022], m, 24, .05), X.roll([(.116 * s * sin(a), .012 - .124 * s * cos(a), 1.458 + .012 * cos(a) * 1) for a in np.linspace(0, 2 * pi, 37)], .031, 'f_white', 12, 3, 4, .16), X.roll([(.180, .095, 1.485)] * 1 + [(.180, .095, 1.4851)], .001, 'f_white') if 0 else sphere('pm', (.182, .095, 1.492), .036, pom, 16, 11)]; return o
def limb0(name, P, r, m, n=20, wr=0.):
    P, T, N, Bn = frames(P); rs = np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(r)), r); o = loft(name, [[P[k] + (N[k] * cos(a) + Bn[k] * sin(a)) * rs[k] * (1 + wr * sin(k * 1.7 + 2 * sin(a))) for a in [2 * pi * i / n for i in range(n)]] for k in range(len(P))], m, 3, 3); cmat(m); return o
def wrapscarf(m='x_scarf', r=.026, R=(.088, .088), z=1.195, knot=-.35, L=.30, seed=2):
    """шарф: виток вокруг шеи, узел и два хвоста с бахромой"""
    def ruv(o, a, b): 
        l = o.data.uv_layers[0].data; mx = max(q.uv.y for q in l) or 1
        for q in l: q.uv = (q.uv.x * a, q.uv.y / mx * b)
        return o
    for k, (dz, rr) in enumerate(((0, 1.12), (.030, 1.0))): P = [V((R[0] * rr * sin(a), .036 - R[1] * rr * 1.06 * cos(a), z + dz + .008 * cos(a + k))) for a in np.linspace(0, 2 * pi, 33)]; skin(ruv(tube('sc', P, (.024, r), m, 12), 1, 9), ['neck', 'chest'], .05)
    kp = V((R[0] * 1.15 * sin(knot), .030 - R[1] * 1.26 * cos(knot), z - .004)); skin(ruv(sphere('kn', kp, .031, m, 14, 10, (1.1, .8, 1.05)), 1, 1), ['chest'])
    for i, (dx, l, ph) in enumerate(((-.030, L, 0), (.045, L * .8, 1))):
        P = bez([kp, kp + V((dx * .5, -.030, -l * .3)), kp + V((dx, -.034, -l * .65)), kp + V((dx * 1.2, -.022, -l))], 6); o = ruv(tube('st', P, (.0085, .036), m, 12), 1, 4); skin(o, ['chest', 'spine'], .06)
        for j in range(6): e = P[-1] + V(((j - 2.5) * .0125, 0, .004)); skin(tube('fr', [e, e + V((0, -.002, -.030))], .0034, 'x_fur', 5), ['spine', 'chest'], .06)
def cone(p, d, L, r, m, bones=('head',), n=12): return skin(tf(lathe('cn', [(r, 0), (r * .8, L * .3), (r * .45, L * .7), (.0001, L)], m, n, 3, 3), m=X.along(p, d)), list(bones))
def buckle(T, z, s=1., m='gold'): skin(tf(join([box('b', (0, 0, q), (.062 * s, .010, .010), m, .002) for q in (-.021 * s, .021 * s)] + [box('b', (x, 0, 0), (.010, .010, .052 * s), m, .002) for x in (-.027 * s, .027 * s)] + [box('b', (0, -.002, 0), (.030 * s, .006, .006), m, .001)], 'bk'), tuple(T.at(0, z + .006, .018))), ['hips', 'spine'], .035)
# ------------------------------------------------------------------ персонажи
def santa():
    T = Torso('s_red', 1.24, .085, 3, 3); T.panel(-.13, .13, .70, 1.17, .010, 'x_fur', 1, 4, 7); T.belt(.795, .026, 'black', .010); buckle(T, .795, 1.25)
    for z in (.88, .96, 1.04): skin(sphere('bt', T.at(0, z, .020), .011, 'gold', 12, 8), ['spine', 'chest'], .035)
    E = sheet('sk', [(.775, .205, .195, .00), (.70, .245, .240, -.02), (.650, .262, .285, -.05), (.625, .268, .310, -.07)], .10, 2 * pi - .10, 's_red', rep=6, vr=1, fold=.03, bones=('hips', 'thigh_R', 'thigh_L')); edge(E[-1], .024, 'x_fur', ('hips', 'thigh_R', 'thigh_L'), .05, .016, 4)
    M = sheet('cl', [(1.215, .080, .078, .040), (1.165, .165, .125, .044), (1.105, .225, .155, .044)], .16, 2 * pi - .16, 'x_fur', rep=3, vr=1, bones=CLV + ('neck',), thick=.022)
    for s in 'RL': sleeve(s, 's_red', [.084, .088, .082, .072, .068, .062, .056, .050], .06, 1, 2, .05); skin(tf(X.roll([(.053 * cos(a), .053 * sin(a), 0) for a in np.linspace(0, 2 * pi, 21)], .021, 'x_fur', 10, 3, 4, .14), m=along(s, 'farm', FL - .045)), [f'farm_{s}']); B.hand(s, 'x_glove', 'x_glove'); leg(s, 's_red', 's_red', [.108, .122, .126, .116, .092, .072], [.056, .064, .054, .044], .05); L = LEG[s]; skin(limb('bt', [V(L[1]).lerp(V(L[2]), .52) + V((0, .012, 0)), V(L[1]).lerp(V(L[2]), .8), V(L[2])], [.072, .066, .060, .056], 'black', 2, 1, 20, 7, wr=.04), [f'shin_{s}']); skin(tf(X.roll([(.072 * cos(a), .072 * sin(a), 0) for a in np.linspace(0, 2 * pi, 21)], .020, 'x_fur', 9, 5, 4), tuple(V(L[1]).lerp(V(L[2]), .52) + V((0, .012, 0)))), [f'shin_{s}']); shoe(s, 'black', True, 1.1)
    skull('s_skin'); K.eyes('s_iris_b'); curls('s_hair_white', [(1.450, .094, .12, .028, 13), (1.400, .098, .13, .028, 13), (1.350, .096, .11, .025, 12)], 4, 2.15)
    sp = dict(nose=1.30, nw=1.30, ridge=1.1, cheek=1.55, chin=1.1, smile=.11, brow=('s_hair_white', .0098, .39, .07, .03), lid=(25, -30), slant=5); sp['locks'] = beard(sp, 's_hair_white', .0265, .135, 5, .96, 3, 1.5)
    c = V((.026, -.122, 1.322)); d = V((.62, -.78, -.10)).normalized(); cg = lambda a, b, r, m: ([c + d * a, c + d * (a + b) / 2, c + d * b], [r, r, r], m); cigar = [cg(-.02, .070, .0092, 's_cigar'), cg(.020, .030, .0098, 'gold'), cg(.068, .080, .0090, 's_ash'), cg(.078, .083, .0070, 's_ember')]; [skin(limb0('cg', P, R, m, 14), ['head']) for P, R, m in cigar]
    rim = []
    for k in (-1, 1): q = props.ring_tube('gl', (k * .0365, EYE.y - ER - .013, EYE.z - .002), .0265, .0016, 'gold', 34, 6, 'y'); rim += [q, tube('gl', [(k * .062, EYE.y - ER - .012, EYE.z + .003), (k * .090, EYE.y + .012, EYE.z + .006), (k * .101, .012, EYE.z + .004)], .0014, 'gold', 6)]
    rim.append(tube('gl', bez([(-.0115, EYE.y - ER - .014, EYE.z + .004), (0, EYE.y - ER - .019, EYE.z + .009), (.0115, EYE.y - ER - .014, EYE.z + .004)], 5), .0016, 'gold', 6)); skin(join(rim, 'gl'), ['head'])
    st = tf(X.cane(1.35, .021, .085), (.18, .10, 0)); return Face('santa', sp).build(), santahat(1.02), [X.sack(.95), st]
def elf():
    T = Torso('s_green', .92, .008, 2, 3); T.belt(.785, .020, 's_brown', .008); buckle(T, .785, 1.05); T.line([T.at(0, z, .003) for z in np.linspace(.82, 1.14, 12)], .003, 's_green'); [skin(sphere('bt', T.at(0, z, .004), .0075, 'gold', 10, 8), ['spine', 'chest'], .035) for z in (.86, .93, 1.0)]
    rows = [(.775, .142, .118, .03), (.71, .182, .165, .02), (.665, .205, .205, .0), (.64, .215, .235, -.02)]; E = sheet('sk', rows, 0, 2 * pi, 's_green', rep=6, vr=1, fold=.04, bones=('hips', 'thigh_R', 'thigh_L')); e = E[-1]
    for i in range(12): p, q, c = e[int(i * len(e) / 12)], e[int((i + 1) * len(e) / 12) % len(e)], V(e[int((i + .5) * len(e) / 12)]); o = obj('zg', [V(p) + V((0, 0, .004)), V(q) + V((0, 0, .004)), c + V((0, -.012, -.050))], [[0, 1, 2]], 's_green', [(0, 0), (1, 0), (.5, 1)]); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .006; apply(o); skin(o, ['hips', 'thigh_R', 'thigh_L'], .05)
    def zig(ctr, r0, r1, z0, dz, n, m, M=None, bone=('chest',), bell=True, off=0.): # воротник и манжеты: зубцы
        for i in range(n):
            a0, a1 = 2 * pi * (i + off) / n, 2 * pi * (i + 1 + off) / n; am = (a0 + a1) / 2; f = lambda a, r, z: V((r * sin(a), -r * cos(a) * .92, z)); P = [f(a0, r0, z0), f(am, r0 * 1.02, z0), f(a1, r0, z0), f(a1 * .7 + am * .3, (r0 + r1) / 2 * 1.02, z0 + dz * .4), f(am, r1, z0 + dz), f(a0 * .7 + am * .3, (r0 + r1) / 2 * 1.02, z0 + dz * .4)]; o = obj('zg', [ctr + p for p in P], [[0, 1, 5], [1, 2, 3], [1, 3, 4], [1, 4, 5]], m, [(p.x * 3, p.y * 3) for p in P]); s_ = o.modifiers.new('s', 'SOLIDIFY'); s_.thickness = .007; s_.offset = 1; apply(o)
            q = [o] + ([sphere('b', ctr + f(am, r1 * 1.02, z0 + dz - .006), .0105, 'gold', 10, 7)] if bell else []); q = join(q, 'zg'); skin(tf(q, m=M) if M is not None else q, list(bone), .05)
    zig(V((0, .040, 0)), .066, .205, 1.205, -.115, 9, 's_red', bone=CLV + ('neck',), off=.5); skin(lathe('cl', [(.060, 1.185), (.064, 1.215), (.058, 1.228), (.052, 1.222)], 's_red', 26, 3, 3, (0, .036, 0)), ['neck', 'chest'], .04)
    for s in 'RL':
        sleeve(s, 's_green', [.058, .060, .056, .050, .048, .045, .041, .037], .05, 1, 2, .04); zig(V((0, 0, 0)), .036, .066, .0, -.060, 7, 's_red', along(s, 'farm', FL - .02), (f'farm_{s}',), False); ring(s, .038, .006, FL - .02, m='s_red'); B.hand(s, 's_skin_q', 's_nail'); leg(s, 'x_tights', 'x_tights', [.080, .082, .082, .076, .064, .056], [.048, .052, .043, .034], 0); shoe(s, 's_green', False, 1.02)
        L = LEG[s]; to = V(L[3]); skin(limb('cu', [to + V((0, .02, .0)), to + V((0, -.055, .0)), to + V((0, -.100, .030)), to + V((0, -.095, .075)), to + V((0, -.060, .080)), to + V((0, -.055, .055))], [.040, .032, .021, .015, .011, .006], 's_green', 1, 2, 12, 5), [f'foot_{s}']); skin(sphere('cb', to + V((0, -.055, .052)), .014, 'gold', 10, 8), [f'foot_{s}']); an = V(L[2]); zig(an + V((0, .002, .045)), .040, .072, 0, -.045, 7, 's_red', None, (f'foot_{s}', f'shin_{s}'), False)
    skull('s_skin_q', False, .044); K.eyes('s_iris_g'); h = 's_hair_brown'
    for k in (-1, 1): skin(limb('er', [(k * .085, .015, 1.362), (k * .118, .020, 1.378), (k * .155, .034, 1.408), (k * .195, .052, 1.452)], [.026, .030, .019, .002], 's_skin_q', 1, 1, 14, 6, ov=(1, .42)), ['head']); skin(limb('ei', [(k * .100, .004, 1.368), (k * .125, .008, 1.385), (k * .162, .024, 1.418)], [.010, .014, .002], 's_blush', 1, 1, 10, 5, ov=(1, .4)), ['head'])
    skin(sphere('hr', (0, .036, 1.402), 1, h, 24, 16, (.106, .106, .118)), ['head']); curls(h, [(1.44, .096, .085, .022, 12)], 6, 1.9, .7)
    for i in range(8): t = i / 7 * 2 - 1; lock([(.02 + t * .035, -.020, 1.512), (.012 + t * .070, -.088 + .02 * t * t, 1.502), (t * .092, -.112 + .035 * t * t, 1.466), (t * .108 - .006, -.106 + .06 * t * t, 1.428 + .012 * (i % 2))], [.012, .016, .015, .003], h)
    sp = dict(nose=.92, nw=1.05, ridge=.45, cheek=1.35, chin=.85, jaw=-.05, smile=.13, lips=1.05, brow=(h, .0056, .42, .075, .03), lid=(38, -38), slant=4); P = bez([(0, .012, 1.468), (0, .022, 1.560), (.030, .060, 1.650), (.105, .095, 1.690), (.175, .105, 1.640), (.205, .105, 1.560)], 6)
    hat = [limb0('ht', P, [.119, .110, .084, .054, .034, .016], 's_green', 28, .04), X.bell(.026)]; tf(hat[-1], (.207, .105, 1.525)); n = 9; vs, f = [], []
    for i in range(n * 2): a = pi * i / n; up = i % 2; vs += [(.124 * sin(a), .010 - .138 * cos(a), 1.452), ((.125 + .008 * up) * sin(a), .012 - (.139 + .006 * up) * cos(a), 1.482 + .062 * up)]
    for i in range(n * 2): a, b = i * 2, (i * 2 + 2) % (n * 4); f.append([a, b, b + 1, a + 1])
    o = obj('br', vs, f, 's_red', [(v[0] * 3, v[2] * 3) for v in vs], False); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .010; m.offset = 1; apply(o); hat.append(o)
    G = [X.gift(.34, .34, .28, 0), tf(X.gift(.26, .26, .22, 1, 'x_red'), m=TR((.02, 0, .28)) @ R3(.4, 'Z')), tf(X.gift(.18, .18, .16, 3), m=TR((0, .01, .50)) @ R3(-.3, 'Z')), tf(X.teddy(.42), (0, 0, .66))]; return Face('elf', sp).build(), hat, G
def deer():
    cur['fur'] = m = 'f_brown'; T = Torso(m, 1.08, .015, 2, 3); BN = ('hips', 'spine', 'chest'); shag(T, .80, 1.13, 8, 15, .085, .018, 'f_cream', -1.0, 1.0, 5, down=.8); shag(T, 1.10, 1.17, 2, 16, .07, .024, m, 1.05, 2 * pi - 1.05, 6)
    wr = X.wreath(.135, .085, .55, 9); 
    for o in [wr]: tf(o, m=TR((0, .010, 1.150)) @ R3(-pi / 2 + .52, 'X') @ Matrix.Diagonal((1.12, 1, 1, 1))); skin(o, ['chest', 'neck'], .05)
    skin(tf(X.bell(.040), (0, -.150, 1.030)), ['chest'])
    for s in 'RL': sleeve(s, m, [.070, .072, .066, .056, .054, .048, .042, .035], .02, 1, 1, .03); cuff(s, [(.036, -.050), (.050, -.046), (.052, -.01), (.040, .0)], 'x_red', FL - .02); ring(s, .053, .004, FL - .05); B.hand(s, 's_skin_d', 's_nose'); furleg(s, m); hoof(s)
    skull(m, False, .058); K.eyes('s_iris_n')
    for k in (-1, 1): # уши и рога с игрушками
        skin(limb('er', [(k * .080, .025, 1.425), (k * .135, .040, 1.440), (k * .205, .060, 1.428), (k * .245, .070, 1.400)], [.018, .036, .030, .003], m, 1, 1, 14, 6, ov=(1, .38)), ['head']); skin(limb('ei', [(k * .110, .020, 1.436), (k * .160, .032, 1.438), (k * .215, .050, 1.418)], [.008, .020, .003], 'f_cream', 1, 1, 10, 5, ov=(1, .35)), ['head'])
        mn = [(k * .072, .030, 1.480), (k * .125, .050, 1.560), (k * .205, .070, 1.640), (k * .235, .060, 1.750), (k * .205, .030, 1.850)]; tn = [([(k * .118, .048, 1.548), (k * .150, -.015, 1.590), (k * .160, -.030, 1.660)], .0125), ([(k * .205, .070, 1.645), (k * .275, .050, 1.685), (k * .300, .035, 1.755)], .0120), ([(k * .233, .062, 1.740), (k * .290, .050, 1.790), (k * .295, .035, 1.850)], .0100), ([(k * .218, .045, 1.810), (k * .175, .030, 1.850), (k * .160, .020, 1.900)], .0085)]
        o = [limb0('an', bez(mn, 6), [.021, .019, .017, .013, .004], 's_antler', 12)] + [limb0('an', bez(p, 5), [r, r * .85, .003], 's_antler', 9) for p, r in tn]; an = join(o, 'an'); cmat('s_antler'); skin(an, ['head'])
        for (x, y, z), c in (((k * .160, -.030, 1.640), 'x_orn_r'), ((k * .298, .036, 1.735), 'x_orn_g'), ((k * .170, .062, 1.600), 'x_orn_b')): skin(join([tube('w', [(x, y, z), (x, y, z - .030)], .0012, 'gold', 4)] + X.ornament((x, y, z - .058), .024, c), 'or'), ['head'])
    L_ = [V((-.205, .030, 1.850)), V((-.236, .06, 1.75)), V((-.205, .07, 1.645)), V((-.125, .05, 1.56)), V((-.05, .02, 1.515)), V((.05, .02, 1.515)), V((.125, .05, 1.56)), V((.205, .07, 1.645)), V((.236, .06, 1.75)), V((.205, .030, 1.850))]; P = bez(L_, 6); P = [p + V((.006 * cos(i * 1.1), -.020 - .006 * sin(i * 1.1), 0)) for i, p in enumerate(P)]; skin(tube('gw', P, .0022, 's_green', 5), ['head']); [skin(sphere('gb', P[i] + V((0, -.006, -.008)), .0095, ('s_lamp_r', 's_lamp_y', 's_lamp_g')[i // 4 % 3], 9, 7), ['head']) for i in range(2, len(P) - 1, 4)]
    r = np.random.default_rng(3); [lock([(t * .04, -.010, 1.500), (t * .055, -.075, 1.515), (t * .050 + r.uniform(-.01, .01), -.108, 1.475), (t * .045, -.112, 1.440)], [.014, .020, .015, .003], 'f_cream') for t in np.linspace(-1, 1, 5)]; tufts([(V((k * .092, -.010 + .02 * i, 1.350 - .012 * i)), V((k, -.2, 0))) for k in (-1, 1) for i in range(4)], .06, .018, m, ('head',), 9)
    sp = dict(nose=.35, nw=1.2, ridge=.7, cheek=.8, chin=.7, jaw=-.04, smile=.10, lips=.7, muz=(.058, .40, -.36, .30), droop=.22, cav=.42, brow=('f_brown', .0075, .43, .06, .0), lid=(34, -36), slant=6); n = surf(0, -.20, sp); ball(n + V((0, -.004, .006)), 1, 's_nose', 18, (.027, .020, .019))
    gr = [X.cane(1.5, .022, .10), tf(X.bow(1.6), (0, -.03, 1.30)), tf(X.gift(.30, .28, .26, 2, 'x_red'), (.16, .02, 0))]; return Face('deer', sp).build(), [], gr
def snowman():
    m = 's_snow'; BN = ['hips', 'spine', 'chest']; r = np.random.default_rng(11)
    def snow(c, R, sq, bones, n=36): # чуть неровный ком снега
        o = sphere('sn', (0, 0, 0), 1, m, n, int(n * .7)); ph = r.uniform(0, 6, 6)
        for v in o.data.vertices: q = v.co.normalized(); v.co = q * (1 + .018 * sin(q.x * 5 + ph[0]) * sin(q.z * 6 + ph[1]) + .012 * sin(q.y * 9 + ph[2] + q.z * 7) + .006 * sin(q.x * 19 + q.y * 17 + ph[3]))
        return skin(tf(o, m=TR(c) @ Matrix.Diagonal((R * sq[0], R * sq[1], R * sq[2], 1))), bones, .06)
    snow((0, -.02, .690), .235, (1.05, 1.0, .82), ['hips', 'spine']); snow((0, .020, 1.000), .190, (1.02, .92, .98), BN)
    T = Torso(None, 1.14, .03)
    for z, y in ((.90, .0), (.99, 0), (1.07, 0)): a = (z - 1.0) / .186; yy = .020 - .175 * math.sqrt(max(0, 1 - a * a)); skin(sphere('co', (0, yy, z), .0165, 's_nose', 9, 6, (1.05, .7, 1)), ['chest', 'spine'], .05)
    for s in 'RL':
        A = ARM[s]; sx = -1 if s == 'R' else 1; w = [f'clav_{s}', f'uarm_{s}', f'farm_{s}']; skin(limb('br', [(sx * .10, .04, 1.075), A[1], V(A[1]).lerp(V(A[2]), .5) + V((sx * .010, .006, .010)), A[2], V(A[2]).lerp(V(A[3]), .5) + V((0, .008, -.006)), V(A[3])], [.030, .027, .023, .025, .020, .021], 's_bark', 2, 3, 9, 7, wr=.16), w, .022)
        for a, b, t, L, bn in ((A[1], A[2], .62, .10, f'uarm_{s}'), (A[2], A[3], .35, .11, f'farm_{s}'), (A[2], A[3], .68, .08, f'farm_{s}')): p = V(a).lerp(V(b), t); d = (V(b) - V(a)).normalized(); q = (d * .6 + V((sx * .6, .2, .35))).normalized(); skin(limb0('tw', bez([p, p + q * L * .6 + V((0, 0, .01)), p + q * L], 4), [.011, .008, .002], 's_bark', 7, .1), [bn]); skin(limb0('tw', bez([p + q * L * .55, p + q * L * .7 + V((0, .02, .02)), p + q * L * .8 + V((0, .035, .045))], 3), [.006, .005, .001], 's_bark', 6), [bn])
        B.hand(s, 's_bark', 's_bark'); furleg(s, m, (.105, .118, .120, .110, .092, .078), (.070, .074, .064, .058)); L = LEG[s]; skin(limb('bt', [V(L[1]).lerp(V(L[2]), .60) + V((0, .012, 0)), V(L[1]).lerp(V(L[2]), .85), V(L[2])], [.074, .068, .062, .058], 's_red', 2, 1, 18, 6, wr=.04), [f'shin_{s}']); skin(tf(X.roll([(.074 * cos(a), .074 * sin(a), 0) for a in np.linspace(0, 2 * pi, 21)], .018, 'x_fur', 9, 5, 4), tuple(V(L[1]).lerp(V(L[2]), .60) + V((0, .012, 0)))), [f'shin_{s}']); shoe(s, 's_red', False, 1.12)
    snow((0, .022, 1.378), .128, (1.0, .98, 1.02), ['head'], 40); skin(limb('nk', [(0, .040, 1.12), (0, .035, 1.20), (0, .025, 1.30)], [.075, .070, .075], m, 1, 1, 18, 6), ['chest', 'neck', 'head'], .03); dots()
    sp = dict(nose=0., nw=1., ridge=.25, cheek=1.6, chin=.5, jaw=.10, round=.10, smile=.17, m0=-.47, lips=.8, brow=('s_nose', .0062, .45, .07, .05), lid=(48, -48)); n = surf(0, -.05, sp); d = V((.10, -.98, -.10)).normalized(); skin(limb0('ca', bez([n + V((0, .012, 0)), n + d * .05, n + d * .10 + V((0, 0, .003)), n + d * .155 + V((.004, 0, .010))], 5), [.0225, .0185, .011, .001], 's_carrot', 14, .035), ['head']); wrapscarf(r=.030, R=(.100, .100), z=1.205)
    M = TR((0, .020, 1.470)) @ R3(-.10, 'X') @ R3(.10, 'Y'); q = [lathe('hb', [(.080, .0), (.178, .004), (.188, .010), (.180, .016), (.090, .020)], 's_hat', 36, 3, 3), lathe('hc', [(.104, .005), (.100, .05), (.104, .14), (.118, .195), (.0001, .200)], 's_hat', 32, 3, 3), lathe('hr', [(.1055, .018), (.1035, .055), (.1045, .068)], 's_ice', 32, 3, 3), tf(X.holly(1.25, 3), m=R3(-.75, 'Z') @ TR((0, -.114, .045)) @ R3(-.1, 'X'))]
    for i in range(3): a = -.2 + i * 1.9; q.append(sphere('sn', (.135 * sin(a), -.135 * cos(a), .018), .030, 's_snow', 10, 7, (1.5, 1, .4)))
    hat = [tf(join(q, 'hat'), m=M)]; bm = [tube('p', [(0, 0, .30), (0, 0, 1.45)], .013, 'wood', 10, None, 2, 2)] + [tube('b', bez([(.012 * cos(a), .012 * sin(a), .42), (.035 * cos(a), .035 * sin(a), .28), (.075 * cos(a) * q, .055 * sin(a) * q, .02)], 4), .0055, 's_rope', 5) for q in (1, .6, .25) for a in np.linspace(0, 2 * pi, 15)[:-1]] + [props.ring_tube('b', (0, 0, z), .024, .007, 'x_red', 14, 6) for z in (.33, .37)]
    return Face('snowman', sp).build(), hat, bm
def grump():
    """Бурчун: лиловый лохматый тролль с картофельным носом, нижними клыками и гирляндой вместо пояса"""
    cur['fur'] = m = 'f_plum'; T = Torso(m, 1.22, .07, 2, 3); shag(T, .70, 1.17, 10, 24, .095, .020, m, .85, 2 * pi - .85, 5, down=.82); shag(T, .74, 1.13, 9, 13, .080, .019, 'f_lilac', -.85, .85, 6, down=.82); ruff(m, .105, .021); r = np.random.default_rng(8)
    for s in 'RL': sleeve(s, m, [.084, .086, .078, .066, .064, .058, .052, .044], .02, 1, 1, .03); armshag(s, .080, .017, m, 7 if s == 'R' else 8, 8, 7, r=.062); B.hand(s, 's_skin_g', 's_nose'); furleg(s, m); hoofs = LEG[s]; shoe(s, 's_skin_g', False, 1.2); L = LEG[s]; tufts([(V(L[1]).lerp(V(L[2]), t) + V((cos(a), sin(a), 0)) * .055, V((cos(a), sin(a), 0))) for t in (.3, .5, .7, .9) for a in np.linspace(0, 2 * pi, 8)[:-1]], .09, .022, m, (f'shin_{s}',), 5)
    P = [T.at(a, .82 + .30 * a / (2 * pi * 2.2) + .025 * sin(a * 3), .034) for a in np.linspace(0, 2 * pi * 2.2, 90)]; skin(tube('gw', P, .0035, 's_green', 5), ['hips', 'spine', 'chest'], .035); [skin(sphere('gb', P[i] + V((0, 0, -.012)), .013, ('s_lamp_r', 's_lamp_y', 's_lamp_g', 's_lamp_b')[i // 5 % 4], 10, 7, (1, 1, 1.35)), ['hips', 'spine', 'chest'], .035) for i in range(2, 90, 5)]
    skull(m, False, .068); K.eyes('s_iris_y')
    for k in (-1, 1): skin(limb('er', [(k * .085, .020, 1.385), (k * .140, .035, 1.395), (k * .185, .040, 1.355), (k * .200, .035, 1.290)], [.026, .040, .036, .010], 's_skin_g', 1, 1, 14, 6, ov=(1, .40)), ['head']); skin(props.ring_tube('eg', (k * .196, .028, 1.296), .015, .0028, 'gold', 16, 6, 'y'), ['head'])
    ck = [(V((k * (.088 + .010 * sin(i)), -.030 + .022 * i, 1.330 - .010 * (i % 3))), V((k, -.45 + .2 * i, 0))) for k in (-1, 1) for i in range(5)]; tufts(ck, .095, .026, m, ('head',), 3, .7); tufts([(V((.10 * sin(a), .03 - .10 * cos(a), 1.40)), V((sin(a), -cos(a), 0))) for a in np.linspace(1.4, 2 * pi - 1.4, 12)], .11, .028, m, ('head',), 4)
    sp = dict(nose=.2, nw=1.3, ridge=1.5, cheek=1.2, chin=1.9, jaw=.14, smile=-.05, lips=1.2, muz=(.022, .46, -.42, .34), cav=.6, brow=('s_hair_white', .0135, .37, .035, .06), lid=(17, -24), slant=-9); q = lambda u, v, o=V((0, 0, 0)): surf(u, v, sp) + o
    sp['locks'] = [([q(k * .17, -.60, V((0, .004, 0))), q(k * .175, -.50, V((0, -.012, .004))), q(k * .18, -.36, V((k * .002, -.010, .010)))], [.0085, .0078, .001], 'white') for k in (-1, 1)] + [([q(u, -.88, V((0, .004, 0))), q(u, -.98, V((0, -.012, -.02))), q(u * .8, -1, V((r.uniform(-.01, .01), .0, -.075 - .03 * (1 - abs(u)))))], [.016, .020, .003], 'f_lilac') for u in np.linspace(-.6, .6, 7)]
    n = surf(0, -.10, sp); ball(n + V((0, -.006, .004)), 1, 's_nose_g', 22, (.031, .029, .026)); skin(sphere('wt', n + V((.021, -.021, .015)), .0050, 's_nose_g', 8, 6), ['head'])
    P = bez([(0, .014, 1.455), (.004, .020, 1.530), (-.040, .040, 1.600), (-.115, .055, 1.600), (-.165, .045, 1.520), (-.180, .030, 1.430)], 6); h = limb0('ht', P, [.114, .108, .084, .058, .042, .034], 'x_knit', 24, .05)
    for l in h.data.uv_layers[0].data: l.uv = (l.uv.x * 1.4, l.uv.y * 1.2)
    hat = [h, X.roll([(.118 * sin(a), .012 - .126 * cos(a), 1.455 + .010 * cos(a)) for a in np.linspace(0, 2 * pi, 37)], .026, 'x_fur', 11, 3, 4, .16), sphere('pm', (-.182, .028, 1.405), .034, 'x_fur', 14, 10)]
    G = [X.sack(1.05), tf(X.gift(.22, .2, .2, 1, 'x_red'), m=TR((.36, -.12, 0)) @ R3(.4, 'Z')), tf(X.cane(.5, .018, .07), m=TR((.30, .10, .0)) @ R3(-.45, 'Y'))]; return Face('grump', sp).build(), hat, G
def krampus():
    cur['fur'] = m = 'f_black'; T = Torso(m, 1.12, .02, 2, 3); shag(T, .70, 1.17, 11, 28, .085, .018, m, -pi, pi, 5, down=.82); ruff(m, .10, .019)
    for k in (-1, 1): T.line([T.at(k * (.50 + .10 * sin(t * 3)), .86 + .31 * t, .030) for t in np.linspace(0, 1, 14)], (.017, .005), 'leather'); skin(sphere('rv', T.at(k * .50, .88, .040), .009, 'iron', 8, 6), ['spine'])
    ch = [T.at(a, .815 + .012 * cos(a * 2), .036) for a in np.linspace(-pi, pi, 45)]; T.line(ch, .008, 'iron'); [skin(tf(props.ring_tube('ch', (0, 0, 0), .013, .0042, 'iron', 12, 6, 'y'), m=TR(ch[i]) @ R3(-pi + 2 * pi * i / 44, 'Z') @ R3(pi / 2 * (i % 2), 'X')), ['hips', 'spine'], .035) for i in range(0, 44, 1)]; skin(tf(X.bell(.034), tuple(T.at(.25, .770, .046))), ['hips', 'spine'], .04); skin(tf(X.bell(.028), tuple(T.at(-.15, .772, .046))), ['hips', 'spine'], .04)
    for s in 'RL': sleeve(s, m, [.076, .078, .072, .060, .058, .052, .044, .036], .035, 1, 1, .03); armshag(s, .072, .016, m, 7 if s == 'R' else 8, 8, 7, t1=.86, r=.058); B.hand(s, 's_skin_k', 's_nose'); furleg(s, m); L = LEG[s]; tufts([(V(L[1]).lerp(V(L[2]), t) + V((cos(a), sin(a), 0)) * .052, V((cos(a), sin(a), 0))) for t in (.3, .5, .7) for a in np.linspace(0, 2 * pi, 8)[:-1]], .085, .020, m, (f'shin_{s}',), 5); cur['fur'] = 's_skin_k'; hoof(s, 's_nose', 1.15); cur['fur'] = m
    skull('s_skin_k', False, .058); K.eyes('s_iris_y'); skin(sphere('hr', (0, .040, 1.398), 1, m, 24, 16, (.107, .106, .120)), ['head']); curls(m, [(1.475, .088, .11, .026, 13), (1.42, .098, .12, .027, 14), (1.36, .100, .12, .026, 14)], 4, 2.1)
    for i in range(9): t = i / 8 * 2 - 1; lock([(t * .040, -.005, 1.520), (t * .066, -.082 + .03 * t * t, 1.510), (t * .085, -.108 + .045 * t * t, 1.476), (t * .100, -.110 + .075 * t * t, 1.440 + .014 * (i % 2) - .010 * (abs(t) < .2))], [.016, .021, .015, .002], m)
    for k in (-1, 1):
        skin(limb('er', [(k * .086, .010, 1.365), (k * .125, .016, 1.385), (k * .165, .030, 1.425), (k * .195, .045, 1.490)], [.028, .036, .022, .002], 's_skin_k', 1, 1, 14, 6, ov=(1, .40)), ['head']); skin(limb('ei', [(k * .104, -.004, 1.372), (k * .132, .002, 1.394), (k * .168, .020, 1.440)], [.010, .018, .002], 's_blush', 1, 1, 10, 5, ov=(1, .35)), ['head'])
        P = bez([(k * .070, .000, 1.475), (k * .122, .010, 1.545), (k * .185, .035, 1.620), (k * .200, .070, 1.725), (k * .150, .075, 1.800), (k * .090, .055, 1.815)], 9); P, Tn, N, Bn = frames(P); KK = len(P); o = loft('hn', [[P[j] + (N[j] * cos(a) + Bn[j] * sin(a)) * (.031 * (1 - j / (KK - 1)) ** .75 + .002) * (1 + .11 * (j % 3 == 0) - .03) for a in [2 * pi * i / 14 for i in range(14)]] for j in range(KK)], 's_horn', 3, 3); cmat('s_horn'); skin(o, ['head'])
    sp = dict(nose=1.35, nw=1.45, ridge=1.5, cheek=1.25, chin=1.4, smile=.13, lips=.9, brow=('s_nose', .0118, .37, .055, .12), lid=(24, -28), slant=-10); q = lambda u, v, o=(0, 0, 0): surf(u, v, sp) + V(o)
    sp['locks'] = [([q(k * .24, -.36, (0, .004, 0)), q(k * .245, -.44, (0, -.007, 0)), q(k * .25, -.56, (0, -.006, -.004))], [.0072, .0062, .0006], 'white') for k in (-1, 1)] + [([q(.03, -.50, (0, .012, 0)), q(.03, -.55, (0, -.014, -.002)), q(.04, -.80, (0, -.024, -.010)), q(.06, -1, (.004, -.020, -.055)), q(.09, -1, (.012, -.030, -.100))], [.015, .0185, .017, .014, .003], 's_tongue')] + [([q(u, -.90, (0, .002, 0)), q(u, -.98, (0, -.010, -.02)), q(u * .6, -1, (0, .004, -.095 + .06 * abs(u)))], [.013, .017, .002], 'f_black') for u in np.linspace(-.42, .42, 6)]
    # корзина с розгами стоит у стула
    R = 14; b = []; [b.append(tf(box('sl', (0, 0, 0), (.088, .016, .56), 'wood', .004, 1.4, 1), m=R3(2 * pi * i / R, 'Z') @ TR((0, -.205, .30)) @ R3(.075, 'X'))) for i in range(R)]; b += [props.ring_tube('sb', (0, 0, z), .200 + .075 * (z - .05), .012, 'iron', 36, 6) for z in (.10, .30, .53)] + [lathe('sf', [(.0001, .03), (.185, .03)], 'wood', 20)]; r = np.random.default_rng(5)
    for i in range(26): a, d = r.uniform(0, 6.28), r.uniform(.0, .12); h = r.uniform(.75, 1.05); b.append(tube('tw', bez([(d * cos(a) * .5, d * sin(a) * .5, .06), (d * cos(a), d * sin(a), h * .6), (d * cos(a) * 2.0 + r.uniform(-.03, .03), d * sin(a) * 2.0, h)], 4), lambda t: .0075 * (1 - t) + .002, 's_bark', 5))
    b += [tf(X.cane(.62, .017, .06), m=TR((.10, -.06, .1)) @ R3(.15, 'Y')), props.ring_tube('sr', (0, 0, .62), .062, .009, 'x_red', 18, 6)]; return Face('krampus', sp).build(), [], b
def bear():
    cur['fur'] = m = 'f_white'; T = Torso(m, 1.30, .085, 2, 3)
    for s in 'RL': sleeve(s, m, [.092, .094, .086, .074, .070, .064, .058, .050], .02, 1, 1, .02); B.hand(s, m, 's_nose'); furleg(s, m, (.114, .126, .126, .116, .098, .080), (.070, .074, .064, .056)); shoe(s, m, False, 1.28); L = LEG[s]; skin(tf(X.roll([(.056 * cos(a), .056 * sin(a), 0) for a in np.linspace(0, 2 * pi, 21)], .015, 'x_red', 9, 5, 4, 0), m=along(s, 'farm', FL - .035)), [f'farm_{s}'])
    skull(m, False, .074); dots(); [skin(tf(join([sphere('er', (0, 0, 0), 1, m, 16, 11, (.036, .018, .036)), sphere('ei', (0, -.011, -.002), 1, 's_blush', 12, 8, (.021, .011, .021))], 'ear'), m=TR((k * .096, .028, 1.462)) @ R3(k * .35, 'Y')), ['head']) for k in (-1, 1)]
    skin(sphere('hd', (0, .030, 1.378), 1, m, 28, 18, (.117, .108, .126)), ['head']); tufts([(V((k * (.106 - .005 * i), -.034 + .018 * i, 1.345 - .008 * i)), V((k, -.4 + .25 * i, 0))) for k in (-1, 1) for i in range(6)], .048, .016, m, ('head',), 3, .75); skin(limb('nk', [(0, .040, 1.12), (0, .035, 1.22), (0, .030, 1.32)], [.105, .094, .092], m, 1, 1, 20, 6), ['chest', 'neck', 'head'], .03)
    sp = dict(nose=.15, nw=1.2, ridge=.35, cheek=1.2, chin=.6, jaw=.07, round=.05, smile=.10, lips=.5, muz=(.056, .44, -.33, .30), droop=.10, cav=.42, brow=(m, .0070, .42, .05, .02), lid=(46, -44)); n = surf(0, -.17, sp); ball(n + V((0, -.004, .008)), 1, 's_nose', 18, (.024, .017, .017)); wrapscarf(r=.032, R=(.112, .108), z=1.190, L=.34)
    M = TR((0, 0, 0)); hat = [tf(o, m=TR((.030, .012, .030)) @ TR((0, .02, 1.46)) @ R3(.22, 'Y') @ Matrix.Scale(.82, 4) @ TR((0, -.02, -1.46))) for o in santahat(1.0)]
    G = [lathe('pt', [(.0001, 0), (.13, 0), (.165, .24), (.175, .25), (.17, .27), (.0001, .25)], 'x_red', 24, 2, 2), props.ring_tube('pt', (0, 0, .255), .172, .012, 'gold', 28, 6), tube('tr', [(0, 0, .24), (0, 0, .95)], .016, 's_bark', 8)]; it = []; r = np.random.default_rng(4)
    for j in range(9): z = .36 + .066 * j; q = .27 * (1 - j / 9.5); it += [(X_frame(V((0, 0, z)), V((cos(a), sin(a), -.25 + .09 * j)), r.uniform(-.3, .3)), q, .10 + q * .5) for a in np.linspace(0, 2 * pi, 10)[:-1] + j * .35]
    G += [X.fir(it), tf(X.star(.055, .016), (0, 0, 1.0))]; [G.extend(X.ornament((.24 * (1 - t) * cos(i * 2.4), .24 * (1 - t) * sin(i * 2.4), .36 + .52 * t), .022, ('x_orn_r', 'x_orn_g', 'x_orn_b')[i % 3])) for i, t in enumerate(np.linspace(0, .9, 12))]; return Face('bear', sp).build(), hat, G
def X_frame(p, d, roll_=0.): d = V(d).normalized(); s = d.cross(V((0, 0, 1))).normalized(); n = s.cross(d).normalized(); M = Matrix((s, -n, d)).transposed().to_4x4(); M.translation = p; return M @ R3(roll_, 'Z')
BASE.update({'x_glove': ('f0eee8', .85, 0), 's_blush': ('d98a86', .7, 0), 's_lamp_r': ('ff4030', .4, 0), 's_lamp_y': ('ffc040', .4, 0), 's_lamp_g': ('50e070', .4, 0), 's_lamp_b': ('50a0ff', .4, 0)})
BUILD = dict(santa=santa, elf=elf, deer=deer, snowman=snowman, grump=grump, krampus=krampus, bear=bear); BUDGET = dict(santa=38000, elf=34000, deer=38000, snowman=26000, grump=44000, krampus=46000, bear=36000)
def build(names=ORDER):
    reset(); out_ = []
    for n in names:
        B.parts.clear(); f, hat, gr = BUILD[n](); eye = [p for p in B.parts if p.vertex_groups.get('eye_R') and p.name.startswith(('eye', 'e'))and any(m and m.name.startswith(('s_iris', 'white')) for m in p.data.materials) and any(g.weight > .5 and p.vertex_groups[g.group].name.startswith('eye_') for g in p.data.vertices[0].groups)]; body = K.light(join([p for p in B.parts if p not in eye], 'body_' + n), BUDGET[n]); body = join([body] + eye, 'body_' + n); objs = [body, f] + ([K.light(K.rigid(hat, 'hat_' + n, 'head'), 4500)] if hat else []) + ([K.light(K.rigid([gear(gr)], 'gear_' + n, 'root'), 6000)] if gr else []); out_ += objs; print(n, 'tris', [(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), len(o.data.materials)) for o in objs])
    arm = K.armature()
    for o in out_: o.parent = arm; m = o.modifiers.new('Armature', 'ARMATURE'); m.object = arm
    return arm, out_
if __name__ == '__main__':
    a = sys.argv[1:]
    if a and a[0] == 'preview': # xmas_skins.py preview out.png имя[,имя] [full]
        names = a[2].split(','); arm, objs = build(names)
        for i, n in enumerate(names):
            for o in objs:
                if o.name.endswith('_' + n): o.parent = None; o.modifiers.clear(); [setattr(k, 'value', float(os.environ.get('MOUTH', 0)) * (k.name == 'grin')) for k in (o.data.shape_keys.key_blocks[1:] if o.data.shape_keys else [])]; o.location.x += (i - (len(names) - 1) / 2) * (1.15 if len(a) > 3 else .75)
        world((.6, .65, .8), .5); light('AREA', (1.5, -3, 3), 130, (1, .88, .72), 1.5, (0, 0, 1.2)); light('AREA', (-3, -1.5, 2), 60, (.7, .8, 1), 2, (0, 0, 1.2)); light('AREA', (0, 2.5, 3), 80, (1, .9, .8), 1.5, (0, 0, 1.3)); w = len(names)
        render(a[1], (.25, -3.2, 1.55) if len(a) < 4 else (.5, -5, 1.6), (0, 0, 1.40) if len(a) < 4 else (0, 0, .95), 620 * w if len(a) < 4 else 460 * w, 760, 36 * (62 / 36) / max(1, w / 1.35) if len(a) < 4 else 60 / max(1, w / 2), 12); sys.exit()
    path = a[0] if a else os.environ.get('JB_TMP', '/tmp/jb') + '/xmas_skins_raw.glb'; arm, objs = build(a[1].split(',') if len(a) > 1 else ORDER); import skins_anim; skins_anim.make(arm)
    export(path, [arm] + objs, export_animations=True, export_animation_mode='ACTIONS', export_def_bones=True, export_morph=True, export_morph_normal=True, export_force_sampling=True, export_frame_step=2, export_optimize_animation_size=True, export_apply=False, export_skins=True, export_influence_nb=4, export_nla_strips=True)
