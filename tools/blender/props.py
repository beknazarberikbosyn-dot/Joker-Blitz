"""Standalone game objects: chairs, throne, crown, drums, button, coin, goblet, cart... -> public/models/props.glb"""
from common import *
G = 3.0
def suit_poly(k, s, n=10):
    def cb(p): # cubic bezier list -> points
        o = []
        for a, b, c, d in p:
            for i in range(n): t = i / n; o.append(tuple((1 - t) ** 3 * a[j] + 3 * (1 - t) ** 2 * t * b[j] + 3 * (1 - t) * t * t * c[j] + t ** 3 * d[j] for j in (0, 1)))
        return o
    L = lambda a, b: (a, tuple(a[j] + (b[j] - a[j]) / 3 for j in (0, 1)), tuple(a[j] + (b[j] - a[j]) * 2 / 3 for j in (0, 1)), b)
    S = {'H': [((0, 38), (-10, 22), (-42, 4), (-42, -18)), ((-42, -18), (-42, -34), (-31, -43), (-20, -43)), ((-20, -43), (-10, -43), (-3, -37), (0, -28)), ((0, -28), (3, -37), (10, -43), (20, -43)), ((20, -43), (31, -43), (42, -34), (42, -18)), ((42, -18), (42, 4), (10, 22), (0, 38))],
         'D': [((0, -46), (8, -30), (20, -13), (34, 0)), ((34, 0), (20, 13), (8, 30), (0, 46)), ((0, 46), (-8, 30), (-20, 13), (-34, 0)), ((-34, 0), (-20, -13), (-8, -30), (0, -46))],
         'S': [((0, -46), (10, -28), (42, -10), (42, 13)), ((42, 13), (42, 27), (31, 34), (21, 34)), ((21, 34), (13, 34), (7, 30), (4, 24)), ((4, 24), (5, 34), (9, 41), (16, 46)), L((16, 46), (-16, 46)), ((-16, 46), (-9, 41), (-5, 34), (-4, 24)), ((-4, 24), (-7, 30), (-13, 34), (-21, 34)), ((-21, 34), (-31, 34), (-42, 27), (-42, 13)), ((-42, 13), (-42, -10), (-10, -28), (0, -46))],
         'C': [((0, -46), (13, -46), (22, -37), (22, -25)), ((22, -25), (22, -18), (19, -13), (15, -9)), ((15, -9), (19, -11), (23, -12), (27, -12)), ((27, -12), (38, -12), (46, -3), (46, 9)), ((46, 9), (46, 21), (38, 30), (27, 30)), ((27, 30), (17, 30), (8, 24), (4, 14)), ((4, 14), (5, 30), (9, 40), (17, 46)), L((17, 46), (-17, 46)), ((-17, 46), (-9, 40), (-5, 30), (-4, 14)), ((-4, 14), (-8, 24), (-17, 30), (-27, 30)), ((-27, 30), (-38, 30), (-46, 21), (-46, 9)), ((-46, 9), (-46, -3), (-38, -12), (-27, -12)), ((-27, -12), (-23, -12), (-19, -11), (-15, -9)), ((-15, -9), (-19, -13), (-22, -18), (-22, -25)), ((-22, -25), (-22, -37), (-13, -46), (0, -46))]}[k]
    return [(x * s / 46, -y * s / 46) for x, y in cb(S)]
def ring_tube(name, c, R, r, m, n=48, k=10, axis='z'):
    rings = []
    for i in range(n + 1):
        a = 2 * pi * i / n; rings.append([((R + r * cos(b)) * cos(a), (R + r * cos(b)) * sin(a), r * sin(b)) for b in [2 * pi * j / k for j in range(k)]])
    o = loft(name, rings, m, G, G, caps=(False, False))
    if axis == 'y': o.data.transform(Matrix.Rotation(pi / 2, 4, 'X'))
    if axis == 'x': o.data.transform(Matrix.Rotation(pi / 2, 4, 'Y'))
    return tf(o, c)
