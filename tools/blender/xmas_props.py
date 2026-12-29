"""Рождественские предметы: общие детали (хвоя, банты, подарки, сани), замены предметов стола, эльфы конвейера -> public/models/xmas_props.glb
usage: xmas_props.py [preview.png]"""
import os
os.environ['JB_EDITION'] = 'xmas'
from common import *
import props
from props import ring_tube, G
V = Vector; R3 = lambda a, x: Matrix.Rotation(a, 4, x); TR = Matrix.Translation
BASE.update({'x_white': ('f4f6f8', .8, 0), 'x_red': ('a81420', .7, 0), 'x_green': ('14603c', .7, 0), 'x_skin': ('e8b48e', .55, 0), 'x_blush': ('d9604c', .6, 0), 'x_choc': ('3a1c0e', .5, 0), 'x_icing': ('fbf8f2', .35, 0), 'x_orn_r': ('b80f1c', .16, .55), 'x_orn_g': ('d79a30', .18, .85), 'x_orn_b': ('1f5fa0', .16, .55), 'x_orn_e': ('14703f', .16, .55), 'x_berry': ('c0121e', .25, 0),
             's_brown': ('4a2c18', .8, 0), 'x_bulb': ('ffe0a0', .3, 0), 'x_brown': ('6b3f22', .85, 0), 'x_tan': ('b98a5a', .85, 0), 'x_sack': ('8a5f38', .95, 0), 'x_ribbon': ('c8a040', .35, .2), 'x_sugar': ('ffffff', .4, 0), 'x_pink': ('ef7f9c', .4, 0), 'x_mint': ('5fbf94', .4, 0), 'x_glow': ('ffc060', .5, 0), 'x_cocoa': ('4a2412', .35, 0), 's_mouth': ('2a0808', .7, 0)})
rng = np.random.default_rng(24)
# ------------------------------------------------------------------ детали
def fir(items, name='fir'):
    """карточки еловых лап: (матрица, длина, ширина); растут вдоль +Z матрицы, лицом к -Y, слегка выгнуты"""
    vs, f, uv = [], [], []
    for M, L, w in items:
        b = len(vs); k = L * .10
        for j, t in enumerate((0, .5, 1)):
            for i, u in enumerate((0, 1)): vs.append(M @ V(((u - .5) * w, -k * sin(pi * t * .9), t * L))); uv.append((u, t * .99 + .005))
        f += [[b, b + 1, b + 3, b + 2], [b + 2, b + 3, b + 5, b + 4]]
    return obj(name, vs, f, 'x_fir', uv)
def along(a, d, roll=0.): return TR(a) @ V((0, 0, 1)).rotation_difference(V(d).normalized()).to_matrix().to_4x4() @ R3(roll, 'Z')
def garland(path, L=.24, w=.22, step=.075, out=.75, r=rng):
    P, T, N, B = frames(path); it = []; acc = 0
    for k in range(len(P) - 1):
        sg = (P[k + 1] - P[k]).length; acc += sg
        while acc > 0:
            acc -= step; p = P[k].lerp(P[k + 1], r.random()); a = r.uniform(0, 2 * pi); d = T[k] * r.choice((-1, 1)) + (N[k] * cos(a) + B[k] * sin(a)) * out * r.uniform(.6, 1.2); it.append((along(p, d, r.uniform(0, 6.3)), L * r.uniform(.8, 1.15), w))
    return it
def star(R, d, m='gold', n=5, k=.45, bev=.004): return prism('st', [((R if i % 2 == 0 else R * k) * sin(-pi * i / n), (R if i % 2 == 0 else R * k) * cos(pi * i / n)) for i in range(n * 2)], d, m, bev, 1, G)
def flake(R, d, m='gold'):
    o = []; w = R * .09
    for a in range(3): o.append(tf(box('f', (0, 0, 0), (w, d, R * 2), m, w * .2, G), m=R3(pi * a / 3, 'Y')))
    for a in range(6):
        for q, l in ((.52, .34), (.78, .22)):
            for s in (-1, 1): o.append(tf(box('f', (0, 0, l * R / 2), (w * .8, d * .9, l * R), m, w * .15, G), m=R3(pi * a / 3, 'Y') @ TR((0, 0, R * q)) @ R3(s * .95, 'Y')))
    return join(o, 'flake')
def holly(s=1., n=3, r=rng):
    o = []; e = [(0, 0), (.10, .10), (.20, .06), (.27, .17), (.18, .27), (.30, .40), (.18, .50), (.26, .64), (.12, .72), (.0, 1.0)]; poly = [(x, z) for x, z in e] + [(-x, z) for x, z in e[-2:0:-1]]
    for i in range(n):
        q = obj('hl', [(x, -.10 * (x * x * 6) + .06 * sin(z * 3), z) for x, z in poly] + [(0, .05 + .06 * sin(z * 3), z) for z in (.3, .6)], [], 'x_green'); bpy.data.objects.remove(q)
        vs = [(0, 0, 0)] + [(x, .10 - abs(x) * .55, z) for x, z in poly[1:]] + [(0, .06, .5)]; c = len(vs) - 1; f = [[c, k, (k + 1) % c] for k in range(c)]; q = obj('hl', vs, f, 'x_green', [(v[0], v[2]) for v in vs]); q.data.flip_normals() if q.data.polygons[2].normal.y > 0 else None; o.append(tf(q, m=R3((i - (n - 1) / 2) * 1.15, 'Y') @ R3(-.25, 'X') @ Matrix.Scale(.085 * s, 4)))
    for i in range(3): a = 2 * pi * i / 3 + .5; o.append(sphere('bb', (.012 * s * cos(a), -.014 * s, .012 * s * sin(a)), .0125 * s, 'x_berry', 10, 7))
    return join(o, 'holly')
