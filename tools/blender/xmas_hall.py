"""Дом Санты: бревенчатый зал с камином, ёлкой, санями и мастерской. usage: xmas_hall.py build | bake <cool|warm> <arch|decor> | preview <png> [x y z tx ty tz]
Те же оси и опорные точки, что у тронного зала (hall.py): игрок смотрит вдоль +Y, трон в (0, 13.6), подиум Джестера в (0, 2.95)."""
import os
os.environ['JB_EDITION'] = 'xmas'
from common import *
import props
import xmas_props as X
from xmas_props import V, R3, TR, fir, garland, star, flake, holly, bow, gift, candybar, cane, wreath, roll, along
W, Y0, Y1, SP, RIDGE = 7.0, -9.0, 15.0, 4.7, 9.7
TMP = os.environ.get('JB_TMP', '/tmp/jb'); os.makedirs(TMP, exist_ok=True)
BASE.update({'x_stone': ('8d8578', .9, 0), 'x_ash': ('1a1512', .95, 0), 'x_curt': ('9a1420', .85, 0)})
r = np.random.default_rng(77); BULB = []; LAMPS = []
def bulbs(path, step=.16, drop=.035, off=0): # гирлянда лампочек: провод + огоньки
    P, T, N, B = frames(path); acc = 0; o = [tube('wire', path, .0055, 'x_green', 4)]
    for k in range(len(P) - 1):
        L = (P[k + 1] - P[k]).length; t = acc
        while t < L: BULB.append((P[k].lerp(P[k + 1], t / L) + V((0, 0, -drop)), (len(BULB) + off) % 5)); t += step
        acc = t - L
    return o
def swag(a, b, sag, n=14): a, b = V(a), V(b); return [a.lerp(b, t) + V((0, 0, -sag * 4 * t * (1 - t))) for t in np.linspace(0, 1, n)]
def wall(L, H, holes, xf, m='x_log', U=1 / 1.75, gable=False):
    out_ = [(-L / 2, 0), (L / 2, 0), (L / 2, H), (-L / 2, H)] if not gable else [(-L / 2, 0), (L / 2, 0), (L / 2, H), (0, RIDGE + .35), (-L / 2, H)]
    o = tf(prism('w', out_, .4, m), (0, .2, 0)); cut = [box('k', ((x0 + x1) / 2, .2, (z0 + z1) / 2), (x1 - x0, 1.2, z1 - z0), m) for x0, z0, x1, z1 in holes]
    for c in cut: q = o.modifiers.new('b', 'BOOLEAN'); q.object = c; q.operation = 'DIFFERENCE'; q.solver = 'EXACT'; apply(o); bpy.data.objects.remove(c)
    for p in o.data.polygons: p.use_smooth = False
    boxuv(o, U)
    for p in o.data.polygons: # брёвна всегда лежат горизонтально
        if abs(p.normal.z) < .5:
            for li in p.loop_indices: c = o.data.vertices[o.data.loops[li].vertex_index].co; o.data.uv_layers[0].data[li].uv = ((c.x if abs(p.normal.y) > .5 else c.y) * U, c.z * U)
    o.data.transform(xf); return o
def window(x0, z0, x1, z1, xf, nx=3, nz=3, big=False):
    w, h, cx = x1 - x0, z1 - z0, (x0 + x1) / 2; A, D = [], []; t = .13
    for x in (x0 - t / 2, x1 + t / 2): A.append(box('fr', (x, -.03, (z0 + z1) / 2), (t, .16, h + 2 * t), 'wood', .015, 1.2))
    A += [box('fr', (cx, -.03, z1 + t / 2), (w + 2 * t, .18, t), 'wood', .015, 1.2), box('fr', (cx, -.12, z0 - .05), (w + .5, .36, .09), 'wood', .015, 1.2)]
    for i in range(1, nx): A.append(box('m', (x0 + w * i / nx, .18, (z0 + z1) / 2), (.045, .06, h), 'wood', .006, 1.2, 1))
    for i in range(1, nz): A.append(box('m', (cx, .18, z0 + h * i / nz), (w, .06, .045), 'wood', .006, 1.2, 1))
    # снег на переплётах и сугроб на подоконнике снаружи
    for i in range(nx):
        a, b = x0 + w * i / nx, x0 + w * (i + 1) / nx
        for j in range(nz): z = z0 + h * j / nz + .02; q = r.uniform(.03, .07) * (1.7 if j == 0 else 1); A.append(loft('sn', [[(a + (b - a) * u, .205, z), (a + (b - a) * u, .235, z), (a + (b - a) * u, .235, z + q * (1 - .75 * sin(pi * u) ** .7) + .01), (a + (b - a) * u, .205, z + q * (1 - .75 * sin(pi * u) ** .7) + .01)] for u in np.linspace(0, 1, 9)], 'x_white'))
    g = obj('g', [(x0, .24, z0), (x1, .24, z0), (x1, .24, z1), (x0, .24, z1)], [[0, 1, 2, 3]], 'glass_snow', [(x0, z0), (x1, z0), (x1, z1), (x0, z1)], False)
    # шторы
    rod = z1 + t + .10
    D.append(tube('cr', [(x0 - .45, -.16, rod), (x1 + .45, -.16, rod)], .022, 'gold', 10, None, 3, 3)); D += [sphere('cr', (x, -.16, rod), .045, 'gold', 12, 8) for x in (x0 - .47, x1 + .47)]
    for k, xe in ((-1, x0 - .40), (1, x1 + .40)):
        N, M = 26, 14; vs, uv, f = [], [], []; zb = z0 - .35 if not big else z0 - .1
        for j in range(M + 1):
            v = j / M; pin = .50 + .50 * abs(v - .62) ** .8 / .62 ** .8 if v < .62 else .50 + .22 * ((v - .62) / .38); wd = (.78 if big else .62) * pin
            for i in range(N + 1): u = i / N; vs.append((xe - k * wd * u, -.16 + .038 * sin(u * 26) * (.5 + .5 * pin), rod - (rod - zb) * v)); uv.append((u * 1.1, v * (rod - zb) / 1.4))
        for j in range(M):
            for i in range(N): a = j * (N + 1) + i; f.append([a, a + 1, a + N + 2, a + N + 1])
        c = obj('cu', vs, f, 'velvet', uv); D.append(c); zt = rod - (rod - zb) * .62; D.append(tf(bow(1.5, 'x_ribbon'), (xe - k * .16, -.23, zt)))
        ed = [vs[M * (N + 1) + i] for i in range(N + 1)]; D.append(roll(ed, .035, seed=int(z0 * 10) + k))
    # хвойная гирлянда с огнями поверху
    pth = swag((x0 - .5, -.22, rod + .06), (cx, -.22, rod + .02), .12, 8) + swag((cx, -.22, rod + .02), (x1 + .5, -.22, rod + .06), .12, 8)[1:]; D.append(fir(garland(pth, .24, .22, .05, .8, r))); n0 = len(BULB); D += bulbs([p + V((0, -.09, -.02)) for p in pth], .17); [D.append(tf(holly(1.7, 3), m=TR(p + V((0, -.12, 0))) @ R3(a, 'Y'))) for p, a in ((pth[0], .4), (pth[7], 0), (pth[-1], -.4))]
    for i in range(n0, len(BULB)): BULB[i] = (xf @ BULB[i][0], BULB[i][1])
    for o in A + D + [g]: o.data.transform(xf)
    return A, D, g