def crown(name='crown', s=1.0, cloth=True):
    o = []; R = .1
    o.append(lathe('c', [(R - .006, 0), (R + .004, 0), (R + .007, .006), (R + .004, .012), (R + .002, .034), (R + .006, .040), (R + .003, .046), (R - .006, .046)], 'gold', 64, G, G))
    rings = []
    N = 160
    for j in range(9): # spiked wall flaring outwards
        t = j / 8; row = []
        for i in range(N):
            a = 2 * pi * i / N; w = (i / N * 8) % 1; pk = 1 - abs(w - .5) * 2; big = 1 if int(i / N * 8) % 2 == 0 else .7; top = .046 + .012 + .075 * big * pk ** 1.35; z = .044 + (top - .044) * t; rr = R + .001 + (z - .04) * .33; row.append((rr * cos(a), rr * sin(a), z))
        rings.append(row)
    w = loft('c', rings, 'gold', G, G, caps=(False, False)); m = w.modifiers.new('s', 'SOLIDIFY'); m.thickness = .005; apply(w); o.append(w)
    for i in range(8):
        a = 2 * pi * (i + .5) / 8; big = 1 if i % 2 == 0 else .7; z = .058 + .075 * big; rr = R + (z - .04) * .33; o.append(sphere('c', (rr * cos(a), rr * sin(a), z + .006), .0105 if big == 1 else .008, 'gold', 14, 9)); 
        rr = R + .006; o.append(sphere('g', (rr * cos(a), rr * sin(a), .023), .0105, 'gem_r' if i % 2 == 0 else 'gem_b', 10, 6, (1, 1, 1)))
        z2 = .078; rr = R + .013; 
        if big == 1: o.append(sphere('g', (rr * cos(a), rr * sin(a), z2), .008, 'gem_g', 10, 6))
        a2 = 2 * pi * i / 8; o.append(sphere('c', ((R + .005) * cos(a2), (R + .005) * sin(a2), .023), .005, 'white', 8, 6))
    if cloth: o.append(lathe('v', [(R - .004, .04), (R + .004, .07), (R - .012, .095), (R * .55, .108), (.0001, .1)], 'velvet', 32, 4, 4))
    o = join(o, name)
    if s != 1: tf(o, s=s)
    return o
def arch(w, h0, h1, n=20, pointed=False):
    """closed outline from (-w,h0) up around to (w,h0)"""
    if pointed: 
        c = .35 * w; R = w + c; top = math.sqrt(R * R - c * c); pr = [(-(R * cos(t) - c), R * sin(t) / top) for t in np.linspace(0, math.acos(c / R), n)]; pr += [(-x, z) for x, z in pr[-2::-1]]
    else: pr = [(-w * cos(t), sin(t)) for t in np.linspace(0, pi, n * 2)]
    return [(-w, h0)] + [(x, h1[0] + z * h1[1]) for x, z in pr] + [(w, h0)]
def cushion(name, w, d, h, c, m='velvet', tuft=0, plane='z', arch_h=0):
    N = 28; vs, f, uv = [], [], []
    for j in range(N + 1):
        for i in range(N + 1):
            u, v = i / N * 2 - 1, j / N * 2 - 1; e = max(0, (1 - abs(u) ** 5)) ** .35 * max(0, (1 - abs(v) ** 5)) ** .35; z = h * e
            if tuft: a, b = (u * w + v * d) * tuft, (u * w - v * d) * tuft; z *= .72 + .28 * abs(sin(a) * sin(b)) ** .45
            ww = w; y = v * d
            if arch_h: ww = w * (1 if v < arch_h else math.sqrt(max(0, 1 - ((v - arch_h) / (1 - arch_h)) ** 2)) * .999 + .001)
            vs.append((u * ww, y, z)); uv.append((u * ww * 1.6, y * 1.6))
    for j in range(N):
        for i in range(N): a = j * (N + 1) + i; f.append([a, a + 1, a + N + 2, a + N + 1])
    o = obj(name, vs, f, m, uv); 
    if plane == 'y': o.data.transform(Matrix.Rotation(pi / 2, 4, 'X'))
    return tf(o, c)