def bow(s=1., m='x_red', tails=True):
    o = []
    for k in (-1, 1):
        lp = bez([(0, 0, 0), (k * .055, -.012, .030), (k * .105, -.004, .022), (k * .100, .006, -.020), (k * .045, .010, -.012), (0, 0, 0)], 5); o.append(tube('bw', lp, (.0035, .026), m, 8, [(x, y) for x, y in circ(8)], 3, 3))
        if tails: o.append(tube('bt', bez([(0, .004, 0), (k * .030, -.012, -.045), (k * .045, -.004, -.095), (k * .070, -.010, -.140)], 5), (.0028, .020), m, 6, None, 3, 3))
    o.append(sphere('bk', (0, -.006, 0), .021, m, 12, 8, (1, .9, 1.05))); return tf(join(o, 'bow'), s=s)
def wrap(o, i, s=1.):
    """UV предмета -> i-й узор листа x_wrap (2x2), координаты зеркалятся внутри своей четверти"""
    for l in o.data.uv_layers[0].data: u, v = [abs(((c * s) % 2) - 1) * .488 + .006 for c in l.uv]; l.uv = (u + .5 * (i % 2), v + .5 * (1 - i // 2))
    return o
def gift(w, d, h, pat=0, rib='x_ribbon', bw=1.):
    o = [wrap(box('gb', (0, 0, h / 2), (w, d, h), 'x_wrap', min(w, h) * .03, 1.0, 1), pat, 5.0), box('gr', (0, 0, h / 2), (w * .16, d + .008, h + .008), rib, 0, 3), box('gr', (0, 0, h / 2), (w + .008, d * .16, h + .008), rib, 0, 3)]
    b = bow(bw * min(w, d) * 3.6, rib, False); o += [tf(copy(b), m=TR((0, 0, h + .02 * w / .3)) @ R3(a, 'Z') @ R3(-.5, 'X')) for a in (0, pi / 2)]; bpy.data.objects.remove(b); return join(o, 'gift')
def cane(h=1., r=.03, crook=.16, m='x_candy', n=14): P = [(0, 0, 0), (0, 0, h * .5), (0, 0, h)] + [(crook * (1 - cos(a)), 0, h + crook * sin(a)) for a in np.linspace(.3, 3.5, 9)]; o = tube('cn', P, lambda t: r if t < .97 else r * .8, m, n, None, 1, 1); _candyuv(o, r); return o
def _candyuv(o, r):
    lay = o.data.uv_layers[0].data
    for l in lay: l.uv = (l.uv.x / (2 * pi * r) / 1 if 0 else l.uv.x, l.uv.y)
    us = [l.uv.x for l in lay]; k = max(us) or 1
    for l in lay: l.uv = (l.uv.x / k, l.uv.y / (2 * pi * r) * .55)
def candybar(P, r, n=12): o = tube('cb', P, r, 'x_candy', n, None, 1, 1); _candyuv(o, r); return o
def wreath(R=.45, L=.22, bw=1.4, berries=9, r=rng):
    it = []
    for i in range(int(R * 210)): a = r.uniform(0, 2 * pi); t = V((cos(a), 0, sin(a))); g = V((-sin(a), 0, cos(a))); b = r.uniform(-1, 1); d = g + t * b * .75 + V((0, -r.uniform(.0, .8), 0)); it.append((along(t * (R + r.uniform(-.05, .05)) + V((0, -.02, 0)), d, r.uniform(-.9, .9)), L * r.uniform(.8, 1.2), L * .95))
    o = [fir(it), tube('wc', [(R * cos(a), 0, R * sin(a)) for a in np.linspace(0, 2 * pi, 33)], .035, 'x_green', 8)]
    for i in range(berries): a = 2 * pi * (i + .5) / berries - pi / 2; o.append(sphere('wb', (R * cos(a), -.085, R * sin(a)), .034 if i % 2 else .045, ('x_orn_r', 'x_orn_g')[i % 2], 14, 9))
    o.append(tf(bow(bw * 1.6), (0, -.12, -R))); return join(o, 'wreath')
def ornament(c, r, m): return [sphere('or', c, r, m, 14, 9), lathe('oc', [(r * .28, r * .92), (r * .28, r * 1.16), (.0001, r * 1.2)], 'gold', 8, G, G, c)]
def bell(r=.05): o = [lathe('bl', [(.0001, r * 1.25), (r * .35, r * 1.2), (r * .55, r * .9), (r * .66, r * .3), (r * .85, 0), (r * 1.02, -r * .12), (r * .94, -r * .1), (r * .6, .0)], 'gold', 18, G, G), sphere('bc', (0, 0, -r * .1), r * .22, 'dark', 8, 6), ring_tube('br', (0, 0, r * 1.38), r * .2, r * .06, 'gold', 12, 6, 'y')]; return join(o, 'bell')
def roll(P, r, m='x_fur', n=10, seed=0, us=3, wob=.10, caps=(True, True)):
    """меховой валик"""
    q = np.random.default_rng(seed); PP, T, N, B = frames(P); rg = []
    for k, p in enumerate(PP): rr = r(k / (len(PP) - 1)) if callable(r) else r; rg.append([p + (N[k] * cos(a) + B[k] * sin(a)) * rr * (1 + q.uniform(-wob, wob)) for a in [2 * pi * i / n for i in range(n)]])
    if (V(P[0]) - V(P[-1])).length < 1e-4: rg[-1] = rg[0]; caps = (False, False)
    return loft('fr', rg, m, us, us, caps)
def sack(s=1., gifts=True, r=rng):
    pr = [(.0001, 0), (.24, .0), (.33, .06), (.37, .20), (.35, .36), (.27, .50), (.17, .58), (.15, .60), (.20, .66), (.24, .69), (.19, .68), (.12, .62)]; n = 28; q = np.random.default_rng(5); ph = q.uniform(0, 6, 4)
    o = [loft('sk', [[(rr * (1 + .05 * sin(5 * a + ph[0] + z * 6) + .035 * sin(9 * a + ph[1])) * cos(a), rr * (1 + .05 * sin(5 * a + ph[0] + z * 6) + .035 * sin(9 * a + ph[1])) * sin(a), z) for a in [2 * pi * i / n for i in range(n)]] for rr, z in pr], 'x_red', 2, 2), ring_tube('sr', (0, 0, .59), .165, .014, 'x_ribbon', 24, 6), roll([(.235 * cos(a), .235 * sin(a), .69) for a in np.linspace(0, 2 * pi, 25)], .03)]
    if gifts: o += [tf(gift(.16, .14, .16, 0), m=TR((-.07, .02, .64)) @ R3(.3, 'Y')), tf(gift(.13, .13, .2, 1, 'x_red'), m=TR((.08, .06, .62)) @ R3(-.25, 'Y')), tf(gift(.12, .12, .12, 3), m=TR((.03, -.10, .66)) @ R3(.4, 'X')), tf(cane(.24, .014, .045), m=TR((.0, .02, .62)) @ R3(-.2, 'X')), tf(teddy(.30), m=TR((-.03, -.13, .66)))]
    return tf(join(o, 'sack'), s=s)
def teddy(s=1.):
    o = [sphere('t', (0, 0, .30), .20, 'x_brown', 16, 12, (1, .85, 1.05)), sphere('t', (0, -.02, .62), .165, 'x_brown', 16, 12), sphere('t', (0, -.10, .29), .13, 'x_tan', 14, 10, (1, .72, 1.1)), sphere('t', (0, -.15, .585), .075, 'x_tan', 12, 8, (1.1, .8, .85)), sphere('t', (0, -.21, .61), .024, 'black', 8, 6, (1.3, .8, 1))]
    for k in (-1, 1): o += [sphere('t', (k * .12, 0, .75), .06, 'x_brown', 12, 8, (1, .6, 1)), sphere('t', (k * .12, -.028, .75), .036, 'x_tan', 10, 6, (1, .5, 1)), sphere('t', (k * .06, -.155, .66), .019, 'black', 8, 6), sphere('t', (k * .20, -.07, .38), .075, 'x_brown', 12, 8, (.85, 1.1, 1.5)), sphere('t', (k * .12, -.17, .10), .09, 'x_brown', 12, 8, (1, 1.35, 1)), sphere('t', (k * .12, -.285, .10), .055, 'x_tan', 10, 6, (1, .3, 1))]
    o.append(tf(bow(.9), (0, -.15, .47))); return tf(join(o, 'teddy'), s=s)
def train(s=1., cars=1):
    def wheels(xs, r=.045): return [q for x in xs for k in (-1, 1) for q in (tf(lathe('w', [(.0001, 0), (r, 0), (r, .018), (.0001, .018)], 'x_red', 16), m=TR((x, k * .085 + (.0 if k > 0 else -.0), r)) @ R3(-k * pi / 2, 'X')), sphere('w', (x, k * .108, r), .012, 'gold', 8, 6))]
    o = [box('l', (0, 0, .075), (.40, .15, .03), 'black', .005, 3), tf(lathe('l', [(.0001, 0), (.066, 0), (.066, .22), (.0001, .22)], 'x_green', 20, 3, 3), m=TR((-.04, 0, .155)) @ R3(pi / 2, 'Y')), box('l', (-.12, 0, .185), (.13, .15, .19), 'x_red', .006, 3), box('l', (-.12, 0, .29), (.17, .19, .02), 'black', .005, 3), lathe('l', [(.018, .20), (.018, .27), (.034, .31), (.028, .312), (.0001, .29)], 'gold', 14, G, G, (.12, 0, 0)), sphere('l', (.04, 0, .225), .024, 'gold', 12, 8), tf(ring_tube('l', (0, 0, 0), .066, .006, 'gold', 24, 6), m=TR((.17, 0, .155)) @ R3(pi / 2, 'Y'))] + wheels((-.13, .0, .12))
    for c in range(cars): x = -.42 * (c + 1); o += [box('c', (x, 0, .085), (.30, .16, .02), 'black', .004, 3), box('c', (x, 0, .13), (.28, .15, .08), ('x_wrap', 'x_red')[c % 2], .005, 3), tube('c', [(x + .15, 0, .08), (x + .24, 0, .08)], .008, 'gold', 6)] + wheels((x - .09, x + .09), .038) + [tf(gift(.09, .09, .09, (c + 1) % 4, 'x_ribbon'), (x - .06, 0, .16)), sphere('c', (x + .05, 0, .19), .045, 'x_orn_r', 12, 8)]
    return tf(join(o, 'train'), s=s)
def nutcracker(s=1.):
    o = [lathe('n', [(.0001, 0), (.20, 0), (.20, .05), (.17, .07), (.0001, .07)], 'x_green', 28, 3, 3), ring_tube('n', (0, 0, .055), .20, .008, 'gold', 32, 6)]
    for k in (-1, 1): o += [lathe('n', [(.055, .07), (.06, .12), (.052, .30), (.055, .42)], 'black', 14, 3, 3, (k * .068, 0, 0)), sphere('n', (k * .068, -.045, .10), .056, 'black', 12, 8, (1, 1.45, .7)), lathe('n', [(.060, .42), (.064, .55), (.066, .62)], 'x_white', 14, 3, 3, (k * .066, 0, 0)), tf(lathe('n', [(.045, -.30), (.05, -.2), (.045, -.06), (.055, 0), (.0001, .04)], 'x_red', 14, 3, 3), m=TR((k * .175, 0, .97)) @ R3(k * -.10, 'Y')), sphere('n', (k * .205, -.01, .645), .042, 'x_skin', 10, 8), lathe('n', [(.0001, 0), (.07, .0), (.075, .015), (.05, .035), (.0001, .045)], 'gold', 18, G, G, (k * .165, 0, .985)), ring_tube('n', (k * .200, 0, .69), .048, .008, 'gold', 18, 6)]
    o += [lathe('n', [(.13, .58), (.135, .64), (.125, .72), (.145, .92), (.135, 1.0), (.06, 1.04), (.055, 1.08)], 'x_red', 24, 3, 3), lathe('n', [(.137, .70), (.140, .715), (.140, .745), (.134, .76)], 'black', 24, 3, 3), box('n', (0, -.135, .73), (.05, .02, .045), 'gold', .004, G)] + [sphere('n', (k * .05, -.138 + .004 * i, .80 + .055 * i), .012, 'gold', 8, 6) for k in (-1, 1) for i in range(4)] + [tube('n', [(-.05, -.142, .80 + .055 * i), (.05, -.142, .80 + .055 * i)], .004, 'gold', 6) for i in range(4)]
    o += [lathe('n', [(.075, 1.06), (.098, 1.10), (.10, 1.22), (.096, 1.31)], 'x_skin', 22, 3, 3), lathe('n', [(.104, 1.29), (.112, 1.31), (.118, 1.50), (.125, 1.56), (.0001, 1.58)], 'black', 24, 3, 3), ring_tube('n', (0, 0, 1.30), .108, .009, 'gold', 26, 6), ring_tube('n', (0, 0, 1.55), .124, .008, 'gold', 26, 6), tf(star(.045, .012), (0, -.122, 1.42)), sphere('n', (0, -.108, 1.20), .020, 'x_blush', 10, 8), box('n', (0, -.094, 1.125), (.085, .03, .036), 'white', .003, 3), tube('n', [(-.05, -.095, 1.107), (.05, -.095, 1.107)], .005, 'x_berry', 6)]
    for k in (-1, 1): o += [sphere('n', (k * .036, -.092, 1.236), .013, 'white', 10, 6), sphere('n', (k * .036, -.104, 1.236), .0065, 'black', 8, 6), tube('n', [(k * .018, -.103, 1.268), (k * .056, -.092, 1.272)], .0065, 'black', 6), tube('n', bez([(0, -.108, 1.175), (k * .035, -.112, 1.17), (k * .068, -.090, 1.195)], 5), lambda t: .012 * (1 - t) + .002, 'x_white', 8), sphere('n', (k * .06, -.078, 1.18), .016, 'x_blush', 8, 6)]
    o += [roll(bez([(-.075, -.05, 1.12), (-.045, -.098, 1.04), (0, -.112, .99), (.045, -.098, 1.04), (.075, -.05, 1.12)], 4), lambda t: .018 + .022 * sin(pi * t), 'x_white', 8, 3), roll([(.108 * cos(a), .108 * sin(a), 1.26) for a in np.linspace(.4, pi - .4, 9)], .03, 'x_white', 8, 4), tube('n', [(-.205, -.03, .55), (-.215, -.05, 1.25)], .008, 'gold', 8), tf(star(.05, .012, 'gold', 4, .3), (-.216, -.05, 1.30))]
    return tf(join(o, 'nutcracker'), s=s)
def sleigh(load=True):
    """сани 2.4 м, нос смотрит в +X"""
    out_ = bez([(-1.12, 1.26), (-1.16, .80), (-1.02, .45), (-.45, .36), (.45, .36), (.92, .46), (1.12, .78), (1.02, 1.02), (.88, .92), (.62, .74), (.18, .68), (-.22, .80), (-.52, 1.12), (-.82, 1.36), (-1.12, 1.26)] and [(x, 0, z) for x, z in [(-1.12, 1.26), (-1.16, .80), (-1.02, .45), (-.45, .36), (.45, .36), (.92, .46), (1.12, .78), (1.02, 1.02), (.88, .92), (.62, .74), (.18, .68), (-.22, .80), (-.52, 1.12), (-.82, 1.36)]], 5); ol = [(p.x, p.z) for p in out_]; o = []
    for k in (-1, 1):
        o.append(tf(prism('sl', ol, .035, 'x_red', .006, 1, 1.5), (0, k * .46, 0))); o.append(tube('sg', [(x, k * .485, z) for x, z in ol + ol[:1]], .016, 'gold', 8, None, G, G)); o.append(tf(flake(.15, .012), (-.62, k * .482, .80))); o.append(tf(star(.07, .012), (.1, k * .482, .52))); o.append(tf(star(.05, .012), (.55, k * .482, .55))); o.append(tf(star(.05, .012), (-.25, k * .482, .58)))
        rn = bez([(-1.35, k * .40, .06), (-.9, k * .40, .03), (.4, k * .40, .03), (1.0, k * .40, .07), (1.42, k * .40, .34), (1.52, k * .40, .72), (1.34, k * .40, .92), (1.20, k * .40, .78), (1.30, k * .40, .68)], 7); o.append(tube('rn', rn, (.030, .020), 'gold', 8, None, G, G))
        for x in (-.75, -.1, .55): o.append(tube('rs', bez([(x - .10, k * .40, .05), (x, k * .41, .20), (x + .02, k * .43, .40)], 5), .016, 'gold', 8, None, G, G)); o.append(tube('rs', bez([(x + .14, k * .40, .05), (x + .04, k * .41, .20), (x + .02, k * .43, .40)], 5), .016, 'gold', 8, None, G, G))
    bt = [V((x, 0, z)) for x, z in ol[:36]]; o.append(loft('bt', [[(p.x + .02, y, p.z + .02) for y in (-.45, 0, .45)] for p in bt], 'x_red', 1.5, 1.5, (False, False), False)); s_ = o[-1].modifiers.new('s', 'SOLIDIFY'); s_.thickness = .03; s_.offset = 0; apply(o[-1])
    o.append(tf(props.cushion('u', .26, .42, .12, (0, 0, 0), 'velvet', 9), (-.55, 0, .60))); o.append(box('ub', (-.55, 0, .50), (.52, .84, .20), 'wood', .01, 1.4)); o.append(tf(props.cushion('u', .42, .34, .09, (0, 0, 0), 'velvet', 9, 'y'), m=TR((-.98, 0, .94)) @ R3(pi / 2 + 0, 'Z') @ R3(-.18, 'X')))
    o += [roll([(-1.14, y, 1.28) for y in np.linspace(-.5, .5, 14)], .055, seed=1), roll([(1.06, y, 1.02) for y in np.linspace(-.48, .48, 14)], .045, seed=2)] + [tf(bell(.05), (1.10, y, .90)) for y in (-.3, -.1, .1, .3)]
    if load: o += [tf(sack(1.0), (.38, .02, .40)), tf(gift(.30, .28, .22, 1, 'x_red'), m=TR((-.02, -.22, .42)) @ R3(.3, 'Z')), tf(gift(.24, .24, .30, 3), m=TR((-.05, .22, .42)) @ R3(-.2, 'Z')), tf(gift(.2, .2, .2, 2, 'x_red'), m=TR((.80, .24, .52)) @ R3(.5, 'Z')), tf(teddy(.62), m=TR((-.52, .16, .70)) @ R3(pi / 2, 'Z')), tf(gift(.26, .22, .18, 0), m=TR((-.55, -.2, .70)) @ R3(1.3, 'Z'))]
    return join(o, 'sleigh')
def gingerhouse(s=1.):
    """пряничный домик ~1 м"""
    W, D, H = .42, .36, .42; R_ = .86; o = [lathe('gs', [(.0001, 0), (.74, 0), (.76, .02), (.72, .05), (.0001, .055)], 'x_icing', 40, 2, 2)]
    front = [(-W, .05), (W, .05), (W, H), (0, R_), (-W, H)]; o += [tf(prism('gw', front, .05, 'x_ginger', .006, 1, 1.6), (0, k * D, 0)) for k in (-1, 1)] + [box('gw', (k * W, 0, (H + .05) / 2), (.05, D * 2, H - .05), 'x_ginger', .006, 1.6) for k in (-1, 1)]
    a = math.atan2(R_ - H, W); L = math.hypot(W, R_ - H) + .13
    for k in (-1, 1):
        M = TR((0, 0, R_ + .03)) @ R3(k * a, 'Y') @ TR((k * L / 2, 0, 0)); o.append(tf(box('gr', (0, 0, 0), (L, D * 2 + .16, .045), 'x_ginger', .008, 1.6), m=M)); nx, ny = 6, 7
        for i in range(nx):
            for j in range(ny): o.append(tf(sphere('gd', (0, 0, 0), 1, ('x_berry', 'x_icing', 'x_mint', 'x_orn_g', 'x_pink')[(i * 2 + j) % 5], 10, 6, (.036, .036, .02)), m=M @ TR((k * (-L / 2 + (i + .6) * L / nx), (j - (ny - 1) / 2) * .118, .026))))
        for y in (-D - .08, D + .08):
            o.append(roll([M @ V((k * (-L / 2 + L * t), y, .0)) for t in np.linspace(0, 1, 14)], .030, 'x_icing', 8, 3, 3, .22))
        e = [M @ V((k * L / 2, y, -.01)) for y in np.linspace(-D - .08, D + .08, 26)]; o.append(tube('gi', e, .024, 'x_icing', 8))
        for i in range(1, 25, 2): q = e[i]; ln = .05 + .06 * rng.random(); o.append(lathe('ic', [(.0001, -ln), (.006, -ln * .6), (.016, -.0), (.0001, .012)], 'x_icing', 7, 1, 1, tuple(q)))
    o.append(roll([(0, y, R_ + .055) for y in np.linspace(-D - .10, D + .10, 16)], .042, 'x_icing', 8, 5, 3, .15))
    # дверь, окна, глазурь на углах
    o += [prism('gd', [(x, z) for x, z in props.arch(.10, .06, (.24, .10), 8)], .02, 'x_choc', .004, 1, 2)]; tf(o[-1], (0, -D - .03, 0)); o.append(tube('gd', [(x, -D - .045, z) for x, z in props.arch(.115, .06, (.24, .115), 8)], .012, 'x_icing', 8)); o.append(sphere('gk', (.06, -D - .045, .2), .012, 'x_orn_g', 8, 6)); o.append(tf(wreath(.05, .05, .25, 0), (0, -D - .055, .27)))
    for x in (-.26, .26): o += [box('gw', (x, -D - .028, .26), (.13, .012, .14), 'x_glow', .002, 2), box('gw', (x, -D - .036, .26), (.012, .012, .14), 'x_icing'), box('gw', (x, -D - .036, .26), (.13, .012, .012), 'x_icing'), tube('gw', [(x - .07, -D - .036, .185), (x + .07, -D - .036, .185), (x + .07, -D - .036, .335), (x - .07, -D - .036, .335), (x - .07, -D - .036, .185)], .010, 'x_icing', 6)]
    o += [tf(lathe('gc', [(.0001, 0), (.055, 0), (.055, .02), (.0001, .02)], 'x_candy', 18, 4, 4), m=TR((0, -D - .028, .60)) @ R3(pi / 2, 'X')), ring_tube('gc', (0, -D - .045, .60), .06, .012, 'x_icing', 20, 6, 'y'), box('ch', (.22, .1, .84), (.12, .12, .26), 'x_ginger', .006, 1.6), roll([(.22 + .075 * cos(t), .1 + .075 * sin(t), .98) for t in np.linspace(0, 2 * pi, 13)], .03, 'x_icing', 8, 6)]
    for x in (-W - .01, W + .01): o.append(candybar([(x, -D - .02, .05), (x, -D - .02, H + .02)], .024)); o.append(candybar([(x, D + .02, .05), (x, D + .02, H + .02)], .024))
    for i, (x, y) in enumerate([(-.58, -.30), (.60, -.26), (.55, .22), (-.6, .15)]):
        for j in range(3): o.append(lathe('tr', [(.10 - .028 * j, .05 + .09 * j), (.03 - .008 * j, .17 + .09 * j)], 'x_mint' if i % 2 else 'x_green', 12, 2, 2, (x, y, 0)))
        o.append(sphere('tr', (x, y, .37), .018, 'x_orn_g', 8, 6))
    for i in range(9): x = (i - 4) * .10; o.append(sphere('pt', (x * 1.15, -.60 + .10 * abs(x) ** 1.5, .062), .026, ('x_berry', 'x_mint', 'x_orn_g')[i % 3], 10, 6, (1, 1, .6)))
    return tf(join(o, 'gingerhouse'), s=s)
# ------------------------------------------------------------------ замены предметов стола
def xcrown(name='crown', s=1.0, cloth=True):
    if name != 'crown': # украшение на спинках, барабане и слоте: звезда в остролисте
        o = [tf(star(.085, .022), (0, 0, .085))] + [tf(holly(1.15, 2), m=TR((k * .035, -.012, .012)) @ R3(k * 1.0, 'Y')) for k in (-1, 1)]; o = join(o, name); return tf(o, s=s)
    o = [_crown('c', 1.0, cloth), roll([(.108 * cos(a), .108 * sin(a), .010) for a in np.linspace(0, 2 * pi, 41)], .021, seed=7, us=6)] + [tf(holly(.62, 2), m=R3(a, 'Z') @ TR((0, -.126, .012)) @ R3(-.2, 'X')) for a in (0, pi / 2, pi, 3 * pi / 2)]; return tf(join(o, name), s=s)
_crown = props.crown; props.crown = xcrown
_chair = props.chair
def throne():
    """кресло Санты: стёганая спинка, опушка, подлокотники-леденцы"""
    o = [_chair('t', .40, .56, 2.00, 'wood', 'velvet', 1, 1, 9, .88, .10)]; D, seat, lean, H = .27, .56, .10, 1.44; tilt = TR((0, D, seat)) @ R3(-math.atan2(lean, H), 'X')
    pth = [tilt @ V((x * 1.10, -.015, z * 1.02)) for x, z in props.arch(.40, .1, (H - .36, .38), 14)]; o.append(roll(pth, .062, seed=8, n=12, us=3)); o.append(tf(star(.13, .035), m=TR((0, .37, 2.10)))); o += [tf(holly(2.2, 2), m=TR((k * .10, .33, 2.02)) @ R3(k * 1.1, 'Y')) for k in (-1, 1)]
    for k in (-1, 1): o += [candybar([(k * .52, .36, 0), (k * .52, .36, 1.72)], .034, 14), sphere('kb', (k * .52, .36, 1.78), .062, 'x_orn_g', 16, 10), ring_tube('g', (k * .52, .36, 1.70), .045, .012, 'gold', 20, 6), roll([(k * .47, y, .905) for y in np.linspace(-.30, .12, 10)], .042, seed=9 + k), tf(bow(1.5), (k * .52, .31, 1.45))]
    o.append(roll([(x, -.31, .535) for x in np.linspace(-.42, .42, 16)], .034, seed=12)); return join(o, 'throne')
props.throne = throne
def mug():
    """кружка какао с зефиром вместо кубка"""
    pr = [(.0001, 0), (.030, 0), (.035, .004), (.037, .02), (.038, .075), (.0395, .082), (.0385, .085), (.0355, .080), (.034, .064), (.0001, .064)]; o = [lathe('m', pr, 'x_berry', 32, 3, 3), lathe('m', [(.0353, .070), (.0001, .071)], 'x_cocoa', 24), ring_tube('m', (0, 0, .081), .0375, .0022, 'x_icing', 32, 6), tube('m', bez([(.036, 0, .066), (.058, 0, .064), (.064, 0, .043), (.056, 0, .022), (.036, 0, .020)], 6), .0052, 'x_berry', 10)]
    for i, (x, y) in enumerate([(-.012, .006), (.010, -.010), (.008, .014)]): o.append(tf(box('z', (0, 0, 0), (.014, .014, .012), 'x_icing', .003), m=TR((x, y, .075)) @ R3(i * .7, 'Z') @ R3(.2, 'X')))
    for a in np.linspace(0, 2 * pi, 7)[:-1]: o.append(tf(flake(.011, .0016, 'x_icing'), m=R3(a, 'Z') @ TR((0, -.0385, .042))))
    c = cane(.075, .0042, .013); o.append(tf(c, m=TR((-.014, -.012, .045)) @ R3(-.35, 'Y'))); return join(o, 'goblet')
props.goblet = mug
def cart():
    """лавка торговца: маленькие сани с тем же товаром"""
    k = .118; o = [tf(sleigh(False), m=Matrix.Scale(k, 4) @ TR((0, 0, 0)))]; sk = tf(sack(.13), (-.088, 0, .075)); o.append(sk)
    sh = prism('s', [(-.03, .035), (.03, .035), (.03, 0), (.018, -.028), (0, -.042), (-.018, -.028), (-.03, 0)], .008, 'iron', .002, 2, 3); o.append(tf(sh, m=TR((-.022, -.030, .115)) @ R3(-.25, 'X'))); o.append(tf(prism('s', props.suit_poly('S', .016), .004, 'gold', .0006, 1, 4), m=TR((-.022, -.036, .117)) @ R3(-.25, 'X')))
    for x, y, r, m in [(.018, .022, .017, 'gem_g'), (.055, .018, .015, 'gem_b'), (.080, -.018, .016, 'gem_r')]: o.append(lathe('p', [(.0001, .055), (r * .8, .057), (r, .070), (r * .9, .088), (r * .35, .100), (r * .35, .114), (r * .5, .117)], m, 16, 1, 1, (x, y, 0))); o.append(lathe('k', [(r * .4, .115), (r * .42, .126), (.0001, .128)], 'wood', 10, 1, 1, (x, y, 0)))
    o.append(tf(gift(.034, .034, .034, 0), m=TR((.040, -.028, .056)) @ R3(.4, 'Z'))); COIN = props.COIN
    for i in range(12): a = i * 2.4; o.append(tf(copy(COIN), m=TR((.012 + .02 * cos(a) * (i % 3) / 2, -.004 + .014 * sin(a), .058 + i * .0016)) @ R3(.3 * sin(i), 'X')))
    return join(o, 'cart')
props.cart = cart
def candles(name, n=3): r = props_candles(name, n); b = r[0]; it = garland([(.075 * cos(a), .075 * sin(a), .012) for a in np.linspace(0, 2 * pi, 25)], .055, .05, .0085, .5); q = join([fir(it)] + [sphere('bb', (.085 * cos(a), .085 * sin(a), .022), .0085, ('x_berry', 'x_orn_g')[i % 2], 10, 7) for i, a in enumerate(np.linspace(0, 2 * pi, 9)[:-1])], 'cg'); kids = r[1:]; nb = join([b, q], name); return [nb] + kids
props_candles = props.candle_cluster; props.candle_cluster = candles
# ------------------------------------------------------------------ мастерская: эльф-работник по частям, товар на ленте, шестерни и пресс
def helper():
    """эльф 1.15 м, лицом к -Y; голова и руки отдельно, чтобы двигались в игре"""
    b = [lathe('h', [(.10, .36), (.155, .40), (.150, .50), (.125, .62), (.115, .70), (.07, .76), (.05, .79)], 'x_green', 22, 3, 3), roll([(.155 * cos(a), .155 * sin(a), .385) for a in np.linspace(0, 2 * pi, 25)], .028, seed=3), ring_tube('h', (0, 0, .53), .143, .016, 's_brown', 28, 8), box('h', (0, -.158, .53), (.055, .014, .05), 'gold', .004, G)]
    for i in range(8): a = 2 * pi * i / 8; p = prism('cl', [(-.05, 0), (.05, 0), (0, -.085)], .010, 'x_red', .002, 1, 3); b.append(tf(p, m=R3(a, 'Z') @ TR((0, -.085, .752)) @ R3(-.65, 'X'))); b.append(sphere('cb', R3(a, 4 and 'Z') @ V((0, -.142, .692)), .012, 'gold', 8, 6))
    for k in (-1, 1): st = lathe('h', [(.045, .06), (.050, .20), (.062, .40)], 'x_candy', 14, 3, 3, (k * .070, 0, 0)); b.append(st); b.append(tube('h', bez([(k * .07, .035, .045), (k * .072, -.03, .04), (k * .078, -.11, .035), (k * .082, -.17, .06), (k * .082, -.165, .10)], 5), lambda t: .046 * (1 - t) ** .5 + .008, 'x_red', 12)); b.append(sphere('h', (k * .082, -.165, .11), .016, 'gold', 8, 6))
    body = join(b, 'helper')
    h = [sphere('f', (0, 0, .13), .135, 'x_skin', 22, 16, (1, .92, 1.0)), sphere('f', (0, -.130, .115), .026, 'x_blush', 12, 8), tube('f', bez([(-.052, -.112, .068), (-.025, -.124, .050), (.025, -.124, .050), (.052, -.112, .068)], 5), .0055, 's_mouth', 6)]
    for k in (-1, 1): h += [sphere('f', (k * .048, -.105, .155), .024, 'white', 12, 9, (.9, .7, 1.1)), sphere('f', (k * .046, -.122, .155), .012, 'black', 10, 8, (1, .6, 1.2)), tube('f', bez([(k * .025, -.122, .196), (k * .05, -.118, .205), (k * .078, -.098, .194)], 4), .006, 's_brown', 6), sphere('f', (k * .082, -.090, .105), .024, 'x_blush', 10, 7, (1, .5, .8)), tube('f', bez([(k * .125, .01, .125), (k * .175, .02, .150), (k * .225, .03, .195)], 5), lambda t: (.034 * (1 - t) ** .8 + .003, .013 * (1 - t) + .003), 'x_skin', 10)]
    h += [sphere('f', (0, .022, .150), .140, 's_brown', 18, 12, (1, .92, 1.0)), tube('f', bez([(0, .005, .205), (0, .02, .30), (.03, .06, .38), (.10, .09, .40), (.16, .10, .35)], 6), lambda t: .148 * (1 - t) ** .85 + .010, 'x_red', 18, None, 3, 3), roll([(.140 * cos(a), .128 * sin(a) + .008, .212) for a in np.linspace(0, 2 * pi, 27)], .030, seed=6), sphere('f', (.165, .10, .335), .030, 'x_fur', 12, 8)]
    head = join(h, 'helper_head'); head.location = (0, 0, .79); head.parent = body; out_ = [body, head]
    for k, n in ((-1, 'R'), (1, 'L')):
        a = [limb_(k, [(0, 0, 0), (k * .035, -.02, -.14), (k * .015, -.15, -.20), (-k * .015, -.27, -.17)]), ring_tube('h', (0, 0, 0), .034, .012, 'x_fur', 16, 8)]; tf(a[1], m=TR((-k * .010, -.245, -.176)) @ R3(pi / 2, 'X')); a += [sphere('h', (-k * .018, -.300, -.168), .038, 'x_white', 12, 9, (.9, 1.15, .75)), sphere('h', (-k * .045, -.290, -.150), .015, 'x_white', 8, 6)]
        q = join(a, 'helper_arm_' + n); q.location = (k * .118, 0, .70); q.parent = body; out_.append(q)
    return out_
def limb_(k, P): return tube('h', bez(P, 6), lambda t: .044 - .012 * t, 'x_green', 12, None, 3, 3)
def gear(R=.3, N=14, d=.05, m='gold'):
    t = [((R if i % 4 in (0, 1) else R * .84) * cos(2 * pi * i / (N * 4)), (R if i % 4 in (0, 1) else R * .84) * sin(2 * pi * i / (N * 4))) for i in range(N * 4)]; o = [prism('g', t, d, m, .004, 1, G), tf(sphere('g', (0, 0, 0), R * .22, 'iron', 14, 8, (1, .6, 1)), (0, -d / 2, 0))]
    for i in range(5): a = 2 * pi * i / 5; o.append(tf(lathe('g', [(.0001, 0), (R * .15, 0), (R * .15, .004), (.0001, .004)], 'dark', 14), m=TR((R * .52 * cos(a), -d / 2 - .001, R * .52 * sin(a))) @ R3(pi / 2, 'X')))
    return join(o, 'x_gear')
def goods():
    rob = [box('r', (0, 0, .20), (.18, .12, .20), 'x_orn_b', .01, 3), box('r', (0, 0, .38), (.14, .12, .12), 'x_orn_b', .01, 3), box('r', (0, -.062, .21), (.10, .01, .08), 'x_orn_g', .003, 3)] + [q for k in (-1, 1) for q in (sphere('r', (k * .033, -.062, .395), .017, 'x_bulb', 8, 6), box('r', (k * .05, 0, .05), (.06, .11, .10), 'x_orn_r', .008, 3), tube('r', [(k * .09, 0, .27), (k * .14, -.03, .20), (k * .13, -.09, .19)], .02, 'x_orn_r', 8))] + [tube('r', [(0, 0, .44), (0, 0, .50)], .005, 'iron', 6), sphere('r', (0, 0, .51), .015, 'x_berry', 8, 6)]
    dr = [lathe('d', [(.0001, 0), (.13, 0), (.13, .16), (.0001, .16)], 'x_orn_r', 24, 3, 3), ring_tube('d', (0, 0, .005), .132, .012, 'gold', 28, 6), ring_tube('d', (0, 0, .155), .132, .012, 'gold', 28, 6), lathe('d', [(.122, .163), (.0001, .164)], 'x_white', 24)] + [tube('d', [(.131 * cos(a), .131 * sin(a), .01), (.131 * cos(a + .3), .131 * sin(a + .3), .15)], .004, 'x_ribbon', 5) for a in np.linspace(0, 2 * pi, 11)[:-1]] + [tube('d', [(k * .03 - .06, -.05, .18), (k * .03 + .10, .04, .19)], .007, 'wood', 6) for k in (-1, 1)]
    L = [gift(.30, .28, .24, 0), teddy(.50), gift(.24, .24, .34, 1, 'x_red'), train(.85, 0), gift(.34, .26, .18, 3), join(rob, 'rob'), gift(.26, .26, .26, 2, 'x_red'), join(dr, 'dr')]
    for i, o in enumerate(L): o.name = f'good_{i}'
    return L
if __name__ == '__main__':
    reset(); props.COIN = COIN = props.coin(); all_ = [COIN]
    for v in [xcrown(), props.chair('seat_chair', .27, .47, 1.35, 'wood', 'leather', 1, 1, 0, .69), throne(), props.jester_chair(), props.joker_slot(), props.royal_drum(), props.button(), mug(), candles('candles'), cart(), props.table(), helper(), gear(), goods()]: all_ += v if isinstance(v, list) else [v]
    for o in [q for q in bpy.data.objects if q.type == 'MESH' and q not in all_]: bpy.data.objects.remove(o)
    TMP = os.environ.get('JB_TMP', '/tmp/jb'); os.makedirs(TMP, exist_ok=True); export(TMP + '/xmas_props_raw.glb', all_)
    print({o.name: len(o.data.polygons) for o in all_ if o.type == 'MESH' and len(o.data.polygons) > 1500})
    if len(sys.argv) > 1:
        pos = {'crown': (0, 0, 1.0, 3), 'seat_chair': (1.6, 1, 0, 1), 'throne': (3.2, 1.6, 0, 1), 'jester_chair': (-1.6, 1, 0, 1), 'joker_slot': (-3.4, 1, 1.1, 1), 'royal_drum': (0, 4, 2.0, 1), 'button': (.9, -.6, .8, 3), 'goblet': (-.7, -.6, .9, 4), 'candles': (1.5, -.6, .8, 3), 'cart': (-2.2, -.6, .5, 4), 'coin': (.3, -.6, .8, 9), 'helper': (-.6, .4, 0, 1.0), 'x_gear': (2.3, .5, .4, 1)}; pos.update({f'good_{i}': (-3.6 + .5 * i, -1.6, 0, 1) for i in range(8)})
        for o in all_:
            if o.parent: continue
            if o.name in pos: a, b, c, s = pos[o.name]; o.location = (a, b, c); o.scale = (s,) * 3; o.rotation_euler = (0, 0, .35 if o.name not in ('royal_drum', 'helper') else 0)
            else: o.location = (0, -30, 0)
        for x, y, f in ((-6, 3.5, sleigh), (6.2, 2, gingerhouse), (5, .2, nutcracker)): tf(f(), (x, y, 0), .3)
        tf(wreath(), (-5.6, .6, 1)); world((.5, .55, .7), .35); light('AREA', (3, -4, 5), 500, (1, .85, .65), 3, (0, 0, 1)); light('AREA', (-5, -2, 3), 260, (.6, .7, 1), 3, (0, 0, 1)); render(sys.argv[1], (0, -8.5, 2.4), (0, 1, 1.1), 1800, 800, 27, 16)