def tree(x, y, H=4.9, R0=1.5):
    D = [lathe('tr', [(.13, .0), (.10, H * .5), (.03, H * .96)], 'x_brown', 12, 2, 2, (x, y, .3)), lathe('tb', [(.0001, 0), (.42, 0), (.46, .06), (.40, .42), (.44, .46), (.44, .50), (.0001, .44)], 'x_red', 28, 2, 2, (x, y, .0)), props.ring_tube('tb', (x, y, .47), .44, .022, 'gold', 36, 8)]; it = []; z = .62; L = 0
    while z < H:
        t = (z - .62) / (H - .62); rad = R0 * (1 - t) ** .88 + .10; n = max(5, int(26 * (1 - t) ** .7) + 3)
        for i in range(n):
            a = 2 * pi * (i + .5 * (L % 2)) / n + r.uniform(-.1, .1); d = V((cos(a), sin(a), 0)); q = rad * r.uniform(.88, 1.06); root = V((x, y, z)) + d * q * .22; dirv = d + V((0, 0, -.30 + .55 * t + r.uniform(-.08, .08))); it.append((along(root, dirv, 0) if 0 else frame_(root, dirv, r.uniform(-.35, .35)), q * .86, .30 + q * .46))
            if r.random() < .75: it.append((frame_(root + d * q * .25 + V((0, 0, .02)), dirv + V((0, 0, .32)), r.uniform(-.9, .9)), q * .55, .26 + q * .28))
        z += .125 + .06 * (1 - t); L += 1
    D.append(fir(it)); surf = lambda a, t, off=0: V((x + (R0 * (1 - t) ** .88 + .06 + off) * cos(a), y + (R0 * (1 - t) ** .88 + .06 + off) * sin(a), .62 + (H - .62) * t - .16 * (1 - t)))
    P = [surf(a, t, -.04) for t, a in ((k / 260, k / 260 * 2 * pi * 8.5) for k in range(4, 252))]; D += bulbs(P, .15, 0); G_ = [surf(a + 1.2, t, .0) + V((0, 0, .05 * sin(a * 9))) for t, a in ((k / 240, k / 240 * 2 * pi * 6) for k in range(4, 226))]; D.append(roll(G_, .020, 'x_ribbon', 6, 5, 3, .3))
    M = ['x_orn_r', 'x_orn_g', 'x_orn_b', 'x_orn_r', 'x_white']
    for i in range(96):
        t = (i / 96) ** 1.25 * .93; a = i * 2.39996; c = surf(a, t, .03); s = .072 * (1 - .4 * t) * r.uniform(.85, 1.2); D += X.ornament(c + V((0, 0, -.05)), s, M[i % 5])
        if i % 9 == 4: D.append(tf(cane(.20, .014, .04), m=TR(surf(a + .2, t, .06)) @ R3(a + pi / 2, 'Z') @ R3(.2, 'Y')))
        if i % 11 == 6: D.append(tf(bow(.95), m=TR(surf(a - .2, t, .08)) @ R3(a + pi / 2, 'Z')))
    D += [tf(star(.27, .07, 'gold', 5, .45, .012), (x, y, H + .27)), tf(star(.14, .10, 'x_bulb', 5, .45, .01), (x, y, H + .27))]; return D
def frame_(p, d, roll_=0.): # лапа растёт вдоль d, лицом вверх
    d = V(d).normalized(); s = d.cross(V((0, 0, 1))).normalized(); n = s.cross(d).normalized(); M = Matrix((s, -n, d)).transposed().to_4x4(); M.translation = p; return M @ R3(roll_, 'Z')