def chair(name, W=.27, seat=.47, back=1.28, frame='wood', fab='velvet', sc=1.0, rich=1, tuft=0, armz=.70, lean=.06):
    """faces -Y. back at +Y. origin on floor"""
    o = []; D = .27; g = 1.4
    o.append(box('s', (0, 0, seat - .055), (W * 2 + .05, D * 2 + .05, .07), frame, .012, g)); o.append(cushion('u', W, D, .075, (0, -.01, seat - .02), fab, tuft * .7))
    o.append(box('t', (0, 0, seat - .095), (W * 2 + .02, D * 2 + .02, .014), 'gold', .004, G))
    for sx in (-1, 1):
        o.append(tube('l', bez([(sx * W, -D, seat - .06), (sx * (W + .02), -D - .02, seat * .7), (sx * (W - .012), -D + .005, seat * .3), (sx * (W + .012), -D - .03, .0)], 6), lambda t: .032 - .010 * sin(pi * t) + .006 * (t > .93), frame, 12, None, g, g))
        o.append(tube('l', [(sx * (W + .005), D + .07, 0), (sx * W, D + .02, seat * .5), (sx * W, D, seat), (sx * W, D + lean * .6, seat + .3), (sx * W, D + lean + .01, back - W * .9)], lambda t: .027, frame, 4, circ(4, pi / 4), g, g, smooth=False))
        if armz:
            o.append(tube('a', bez([(sx * W, D + lean * .4, armz + .02), (sx * (W + .035), 0, armz + .012), (sx * (W + .04), -D * .75, armz + .015), (sx * (W + .035), -D - .02, armz - .01), (sx * (W + .03), -D - .04, armz - .05), (sx * (W + .025), -D + .0, armz - .075)], 7), lambda t: (.026 + .012 * sin(pi * min(1, t * 1.2)), .022), frame, 12, None, g, g))
            o.append(tube('a', bez([(sx * (W + .03), -D * .7, armz), (sx * (W + .012), -D * .82, (armz + seat) / 2), (sx * W, -D * .9, seat - .03)], 6), .02, frame, 10, None, g, g))
            o.append(cushion('u', .03, .13, .022, (sx * (W + .037), -.02, armz + .028), fab))
            if rich: o.append(sphere('g', (sx * (W + .036), -D - .045, armz - .03), .014, 'gold', 10, 8))
    # back: arched frame + upholstered panel
    tilt = Matrix.Translation((0, D, seat)) @ Matrix.Rotation(-math.atan2(lean, back - seat), 4, 'X'); H = back - seat
    pth = [(x, 0, z) for x, z in arch(W, 0, (H - W * .9, W * .9 + .02), 14)]; o.append(tf(tube('b', pth, 1, frame, 4, [(x * .040, y * .028) for x, y in circ(8, pi / 8)], g, g), m=tilt))
    pth = [(x * .88, -.03, z * .985 + .012) for x, z in arch(W, 0, (H - W * .9, W * .9), 14)]; o.append(tf(tube('b', pth, .006, 'gold', 6, None, G, G), m=tilt))
    ph = H - .06; o.append(tf(cushion('u', W * .93, ph / 2, .05, (0, -.005, ph / 2 + .06), fab, tuft, 'y', (H - W * .95) / H * 2 - 1), m=tilt)); o.append(tf(box('bb', (0, .012, H * .45), (W * 1.8, .02, H * .9), frame, .004, g), m=tilt))
    if rich:
        for sx in (-1, 1): o.append(sphere('g', (sx * W, -D, seat - .055), .016, 'gold', 10, 8)); 
        c = crown('c', .62, False); o.append(tf(c, (0, D + lean + .004, back + .005)))
    r = join(o, name)
    if sc != 1: tf(r, s=sc)
    return r
def throne():
    o = [chair('t', .40, .56, 2.05, 'wood', 'velvet', 1, 1, 9, .88, .10)]
    for sx in (-1, 1):
        prof = [(.0, 0), (.06, 0), (.07, .05), (.045, .1), (.04, .5), (.05, .52), (.04, .55), (.036, 1.6), (.055, 1.64), (.06, 1.7), (.035, 1.74), (.05, 1.8), (.03, 1.87), (.0001, 2.0)]
        o.append(lathe('p', prof, 'wood', 16, 1.4, 1.4, (sx * .49, .36, 0)))
        for z in (.1, .53, 1.66): o.append(ring_tube('g', (sx * .49, .36, z), .052, .009, 'gold', 20, 6))
        o.append(sphere('g', (sx * .49, .36, 2.02), .04, 'gold', 14, 10)); 
        wing = prism('w', [(sx * x, z) for x, z in [(.42, .6), (.49, .6), (.49, 1.6), (.46, 1.45), (.43, 1.2), (.45, .95)]], .03, 'wood', .005, 1, 1.4); o.append(tf(wing, (0, .36, 0)))
        o.append(tf(prism('s', suit_poly('S' if sx < 0 else 'H', .05), .02, 'gold', .003, 1, G), (sx * .49, .30, 1.2)))
    for i, k in enumerate('SHDC'): o.append(tf(prism('s', suit_poly(k, .04), .02, 'gold', .003, 1, G), ((i - 1.5) * .14, -.285, .48)))
    sun = []
    for i in range(13): a = pi * i / 12; r0, r1 = .44, .44 + (.2 if i % 2 == 0 else .12); sun.append(tube('r', [(r0 * cos(a), .39, 1.72 + r0 * sin(a)), (r1 * cos(a), .39, 1.72 + r1 * sin(a))], lambda t: .016 * (1 - t) + .002, 'gold', 6, None, G, G))
    return join(o + sun, 'throne')
def jester_chair(): return chair('jester_chair', .31, .50, 1.62, 'black', 'velvet', 1, 1, 12, .74, .07)
def frame_box(w, h, d, name, m='iron'):
    """slot casing with open front window frame (front = -Y)"""
    t = .07; o = [box('f', (0, .02, h / 2 + t / 2), (w + 2 * t, d, t), m, .015, 1.5), box('f', (0, .02, -h / 2 - t / 2), (w + 2 * t, d, t), m, .015, 1.5), box('f', (-w / 2 - t / 2, .02, 0), (t, d, h), m, .012, 1.5), box('f', (w / 2 + t / 2, .02, 0), (t, d, h), m, .012, 1.5), box('f', (0, d / 2, 0), (w + t, .03, h + t), m, 0, 1.5)]
    f = -d / 2 + .005
    for z in (-1, 1): o.append(tube('g', [(-w / 2 - t, f, z * (h / 2 + t * .5)), (w / 2 + t, f, z * (h / 2 + t * .5))], .016, 'gold', 8, None, G, G))
    for x in (-1, 1): o.append(tube('g', [(x * (w / 2 + t * .5), f, -h / 2 - t), (x * (w / 2 + t * .5), f, h / 2 + t)], .016, 'gold', 8, None, G, G))
    for x in (-1, 1):
        for z in (-1, 1): o.append(sphere('g', (x * (w / 2 + t * .5), f, z * (h / 2 + t * .5)), .034, 'gold', 14, 10)); 
    n = int(w / .16)
    for i in range(n + 1):
        for z in (-1, 1): o.append(sphere('r', (-w / 2 + w * i / n, -d / 2 + .014, z * (h / 2 + .018)), .009, 'gold', 8, 6))
    return o
def reel_face(name, w, h, R=None, mat_='white'):
    """curved front patch of a drum: UV 0..1 over the visible window"""
    R = R or h * .62; a = math.asin(h / 2 / R); n = 16; vs, uv, f = [], [], []
    for j in range(n + 1):
        t = -a + 2 * a * j / n
        for x, u in ((-w / 2, 0), (w / 2, 1)): vs.append((x, R - R * cos(t), R * sin(t))); uv.append((u, j / n))
    for j in range(n): f.append([j * 2, j * 2 + 1, j * 2 + 3, j * 2 + 2])
    return obj(name, vs, f, mat_, uv)