def fireplace(cx, y):
    A, D = [], []; w, h = 1.15, 1.02 # очаг
    for k in (-1, 1): A.append(box('fp', (cx + k * (w / 2 + .24), y - .38, .72), (.48, .80, 1.44), 'stone', .03, 1 / 1.5))
    A += [box('fp', (cx, y - .38, h + .26), (w + .96, .80, .46), 'stone', .03, 1 / 1.5), box('fp', (cx, y - .05, .6), (w, .1, 1.3), 'x_ash'), box('fp', (cx, y - .42, .04), (w + 1.3, 1.25, .10), 'plain', .02, 1), box('fp', (cx, y - .30, 4.6), (1.62, .62, 6.2), 'stone', .04, 1 / 1.5), box('mt', (cx, y - .46, 1.56), (w + 1.34, 1.02, .13), 'wood', .025, 1.2)]
    for k in (-1, 1): A.append(prism('mb', [(-.07, 0), (.07, 0), (.07, .26), (-.07, .26)], .26, 'wood', .02, 1, 1.2)); tf(A[-1], (cx + k * (w / 2 + .24), y - .86, 1.24))
    for i, (a, z, q, rr) in enumerate([(.10, .15, 0, .075), (-.13, .16, .05, .07), (0, .28, .03, .065), (.05, .20, -.16, .06)]): D.append(tf(tube('lg', [(-.42 + .06 * i, 0, 0), (0, .01, .01), (.42 - .04 * i, 0, 0)], rr, 'x_brown', 12, None, 3, 3), m=TR((cx + a * .4, y - .34 + q, z)) @ R3(a * 1.6, 'Z')))
    for i in range(7): D.append(tube('gt', [(cx - .42 + .14 * i, y - .80, .09), (cx - .42 + .14 * i, y - .80, .34), (cx - .42 + .14 * i, y - .78, .42)], .009, 'iron', 6))
    D.append(tube('gt', [(cx - .5, y - .80, .28), (cx + .5, y - .80, .28)], .012, 'iron', 8)); [LAMPS.append(('fire', (cx + dx, y - .40, .26), s)) for dx, s in ((-.24, 1), (0, 1), (.24, 1), (-.12, 1), (.13, 1))]
    # полка: гирлянда, чулки, щелкунчики, свечи
    pt = []; [pt.extend(swag((cx - 1.2 + .6 * i, y - .99, 1.60), (cx - .6 + .6 * i, y - .99, 1.60), .14, 8)[:-1]) for i in range(4)]; D.append(fir(garland(pt, .26, .24, .035, .8, r))); D.extend(bulbs([p + V((0, -.10, 0)) for p in pt], .13)); [D.append(tf(bow(1.6), (cx - 1.2 + .6 * i, y - 1.10, 1.60))) for i in range(5)]
    for i in range(4): D.append(tf(sock(), m=TR((cx - .9 + .6 * i, y - 1.03, 1.42)) @ R3((-.08, .05, -.03, .09)[i], 'Y')))
    D += [tf(X.nutcracker(.34), (cx - .95, y - .42, 1.625)), tf(X.nutcracker(.34), (cx + .95, y - .42, 1.625)), tf(X.teddy(.42), (cx + .42, y - .42, 1.625)), tf(X.train(.7, 1), (cx - .28, y - .5, 1.625))]
    D.append(tf(wreath(.46, .24, 1.3), (cx, y - .70, 2.95))); n0 = len(BULB); [BULB.append((V((cx + .46 * cos(a), y - .80, 2.95 + .46 * sin(a))), i % 5)) for i, a in enumerate(np.linspace(0, 2 * pi, 19)[:-1])]
    return A, D
def sock(s=1.):
    P = bez([(0, 0, 0), (0, 0, -.14), (0, 0, -.26), (.03, 0, -.36), (.12, 0, -.40), (.19, 0, -.385)], 5); o = loft('sk', [[p + V((0, 1, 0)) * cos(a) * .045 + (V((1, 0, 0)) if k < 14 else V((.35, 0, .93))) * sin(a) * q for a in [2 * pi * i / 18 for i in range(18)]] for k, (p, q) in enumerate(zip(P, np.interp(np.linspace(0, 1, len(P)), [0, .5, .7, .9, 1], [.078, .070, .076, .068, .028])))], 'x_knit', 3, 2); return tf(join([o, roll([(.082 * cos(a), .050 * sin(a), .0) for a in np.linspace(0, 2 * pi, 19)], .030, seed=2), candybar([(.03, 0, 0), (.035, 0, .10), (.06, 0, .13), (.085, 0, .11)], .010, 8), tf(gift(.07, .06, .10, 1), (-.03, 0, .0))], 'sock'), s=s)
def lantern_pole(x, y, k): # карамельная трость с фонарём
    o = [lathe('lp', [(.0001, 0), (.22, 0), (.22, .05), (.16, .09), (.07, .12), (.0001, .12)], 'x_green', 28, 2, 2, (x, y, 0)), props.ring_tube('lp', (x, y, .05), .22, .012, 'gold', 30, 6)]; P = [(x, y, .1), (x, y, 1.0), (x, y, 1.95)] + [(x + k * .22 * (1 - cos(a)), y, 1.95 + .22 * sin(a)) for a in np.linspace(.3, 3.4, 10)]; o.append(candybar(P, .042, 14)); c = V((x + k * .43, y, 1.86)); o.append(tube('lh', [c, c + V((0, 0, -.14))], .006, 'gold', 6)); z = c.z - .60
    o += [lathe('ln', [(.10, .0), (.105, .02), (.09, .035)], 'gold', 6, G_, G_, (c.x, c.y, z), False), lathe('ln', [(.10, .36), (.115, .37), (.05, .44), (.02, .47), (.0001, .47)], 'gold', 6, G_, G_, (c.x, c.y, z), False), lathe('ln', [(.0001, .02), (.09, .02)], 'gold', 6, G_, G_, (c.x, c.y, z), False), lathe('wx', [(.030, .02), (.028, .17), (.0001, .165)], 'wax', 12, 1, 1, (c.x, c.y, z))] + [tube('ln', [(c.x + .095 * cos(a), c.y + .095 * sin(a), z + .02), (c.x + .095 * cos(a), c.y + .095 * sin(a), z + .37)], .007, 'gold', 5) for a in np.linspace(0, 2 * pi, 7)[:-1]]
    LAMPS.append(('candle', (c.x, c.y, z + .185), 1)); o.append(tf(bow(1.7), (x, y - .06, 1.62))); o.append(tf(holly(1.8, 3), (x, y - .06, 1.66))); return o