def joker_slot():
    w, h, d = 1.36, .36, .42; cw = .32; o = frame_box(w, h, d, 'j')
    for i in range(5): o.append(box('dv', (-w / 2 + i * w / 4, -d / 2 + .05, 0), (.03, .07, h), 'gold', .006, G))
    top = [(-.55, 0), (-.42, .10), (-.22, .13), (-.12, .25), (0, .30), (.12, .25), (.22, .13), (.42, .10), (.55, 0)]
    o.append(tf(prism('t', top, .10, 'iron', .012, 2, 1.5), (0, -.05, h / 2 + .07))); o.append(tf(tube('t', [(x, -.052, z + .0) for x, z in top], .012, 'gold', 8, None, G, G), (0, -.05, h / 2 + .07)))
    o.append(tf(prism('t', [(x, -z * .55) for x, z in reversed(top)], .10, 'iron', .012, 2, 1.5), (0, -.05, -h / 2 - .07)))
    for i, k in enumerate('SHDC'): o.append(tf(prism('s', suit_poly(k, .04), .03, 'gold', .004, 1, G), ((-.33, -.2, .2, .33)[i], -.105, h / 2 + .125)))
    c = crown('c', 1.1); o.append(tf(c, (0, -.05, h / 2 + .355)))
    for sx in (-1, 1): # cogs
        teeth = []; N = 12
        for i in range(N * 4): a = 2 * pi * i / (N * 4); r = .125 if i % 4 in (0, 1) else .098; teeth.append((r * cos(a), r * sin(a)))
        g = prism('g', teeth, .035, 'gold', .003, 1, G); o.append(tf(g, m=Matrix.Translation((sx * (w / 2 + .10), .0, 0)) @ Matrix.Rotation(pi / 2, 4, 'Z'))); o.append(tf(sphere('g', (0, 0, 0), .04, 'iron', 12, 8), (sx * (w / 2 + .125), 0, 0)))
        o.append(box('br', (sx * .5, .02, h / 2 + .1), (.06, .1, .08), 'iron', .01)); 
    body = join(o, 'joker_slot'); kids = []
    for i in range(4): r = tf(reel_face(f'jslot_reel{i}', cw, h), (0, -d / 2 + .06, 0)); r.location = (-w / 2 + (i + .5) * w / 4, 0, 0); r.parent = body; kids.append(r)
    ch = []
    for sx in (-1, 1):
        for k in range(46):
            rg = []
            for i in range(17): a = 2 * pi * i / 16; rg.append(Vector((.016 * cos(a), 0, .028 * sin(a) + (.0 if 0 else 0))))
            l = tube('ch', rg, .0055, 'iron', 6, None, G, G, (False, False)); ch.append(tf(l, m=Matrix.Translation((sx * .5, .02, h / 2 + .15 + k * .043)) @ Matrix.Rotation(pi / 2 * (k % 2), 4, 'Z')))
    c = join(ch, 'jslot_chains'); c.parent = body; kids.append(c); return [body] + kids
def royal_drum():
    n, cw = 8, .36; w, h, d = n * cw, .50, .5; o = frame_box(w, h, d, 'r')
    for i in range(n + 1): o.append(box('dv', (-w / 2 + i * cw, -d / 2 + .05, 0), (.03, .08, h), 'gold', .006, G))
    top = [(-1.35, 0), (-1.2, .07), (-.6, .1), (-.35, .3), (-.2, .38), (.2, .38), (.35, .3), (.6, .1), (1.2, .07), (1.35, 0)]
    o.append(tf(prism('t', top, .16, 'wood', .015, 2, 1.2), (0, -.05, h / 2 + .07))); o.append(tf(tube('t', [(x, -.085, z) for x, z in top], .018, 'gold', 8, None, G, G), (0, -.05, h / 2 + .07)))
    o.append(tf(crown('c', 2.3), (0, -.05, h / 2 + .45)))
    for i, k in enumerate('SHDC'): o.append(tf(prism('s', suit_poly(k, .075), .04, 'gold', .005, 1, G), ((-.22, -.075, .075, .22)[i] * 1.0, -.14, h / 2 + .25)) if 0 else tf(prism('s', suit_poly(k, .055), .04, 'gold', .005, 1, G), ((i - 1.5) * .15, -.14, h / 2 + .24)))
    for sx in (-1, 1):
        o.append(lathe('p', [(.11, -2.2), (.11, -.5), (.13, -.47), (.10, -.42), (.09, .42), (.13, .46), (.13, .52), (.08, .56), (.10, .62), (.0001, .74)], 'wood', 20, 1.2, 1.2, (sx * (w / 2 + .2), 0, 0)))
        for z in (-.45, .49): o.append(ring_tube('g', (sx * (w / 2 + .2), 0, z), .125, .018, 'gold', 28, 8))
        o.append(sphere('g', (sx * (w / 2 + .2), 0, .76), .06, 'gold', 16, 10))
    o.append(box('b', (0, .05, -.62), (w + .2, .25, .45), 'wood', .02, 1.2)); body = join(o, 'royal_drum'); kids = []
    for i in range(n):
        x = -w / 2 + (i + .5) * cw; r = tf(reel_face(f'rdrum_reel{i}', cw - .03, h), (0, -d / 2 + .06, 0)); r.location = (x, 0, 0); r.parent = body; kids.append(r)
        s = [box('s', (0, 0, 0), (cw - .035, .02, h), 'gold', .006, 2.2), tf(prism('s', suit_poly('SHDC'[i % 4], .09), .012, 'iron', .003, 1, G), (0, -.014, 0))]; s = join(s, f'rdrum_shutter{i}'); s.location = (x, -d / 2 + .035, 0); s.parent = body; kids.append(s)
    return [body] + kids