G_ = 3.0
def conveyor(x0=4.45, ya=13.3, yb=4.2):
    """лента идёт от машины к игроку; полотно отдельно (x_belt), чтобы ехало"""
    D = []; h, w, ym, L = .86, .36, (ya + yb) / 2, ya - yb
    for k in (-1, 1): D += [box('cv', (x0 + k * (w + .045), ym, h - .02), (.07, L, .20), 'x_red', .012, 1), box('cv', (x0 + k * (w + .045), ym, h + .085), (.085, L, .018), 'gold', .004, G_), tube('cv', [(x0 + k * (w + .02), ya, .30), (x0 + k * (w + .02), yb, .30)], .02, 'iron', 8)]
    for y in np.linspace(yb + .15, ya - .1, 8): D += [box('cl', (x0 + k * (w + .02), y, h / 2 - .05), (.07, .07, h - .1), 'x_green', .008, 1) for k in (-1, 1)] + [box('cl', (x0, y, .30), (w * 2, .05, .05), 'x_green', .006, 1)]
    for y in np.arange(yb + .1, ya, .30): D.append(tf(tube('ro', [(-w, 0, 0), (w, 0, 0)], .05, 'iron', 8, None, 2, 2), (x0, y, h - .08)))
    for i, y in enumerate(np.arange(yb + .35, ya - .2, .62)): D += [tf(star(.06, .014) if i % 2 else flake(.075, .010), m=TR((x0 - w - .085, y, h - .02)) @ R3(-pi / 2, 'Z'))]
    # приёмный мешок у конца ленты
    D.append(tf(X.sack(1.15), (x0, yb - .55, 0)))
    # машина подарков
    m0 = (x0, ya + .62); D += [box('mc', (m0[0], m0[1] + .10, .95), (1.55, 1.25, 1.90), 'x_green', .05, 1), box('mc', (m0[0], m0[1] + .10, 1.95), (1.70, 1.40, .10), 'gold', .02, G_), box('mc', (m0[0], m0[1] + .10, .06), (1.70, 1.40, .12), 'wood', .02, 1), box('mc', (m0[0], m0[1] - .53, 1.22), (.94, .12, .74), 'x_red', .02, 1), box('mc', (m0[0], m0[1] - .585, 1.20), (.78, .04, .62), 'dark'), lathe('mc', [(.50, 0), (.56, .02), (.56, .10), (.46, .20), (.30, .40), (.22, .55)], 'x_red', 28, 1, 1, (m0[0] + .05, m0[1] + .1, 2.0)), props.ring_tube('mc', (m0[0] + .05, m0[1] + .1, 2.09), .56, .02, 'gold', 36, 6)]
    D += [candybar(bez([(m0[0] + .05, m0[1] + .1, 2.5), (m0[0] + .05, m0[1] + .1, 3.1), (m0[0] + .30, m0[1] + .1, 3.6), (m0[0] + .95, m0[1] + .1, 3.75), (m0[0] + 1.5, m0[1] + .1, 4.1), (m0[0] + 1.6, m0[1] + .1, 6.2)], 7), .13, 16)] + [props.ring_tube('mc', (m0[0] + .05, m0[1] + .1, z), .15, .03, 'gold', 24, 6) for z in (2.55, 2.95)]
    for i in range(12): a = pi * i / 11; D.append(sphere('mb', (m0[0] + .60 * cos(a) * 1.0, m0[1] - .56, 1.60 + .16 * sin(a)), .022, 'gold', 8, 6)); BULB.append((V((m0[0] + .60 * cos(a), m0[1] - .60, 1.60 + .16 * sin(a))), i % 5))
    for i, (dx, m) in enumerate(((-.62, 'x_orn_r'), (-.62, 'x_orn_g'), (-.62, 'x_orn_b'))): D.append(sphere('kn', (m0[0] + dx, m0[1] - .55, 1.05 - i * .16), .045, m, 12, 8))
    D += [tf(lathe('dl', [(.0001, 0), (.15, 0), (.15, .02), (.0001, .02)], 'x_white', 28), m=TR((m0[0] - .80, m0[1] - .02, 1.45)) @ R3(-pi / 2, 'Y')), tf(props.ring_tube('dl', (0, 0, 0), .15, .018, 'gold', 28, 6), m=TR((m0[0] - .80, m0[1] - .02, 1.45)) @ R3(-pi / 2, 'Y')), tube('dl', [(m0[0] - .83, m0[1] - .02, 1.45), (m0[0] - .83, m0[1] + .04, 1.56)], .008, 'x_red', 6)]
    # помост и верстак эльфов за лентой, полки с игрушками на стене
    D += [box('pl', (x0 + 1.05, (ya + yb) / 2 - .2, .10), (.95, L - .8, .20), 'x_roof', .02, .6)]
    for z in (2.35, 2.85): D.append(box('sh', (W - .20, 8.45, z), (.34, 2.3, .05), 'wood', .008, 1.2))
    Q = [X.teddy(.55), gift(.24, .24, .22, 1, 'x_red'), X.nutcracker(.27), tf(X.train(.7, 0), rz=pi / 2), gift(.22, .22, .3, 0), X.teddy(.5), gift(.26, .22, .2, 3), X.nutcracker(.27)]
    for i, q in enumerate(Q): D.append(tf(q, m=TR((W - .22, 7.6 + .57 * (i % 4), 2.375 + .5 * (i // 4))) @ R3(-pi / 2, 'Z')))
    vs = [(x, y, h + .015) for y in (yb, ya) for x in (x0 - w, x0 + w)]; belt = obj('x_belt', vs, [[0, 1, 3, 2]], 'x_belt', [(0, yb * 1.4), (1, yb * 1.4), (0, ya * 1.4), (1, ya * 1.4)], False)
    return D, belt
def rug(x, y, R=2.55): # круглый плетёный ковёр под столом
    o = []; c = ['x_red', 'x_white', 'x_green', 'x_white', 'x_red', 'x_red', 'x_white', 'x_green', 'x_red', 'x_white']
    for i in range(10): a, b = R * (1 - i / 10), R * (1 - (i + 1) / 10); o.append(lathe('rg', [(max(b, .0001), .004), (b + (a - b) * .25, .022), (b + (a - b) * .75, .022), (a, .003)][::-1], c[i], 72, 2, 2, (x, y, .001)))
    return o
def build():
    reset(); A, D, G = [], [], []
    A.append(obj('floor', [(-W, Y0, 0), (W, Y0, 0), (W, Y1, 0), (-W, Y1, 0)], [[0, 1, 2, 3]], 'x_floor', [(y / 2.2, x / 2.2) for x, y in [(-W, Y0), (W, Y0), (W, Y1), (-W, Y1)]], False))
    for sx in (-1, 1): # боковые стены с окнами
        xf = TR((sx * W, 3.0, 0)) @ R3(-sx * pi / 2, 'Z'); ws = [(yc - 3.0) * -sx for yc in ((-5.2, 1.4, 7.6) if sx < 0 else (-5.2, 5.6, 11.2))]; holes = [(l - .95, 1.25, l + .95, 3.25) for l in ws]; A.append(wall(Y1 - Y0, SP, holes, xf))
        for h in holes: a, d, g = window(*h, xf); A += a; D += d; G.append(g)
        A.append(box('pl', (sx * (W - .05), 3, .14), (.14, 24, .28), 'wood', .02, 1)); A.append(tube('pt', [(sx * (W - .06), Y0, SP), (sx * (W - .06), Y1, SP)], .19, 'x_brown', 12, None, 1, 1))
        for y in (-8.7, -2.2, 3.4, 9.4, 14.8): A.append(tube('ps', [(sx * (W - .08), y, 0), (sx * (W - .08), y, SP)], .17, 'x_brown', 14, None, 1, 1)); A.append(tube('br', [(sx * (W - .15), y, SP - 1.0), (sx * (W - 1.1), y, SP - .05)], .10, 'x_brown', 10, None, 1, 1)) if -8 < y < 14 else None
    xf = TR((0, Y1, 0)); hole = [(-1.55, 1.7, 1.55, 6.1)]; A.append(wall(W * 2, SP, hole, xf, gable=True)); a, d, g = window(*hole[0], xf, 4, 6, True); A += a; D += d; G.append(g); A.append(wall(W * 2, SP, [], TR((0, Y0, 0)) @ R3(pi, 'Z'), gable=True))
    # крыша: доски, стропила, балки
    ln = math.hypot(W, RIDGE - SP); an = math.atan2(RIDGE - SP, W)
    for sx in (-1, 1):
        A.append(obj('rf', [(sx * W, Y0, SP), (sx * W, Y1, SP), (0, Y1, RIDGE), (0, Y0, RIDGE)], [[0, 1, 2, 3] if sx < 0 else [3, 2, 1, 0]], 'x_roof', [(Y0 / 2.4, 0), (Y1 / 2.4, 0), (Y1 / 2.4, ln / 2.4), (Y0 / 2.4, ln / 2.4)], False))
        for y in np.arange(Y0 + .6, Y1, 1.55): A.append(tf(box('rt', (0, 0, 0), (ln, .13, .20), 'x_brown', .012, 1, 1), m=TR((sx * W / 2, y, (SP + RIDGE) / 2 - .10)) @ R3(sx * an, 'Y')))
    A.append(tube('rg', [(0, Y0, RIDGE - .16), (0, Y1, RIDGE - .16)], .20, 'x_brown', 12, None, 1, 1)); beams = (-6.0, -2.2, 3.4, 8.7, 12.4)
    for i, y in enumerate(beams):
        A.append(tube('bm', [(-W, y, SP), (-W / 2, y, SP + .015), (0, y, SP + .02), (W / 2, y, SP + .01), (W, y, SP)], .17, 'x_brown', 12, None, 1, 1)); A.append(tube('kp', [(0, y, SP), (0, y, RIDGE - .3)], .12, 'x_brown', 10, None, 1, 1)); [A.append(tube('st', [(k * .1, y, SP + .4), (k * 2.6, y, SP + 3.0)], .09, 'x_brown', 8, None, 1, 1)) for k in (-1, 1)]
        for k in range(6): a, b = (-6.6 + 2.2 * k, y - .20, SP - .06), (-4.4 + 2.2 * k, y - .20, SP - .06); s = swag(a, b, .32, 12); D.append(fir(garland(s, .27, .24, .07, .8, r))); D.extend(bulbs([p + V((0, -.08, -.04)) for p in s], .18, .03, k)); D.append(tf(bow(1.9), (a[0], y - .27, a[2]))) if k else None
    for k in (-1, 1): D.extend(bulbs([p for i in range(8) for p in swag((k * 4.6, Y0 + .4 + 2.95 * i, 6.2), (k * 4.6, Y0 + 3.35 + 2.95 * i, 6.2), .45, 10)[:-1]], .24))
    # подвешенные снежинки и звёзды
    for i, (x, y, z) in enumerate([(-3.2, 6.0, 4.0), (3.0, 6.6, 4.1), (-2.2, 10.4, 4.0), (2.3, 10.6, 3.95), (-4.4, 1.0, 3.9), (4.4, 1.6, 4.0), (-3.4, -4.0, 4.0), (3.4, -4.0, 4.0)]): q = flake(.26, .02, 'x_white') if i % 2 == 0 else star(.22, .05); D += [tf(q, m=TR((x, y, z)) @ R3(.4 * (-1) ** i, 'Z')), tube('th', [(x, y, z + .2), (x, y, SP + 1.6)], .004, 'x_white', 4)]
    # ковры, помост кресла, подиум Джестера
    D += rug(0, 0); ys = np.linspace(2.9 + 1.5, 11.5, 14); D.append(obj('cp', [(x, y, .012) for y in ys for x in (-1.15, 1.15)], [[2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2] for j in range(13)], 'carpet', [(u, y / 2.3) for y in ys for u in (0, 1)], False))
    for i, (w, d) in enumerate([(2.15, 3.4), (1.85, 2.8), (1.55, 2.2)]):
        h = .17; D += [box('ds', (0, Y1 - d / 2, h * (i + .5)), (w * 2, d, h), 'wood', .02, 1), roll([(x, Y1 - d - .012, h * (i + 1) - .035) for x in np.linspace(-w, w, 30)], .032, seed=i + 20), box('cp', (0, Y1 - d / 2 + (0 if i == 2 else -d / 2 + .3), h * (i + 1) + .006), (2.2 - i * .1, d if i == 2 else .62, .012), 'velvet', 0, .8), box('cp', (0, Y1 - d - .012, h * (i + .5) + .006), (2.2 - i * .1, .014, h - .03), 'velvet', 0, .8)]
    jy = 2.95
    for i, (rr, z0, z1) in enumerate([(1.45, 0, .17), (1.22, .17, .34)]): D.append(lathe('pd', [(rr, z0), (rr, z1 - .03), (rr + .02, z1 - .01), (rr + .01, z1), (.0001, z1)], ('x_red', 'x_green')[i], 64, 1, 1, (0, jy, 0))); D.append(roll([(cos(a) * (rr + .015), jy + sin(a) * (rr + .015), z1 - .03) for a in np.linspace(0, 2 * pi, 65)], .036, seed=30 + i))
    D.append(lathe('pd', [(1.10, .345), (.0001, .346)], 'velvet', 64, .9, .9, (0, jy, 0)))
    for i in range(16): a = 2 * pi * (i + .5) / 16; D.append(tf(star(.05, .02), m=TR((0, jy, .245)) @ R3(a, 'Z') @ TR((0, -1.225, 0)))); q = R3(a, 'Z') @ V((0, -1.50, 0)); BULB.append((q + V((0, jy, .09)), i % 5))
    # камин, ёлка с подарками, сани, пряничный домик, щелкунчики
    a, d = fireplace(-3.52, Y1); A += a; D += d; tx, ty = -5.25, 10.9; D += tree(tx, ty)
    for i, (x, y, w, dd, h, p) in enumerate([(-4.05, 10.2, .5, .42, .36, 0), (-4.35, 9.55, .36, .36, .5, 1), (-3.95, 11.2, .34, .34, .3, 3), (-5.0, 9.35, .55, .4, .3, 2), (-5.7, 9.3, .36, .36, .42, 0), (-4.7, 9.0, .26, .26, .24, 3), (-4.02, 10.75, .26, .24, .55, 1), (-6.25, 9.5, .42, .36, .3, 3), (-4.05, 10.2, .3, .3, .24, 1)]): D.append(tf(gift(w, dd, h, p, ('x_ribbon', 'x_red', 'x_ribbon', 'x_red')[p]), m=TR((x, y, .36 if i == 8 else 0)) @ R3(i * .7, 'Z')))
    D += [tf(X.teddy(.85), m=TR((-4.55, 8.7, 0)) @ R3(.5, 'Z')), tf(X.train(1.25, 2), m=TR((-3.5, 9.45, 0)) @ R3(1.9, 'Z'))]
    D.append(tf(X.sleigh(), m=TR((-4.55, 5.75, 0)) @ R3(.50, 'Z'))); D.append(lathe('gt', [(.0001, 0), (.42, 0), (.38, .06), (.12, .12), (.10, .50), (.30, .58), (.62, .60), (.64, .64), (.62, .68), (.0001, .68)], 'wood', 32, 1.2, 1.2, (2.95, 13.55, 0))); D.append(tf(X.gingerhouse(.80), m=TR((2.95, 13.55, .68)) @ R3(-.22, 'Z')))
    for k in (-1, 1): D.append(tf(X.nutcracker(1.05), m=TR((k * 2.32, 11.9, 0)) @ R3(-k * .15, 'Z')))
    c, belt = conveyor(); D += c
    for x, y in ((-2.75, 3.6), (2.75, 3.6), (-3.3, -2.6), (3.3, -2.6)): D += lantern_pole(x, y, 1 if x < 0 else -1)
    # люстра: колесо со свечами в хвойном венке
    cz, R = 4.35, 1.5; D.append(props.ring_tube('ch', (0, 0, cz), R, .045, 'x_brown', 60, 8)); D.append(fir(garland([(R * cos(a), R * sin(a), cz) for a in np.linspace(0, 2 * pi, 61)], .26, .24, .045, .9, r))); D.extend(bulbs([(R * 1.05 * cos(a), R * 1.05 * sin(a), cz - .10) for a in np.linspace(0, 2 * pi, 61)], .20))
    for i in range(12):
        a = 2 * pi * i / 12; x, y = R * cos(a), R * sin(a); D += [lathe('cb', [(.02, 0), (.062, .025), (.065, .037), (.0001, .031)], 'gold', 12, 3, 3, (x, y, cz + .06)), lathe('wx', [(.022, .031), (.021, .20), (.0001, .195)], 'wax', 8, 1, 1, (x, y, cz + .06))]; LAMPS.append(('candle', (x, y, cz + .275), 1))
        if i % 3 == 0: D.append(tube('ch', [(x, y, cz), (0, 0, RIDGE - 1.6)], .012, 'iron', 6, None, 2, 2)); D.append(tf(bow(2.), m=TR((x * 1.09, y * 1.09, cz)) @ R3(a + pi / 2, 'Z')))
        if i % 3 == 1: D += X.ornament((x, y, cz - .24), .085, ('x_orn_r', 'x_orn_g')[(i // 3) % 2])
    D.append(tube('ch', [(0, 0, RIDGE - 1.6), (0, 0, RIDGE - .3)], .012, 'iron', 6, None, 2, 2))
    # стена за спиной игрока: дверь с венком, список, вешалка подарков, лыжи
    dr = [(x, z) for x, z in props.arch(.95, 0, (2.1, .7), 12)]; D += [tf(prism('dr', dr, .10, 'x_red', .015, 1, 1), (0, Y0 + .06, 0)), tube('dr', [(x * 1.07, Y0 + .08, z * 1.02) for x, z in dr], .09, 'wood', 8, None, 1, 1)] + [box('dr', (0, Y0 + .13, z), (1.7, .03, .09), 'iron', .008) for z in (.5, 1.5)] + [tf(wreath(.42), m=TR((0, Y0 + .16, 1.95)) @ R3(pi, 'Z')), sphere('dr', (.72, Y0 + .18, 1.05), .05, 'gold', 14, 10)]
    q = obj('ls', [(-3.9, Y0 + .02, 1.2), (-2.5, Y0 + .02, 1.2), (-2.5, Y0 + .02, 3.3), (-3.9, Y0 + .02, 3.3)], [[1, 0, 3, 2]], 'x_list', [(1, 0), (0, 0), (0, 1), (1, 1)], False); D += [q, tube('ls', [(-4.0, Y0 + .04, 3.32), (-2.4, Y0 + .04, 3.32)], .04, 'wood', 10), tube('ls', [(-4.0, Y0 + .04, 1.18), (-2.4, Y0 + .04, 1.18)], .04, 'wood', 10)]
    for z in (.9, 1.6, 2.3): D.append(box('sh', (3.6, Y0 + .20, z), (2.4, .38, .06), 'wood', .01, 1.2)); D += [tf([lambda: X.teddy(.55), lambda: gift(.26, .24, .24, i % 4), lambda: X.nutcracker(.32), lambda: gift(.22, .22, .32, (i + 1) % 4, 'x_red'), lambda: X.train(.6, 0)][(i + int(z * 3)) % 5](), m=TR((2.65 + .47 * i, Y0 + .22, z + .03)) @ R3(pi, 'Z')) for i in range(5)]
    D.append(tf(X.sack(1.5), (-5.6, -7.2, 0))); D += [tf(gift(.5, .5, .45, 0), (-4.6, -7.6, 0), .3), tf(gift(.4, .4, .6, 3), (5.9, -7.0, 0), .5), tf(gift(.55, .45, .4, 1, 'x_red'), (5.3, -6.4, 0), -.3)]
    b = [tf(sphere('bl', (0, 0, 0), 1, 'x_bulb', 6, 4, (.021, .021, .030)), tuple(p)) for p, _ in BULB]
    for o, (_, c) in zip(b, BULB): ph = r.random(); [setattr(l, 'uv', ((c + .5) / 5, ph)) for l in o.data.uv_layers[0].data]
    # хвоя отдельно: карточки нельзя упрощать, остальному декору хватает бюджета треугольников
    leaf = []
    for o in D:
        if 'x_fir' in [m.name for m in o.data.materials if m] and len(o.data.materials) > 1:
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT'); q = list(bpy.context.selected_objects); leaf += [x for x in q if x.data.materials[0].name == 'x_fir']; A_ = [x for x in q if x.data.materials[0].name != 'x_fir']; D = [x for x in D if x is not o] + A_
        elif o.data.materials[0].name == 'x_fir': leaf.append(o); D = [x for x in D if x is not o]
    a, g, bl, lf, d = join(A, 'hall_arch'), join(G, 'hall_glass'), join(b, 'hall_bulbs'), join(leaf, 'leaf'), join(D, 'hall_decor')
    n = sum(len(p.vertices) - 2 for p in d.data.polygons); lim = 170000
    if n > lim: m = d.modifiers.new('d', 'DECIMATE'); m.ratio = lim / n; m.use_collapse_triangulate = True; apply(d)
    if d.data.has_custom_normals: bpy.context.view_layer.objects.active = d; bpy.ops.mesh.customdata_custom_splitnormals_clear()
    print('leaf cards', len(lf.data.polygons) // 2); d = join([d, lf], 'hall_decor')
    for o in [q for q in bpy.data.objects if q.type == 'MESH' and q not in (a, d, g, bl, belt)]: bpy.data.objects.remove(o)
    for o in (a, d):
        o.data.uv_layers.new(name='LM'); o.data.uv_layers.active_index = 1; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0012 if o is a else .0004, area_weight=0, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT'); o.data.uv_layers[0].active_render = True
    ex = [a, d, g, bl, belt] + [empty(f'flame_{k}_{i}', p) for i, (k, p, _) in enumerate(LAMPS)]; export(TMP + '/xmas_hall_raw.glb', ex); print('polys', n, len(a.data.polygons), len(d.data.polygons), len(BULB), len(LAMPS))
    occ = props.table() + [props.throne(), props.jester_chair()]; tf(occ[-2], (0, 13.6, .51)); tf(occ[-1], (0, 2.95, .34)); ch = props.chair('seat_chair', .27, .47, 1.35, 'wood', 'leather', 1, 1, 0, .69)
    for i in range(1, 8):
        if i != 4: an = i * pi / 4; occ.append(copy(ch, R3(an, 'Z') @ TR((0, -1.95, 0)) @ R3(pi, 'Z')))
    bpy.data.objects.remove(ch); join(occ, 'occluders'); np.save(TMP + '/xmas_bulbs.npy', np.array([[*p, c] for p, c in BULB])); bpy.ops.wm.save_as_mainfile(filepath=TMP + '/xmas_hall.blend')
def lights(which):
    F = [o for o in bpy.data.objects if o.name.startswith('flame_')]; bpy.data.objects['hall_glass'].hide_render = which != 'both'; bpy.data.objects['hall_bulbs'].hide_render = which != 'both'
    for m in bpy.data.materials:
        b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.node_tree else None
        if b and m.name in ('glass_snow', 'x_bulb'): b.inputs['Emission Color'].default_value = (.35, .5, .85, 1) if m.name == 'glass_snow' else (1, .6, .25, 1); b.inputs['Emission Strength'].default_value = .8 if m.name == 'glass_snow' else 6
        if b and m.name == 'x_fir': b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0
    world((.42, .58, 1.0), .10 if which != 'warm' else 0)
    if which in ('cool', 'both'): # лунный свет сквозь метель
        for sx, ws in ((-1, (-5.2, 1.4, 7.6)), (1, (-5.2, 5.6, 11.2))):
            for y in ws: l = light('AREA', (sx * (W + .30), y, 2.35), 210, (.50, .68, 1), 1.9, (0, y, 1.0)); l.data.shape = 'RECTANGLE'; l.data.size_y = 2.0
        l = light('AREA', (0, Y1 + .32, 3.9), 420, (.50, .68, 1), 3.1, (0, 7, 1.2)); l.data.shape = 'RECTANGLE'; l.data.size_y = 4.4
    if which in ('warm', 'both'):
        for o in F:
            k = o.name.split('_')[1]; light('POINT', o.location + V((0, 0, .10 if k == 'fire' else .02)), 62 if k == 'fire' else 7.5, (1, .47, .16) if k == 'fire' else (1, .60, .27), .10 if k == 'fire' else .02)
        q = np.load(TMP + '/xmas_bulbs.npy'); C = [(1, .62, .28), (1, .22, .14), (1, .72, .32), (.45, .9, .4), (1, .5, .2)]
        for i in range(0, len(q), 9): light('POINT', tuple(q[i, :3] + np.array([0, 0, -.05])), 2.6, C[int(q[i, 3])], .05) # каждая девятая лампочка светит за соседей
        for y in (-4.5, 0, 5.8, 10.5): l = light('AREA', (0, y, SP + 1.4), 70, (1, .68, .38), 5, (0, y, 0))
        light('AREA', (4.6, 9.2, 4.2), 60, (1, .74, .45), 3, (4.6, 9.2, 0)); light('AREA', (0, 11.2, 4.4), 45, (1, .70, .40), 2, (0, 13.6, 1))
def bake(which, target):
    bpy.ops.wm.open_mainfile(filepath=TMP + '/xmas_hall.blend'); lights(which); o = bpy.data.objects['hall_' + target]; n = 2048
    im = bpy.data.images.new('bk', n, n, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'
    for m in o.data.materials: t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t; t.select = True
    o.data.uv_layers.active_index = 1; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = int(os.environ.get('SPP', 96)); sc.cycles.use_denoising = False; sc.cycles.max_bounces = 4; sc.cycles.diffuse_bounces = 3; sc.cycles.transparent_max_bounces = 8; sc.cycles.sample_clamp_indirect = 4; sc.cycles.use_light_tree = True; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('THR', 2))
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6, margin_type='ADJACENT_FACES', use_clear=True)
    a = np.empty(n * n * 4, np.float32); im.pixels.foreach_get(a); np.save(f'{TMP}/{which}_{target}.npy', a.reshape(n, n, 4)[::-1, :, :3]); print('baked', which, target, a.max())
if __name__ == '__main__':
    k = sys.argv[1]
    if k == 'build': build()
    if k == 'bake': bake(sys.argv[2], sys.argv[3])
    if k == 'preview':
        bpy.ops.wm.open_mainfile(filepath=TMP + '/xmas_hall.blend'); lights('both'); c = [float(v) for v in sys.argv[3:9]] or [0, -2.2, 1.5, 0, 6, 2.1]; render(sys.argv[2], c[:3], c[3:], 1280, 720, 22, int(os.environ.get('SPP', 12)))