def button():
    b = join([lathe('b', [(.0001, 0), (.062, 0), (.066, .004), (.064, .012), (.056, .018), (.052, .022), (.046, .022), (.044, .014), (.0001, .014)], 'gold', 40, G, G)] + [tf(sphere('g', (0, 0, 0), .0045, 'gem_r', 8, 6), (.059 * cos(a), .059 * sin(a), .016)) for a in np.linspace(0, 2 * pi, 9)[:8]], 'button')
    c = lathe('button_cap', [(.043, .012), (.043, .026), (.040, .033), (.030, .039), (.015, .042), (.0001, .043)], 'btn', 40, 4, 4); c.parent = b; return [b, c]
def coin():
    o = [lathe('c', [(.0001, 0), (.0175, 0), (.019, .0006), (.019, .0024), (.0175, .003), (.0165, .003), (.0160, .0022), (.0001, .0022)], 'gold', 32, 20, 20)]; k = [(x * .0095, z * .0095) for x, z in [(-.9, -.7), (-1.05, .5), (-.5, 0), (0, .85), (.5, 0), (1.05, .5), (.9, -.7)]]
    p = prism('k', k, .001, 'gold', 0, 1, 20); p.data.transform(Matrix.Rotation(pi / 2, 4, 'X')); o.append(tf(p, (0, 0, .0024))); return join(o, 'coin')
def goblet():
    pr = [(.0001, 0), (.034, 0), (.036, .004), (.028, .009), (.010, .016), (.007, .03), (.012, .038), (.007, .046), (.008, .060), (.022, .070), (.034, .088), (.038, .110), (.037, .135), (.0355, .135), (.036, .110), (.031, .09), (.0001, .085)]
    o = [lathe('g', pr, 'gold', 36, G, G), lathe('w', [(.0355, .118), (.0001, .118)], 'gem_r', 24)]
    for i in range(6): a = 2 * pi * i / 6; o.append(sphere('g', (.0385 * cos(a), .0385 * sin(a), .108), .006, 'gem_r' if i % 2 else 'gem_g', 8, 6))
    return join(o, 'goblet')
def candle_cluster(name, n=3):
    o = [lathe('d', [(.0001, 0), (.07, 0), (.074, .006), (.068, .010), (.05, .008), (.0001, .008)], 'gold', 32, G, G)]; fl = []
    for i in range(n):
        a = 2 * pi * i / n + .4; h = (.15, .10, .125)[i % 3]; x, y = .032 * cos(a), .032 * sin(a); o.append(lathe('w', [(.019, .008), (.0175, h * .6), (.017, h), (.013, h - .003), (.0001, h - .006)], 'wax', 16, 1, 1, (x, y, 0))); o.append(tube('w', [(x, y, h - .006), (x + .001, y, h + .008)], .0012, 'dark', 5)); fl.append((x, y, h + .006))
        for k in range(3): b = a + k * 2.1; o.append(tube('dr', [(x + .0175 * cos(b), y + .0175 * sin(b), h - .002), (x + .019 * cos(b), y + .019 * sin(b), h * (.55 + .12 * k))], lambda t: .003 + .0015 * t, 'wax', 6))
    b = join(o, name); return [b] + [empty(f'flame_{name}_{i}', p, b) for i, p in enumerate(fl)]
def cart():
    o = []; W, D, H = .13, .085, .07
    o += [box('b', (0, 0, .062), (W * 2, D * 2, .012), 'wood', .003, 4)]
    for sx in (-1, 1): o.append(box('b', (sx * W, 0, .062 + H / 2), (.010, D * 2, H), 'wood', .002, 4))
    for sy in (-1, 1): o.append(box('b', (0, sy * D, .062 + H / 2), (W * 2, .010, H), 'wood', .002, 4)); o.append(tube('g', [(-W, sy * D, .062 + H), (W, sy * D, .062 + H)], .005, 'gold', 8, None, G, G)); o.append(tf(prism('s', suit_poly('S' if sy < 0 else 'C', .022), .006, 'gold', .001, 1, G), (0, sy * (D + .006), .098)))
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = (sx * .085, sy * (D + .014), .042); o.append(ring_tube('w', c, .038, .0045, 'wood', 28, 8, 'y')); o.append(ring_tube('w', c, .0425, .0022, 'gold', 28, 6, 'y')); o.append(sphere('h', c, .008, 'gold', 10, 8))
            for k in range(4): a = pi * k / 4; o.append(tube('sp', [(c[0] - .037 * cos(a), c[1], c[2] - .037 * sin(a)), (c[0] + .037 * cos(a), c[1], c[2] + .037 * sin(a))], .0022, 'wood', 6))
        for sy in (-1, 1): o.append(tube('p', [(sx * W, sy * D, .13), (sx * W, sy * D, .235)], .0045, 'gold', 8, None, G, G)); o.append(sphere('p', (sx * W, sy * D, .24), .008, 'gold', 8, 6))
    vs, f, uv = [], [], []; N = 24; M = 12
    for j in range(M + 1):
        for i in range(N + 1): u, v = i / N * 2 - 1, j / M * 2 - 1; ed = max(abs(u), abs(v)); z = .275 - .045 * ed ** 2 - (.016 * abs(sin(i * pi / 3 + j * pi / 3)) if ed > .99 else 0) - (.02 if ed > .99 else 0); vs.append((u * (W + .018), v * (D + .018), z)); uv.append((u * .6, v * .4))
    for j in range(M):
        for i in range(N): a = j * (N + 1) + i; f.append([a, a + 1, a + N + 2, a + N + 1])
    t = obj('t', vs, f, 'velvet', uv); m = t.modifiers.new('s', 'SOLIDIFY'); m.thickness = .003; apply(t); o.append(t); o.append(tf(crown('c', .28, False), (0, 0, .272)))
    # goods
    sh = prism('s', [(-.03, .035), (.03, .035), (.03, 0), (.018, -.028), (0, -.042), (-.018, -.028), (-.03, 0)], .008, 'iron', .002, 2, 3); o.append(tf(sh, m=Matrix.Translation((-.07, -.03, .155)) @ Matrix.Rotation(-.25, 4, 'X'))); s2 = prism('s', suit_poly('S', .016), .004, 'gold', .0006, 1, 4); o.append(tf(s2, m=Matrix.Translation((-.07, -.036, .157)) @ Matrix.Rotation(-.25, 4, 'X')))
    for i, (x, y, r, m) in enumerate([(.0, .0, .022, 'gem_g'), (.045, .025, .018, 'gem_b'), (.075, -.03, .021, 'gem_r')]): o.append(lathe('p', [(.0001, .068), (r * .8, .07), (r, .085), (r * .9, .105), (r * .35, .118), (r * .35, .135), (r * .5, .138)], m, 16, 1, 1, (x, y, 0))); o.append(lathe('k', [(r * .4, .136), (r * .42, .148), (.0001, .15)], 'wood', 10, 1, 1, (x, y, 0)))
    for i in range(14): a = i * 2.4; o.append(tf(copy(COIN), m=Matrix.Translation((-.03 + .035 * cos(a) * (i % 3) / 2, .04 + .02 * sin(a), .07 + i * .002)) @ Matrix.Rotation(.3 * sin(i), 4, 'X')))
    for sx in (-1, 1): o.append(tube('h', bez([(-W, sx * .05, .07), (-W - .05, sx * .05, .085), (-W - .11, sx * .045, .13)], 6), .0055, 'wood', 8))
    o.append(tube('h', [(-W - .11, -.055, .13), (-W - .11, .055, .13)], .006, 'gold', 8, None, G, G)); return join(o, 'cart')
def table():
    o = []; R, H = 1.5, .78; n = 128; vs = [(0, 0, H)] + [(R * .985 * cos(2 * pi * i / n), R * .985 * sin(2 * pi * i / n), H) for i in range(n)]; uv = [(.5 + v[0] / R / 2, .5 + v[1] / R / 2) for v in vs]
    top = obj('table_top', vs, [[0, i + 1, (i + 1) % n + 1] for i in range(n)], 'table', uv, False)
    rim = [(R * .985, H), (R * .99, H + .004), (R * 1.0, H + .005), (R * 1.012, H - .002), (R * 1.016, H - .014)]; o.append(lathe('r', rim[::-1], 'gold', n, G, G))
    o.append(lathe('r', [(R * .93, H - .11), (R * .97, H - .10), (R * .98, H - .06), (R * 1.0, H - .05), (R * 1.012, H - .03), (R * 1.012, H - .014)], 'wood', n, 1.2, 1.2)); o.append(lathe('r', [(.4, H - .10), (R * .93, H - .11)], 'wood', n)); o.append(ring_tube('g', (0, 0, H - .055), R * .985, .009, 'gold', 128, 8))
    for i in range(16): a = 2 * pi * (i + .5) / 16; m = Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, -R * .985, H - .078)); o.append(tf(prism('s', suit_poly('SHDC'[i % 4], .02), .012, 'gold', .002, 1, G), m=m))
    o.append(lathe('p', [(.55, 0), (.55, .05), (.50, .07), (.50, .10), (.36, .14), (.30, .22), (.30, .28), (.36, .34), (.38, .42), (.30, .50), (.30, .56), (.42, .62), (.55, .68)], 'wood', 8, 1.2, 1.2, smooth=False)); o.append(ring_tube('g', (0, 0, .31), .33, .02, 'gold', 40, 8))
    for i in range(4):
        a = pi / 4 + i * pi / 2; m = Matrix.Rotation(a, 4, 'Z'); o.append(tf(tube('f', bez([(.3, 0, .38), (.55, 0, .30), (.75, 0, .13), (.92, 0, .06), (1.0, 0, .1)], 8), lambda t: (.075 - .03 * t, .05 - .012 * t), 'wood', 12, None, 1.2, 1.2), m=m)); o.append(tf(sphere('b', (.93, 0, .045), .05, 'gold', 14, 10), m=m))
    return [top, join(o, 'table_base')]
if __name__ == '__main__':
    reset(); COIN = coin(); all_ = [COIN]
    for i, v in enumerate([crown(), chair('seat_chair', .27, .47, 1.35, 'wood', 'leather', 1, 1, 0, .69), throne(), jester_chair(), joker_slot(), royal_drum(), button(), goblet(), candle_cluster('candles'), cart(), table()]): all_ += v if isinstance(v, list) else [v]
    export(ROOT + '/public/models/props.glb', all_)
    print({o.name: len(o.data.polygons) for o in all_ if o.type == 'MESH' and len(o.data.polygons) > 1500})
    if len(sys.argv) > 1: # contact sheet
        x = 0; pos = {'crown': (0, 0, 1.0, 3), 'seat_chair': (1.6, 1, 0, 1), 'throne': (3.2, 1.6, 0, 1), 'jester_chair': (-1.6, 1, 0, 1), 'joker_slot': (-3.4, 1, 1.1, 1), 'royal_drum': (0, 4, 2.0, 1), 'button': (.9, -.6, .8, 3), 'goblet': (-.7, -.6, .9, 3), 'candles': (1.5, -.6, .8, 3), 'cart': (-2.2, -.6, .8, 3), 'coin': (.3, -.6, .8, 9)}
        for o in all_:
            if o.parent: continue
            if o.name in pos: a, b, c, s = pos[o.name]; o.location = (a, b, c); o.scale = (s,) * 3; o.rotation_euler = (0, 0, .35 if o.name != 'royal_drum' else 0)
            else: o.location = (0, -30, 0)
        world((.5, .55, .7), .25); light('AREA', (3, -4, 5), 400, (1, .85, .65), 3, (0, 0, 1)); light('AREA', (-5, -2, 3), 160, (.6, .7, 1), 3, (0, 0, 1)); render(sys.argv[1], (0, -7.5, 2.2), (0, 1, 1.2), 1500, 760, 32, 20)
