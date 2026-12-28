"""Procedural, tileable PBR textures. usage: textures.py <artDir> <outDir>
Each set = <name>_c (albedo sRGB), <name>_n (OpenGL normal), <name>_r (R=AO G=roughness B=metalness)."""
import sys, os, numpy as np, cv2
from multiprocessing import Pool
ART, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

def fbm(n, beta=2.0, seed=0, lo=1, hi=1e9, stretch=(1, 1)):
    r = np.random.default_rng(seed)
    fy = np.fft.fftfreq(n)[:, None] * n * stretch[0]; fx = np.fft.rfftfreq(n)[None] * n * stretch[1]
    k = np.sqrt(fx * fx + fy * fy); k[0, 0] = 1
    amp = k ** (-beta / 2 - .5) * (k >= lo) * (k <= hi); amp[0, 0] = 0
    s = np.fft.irfft2(amp * np.exp(2j * np.pi * r.random(k.shape)), s=(n, n))
    return (s / (s.std() + 1e-9)).astype(np.float32)
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def blur(a, s): return cv2.GaussianBlur(np.pad(a, 64, mode='wrap'), (0, 0), s)[64:-64, 64:-64]
def normal(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    n = np.dstack([-gx, gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True); return n * .5 + .5
def save(name, rgb, q=88):
    cv2.imwrite(f'{OUT}/{name}.webp', (np.clip(rgb, 0, 1)[..., ::-1] * 255 + .5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
def out(name, c, h, k, rough, metal=0, ao=None, q=88):
    save(name + '_c', c, q); save(name + '_n', normal(h, k), 90)
    z = np.ones_like(h); save(name + '_r', np.dstack([z if ao is None else ao, np.clip(rough, .04, 1) * z, metal * z]), 86)
def col(hexs): return np.array([int(hexs[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)
def ramp(t, stops):
    t = np.clip(t, 0, 1); xs = [s[0] for s in stops]; cs = np.array([col(s[1]) for s in stops])
    return np.dstack([np.interp(t, xs, cs[:, i]) for i in range(3)]).astype(np.float32)
def grid(n): y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n; return x, y
def cracks(n, seed, w=.05, lo=2): f = np.abs(fbm(n, 2.6, seed, lo)); m = sm(.2, 1.1, fbm(n, 3, seed + 1, 1, 6)); return (1 - sm(0, w, f)) * m

def stone_wall():
    n = 1024; x, y = grid(n); r = np.random.default_rng(3)
    wob = .004 * fbm(n, 2.4, 9, 3, 40); yy = (y + wob) % 1; rows = np.array([0, .27, .5, .76, 1.])
    d = np.ones((n, n), np.float32); tone = np.zeros((n, n), np.float32); tilt = np.zeros_like(tone)
    for i in range(4):
        cuts = np.sort((np.array([0, .36, .68]) + r.uniform(-.05, .05, 3) + (.17 if i % 2 else 0)))
        for j in range(3):
            a, b = cuts[j], cuts[(j + 1) % 3] + (1 if j == 2 else 0)
            xx = (x + .006 * fbm(n, 2.4, 11, 3, 40) - a) % 1; ins = (yy >= rows[i]) & (yy < rows[i + 1]) & (xx < b - a)
            e = np.minimum(np.minimum(yy - rows[i], rows[i + 1] - yy), np.minimum(xx, b - a - xx))
            d[ins] = e[ins]; tone[ins] = r.uniform(-1, 1); tilt[ins] = (r.uniform(-1, 1) * (xx / (b - a) - .5) + r.uniform(-1, 1) * (yy - rows[i]) * 3)[ins]
    j = sm(.001, .012, d + .0022 * fbm(n, 1.8, 5, 8)); f = fbm(n, 1.9, 1); f2 = fbm(n, 1.1, 2, 30); cr = cracks(n, 21, .035)
    h = j * .9 + .1 * f * j + .035 * f2 + .12 * tilt * j - .25 * cr
    t = .5 + .13 * tone + .1 * f + .05 * f2 + .07 * fbm(n, 2.8, 7)
    c = ramp(t, [(0, '37302a'), (.35, '5f554a'), (.6, '7d7162'), (1, 'a59884')]); c *= (.5 + .5 * j)[..., None]; c *= (1 - .45 * cr)[..., None]
    st = sm(.4, 2, fbm(n, 2.5, 33)); c = c * (1 - .25 * st[..., None]) + st[..., None] * .25 * col('4b4a35')
    out('stone', c, h, 7, .86 - .06 * f * j, ao=.45 + .55 * j)
def stone_plain():
    n = 1024; f = fbm(n, 1.9, 41); f2 = fbm(n, .9, 42, 40); cr = cracks(n, 47, .03); pit = sm(1.6, 2.6, fbm(n, 1.0, 48, 20))
    c = ramp(.52 + .12 * f + .05 * f2 + .07 * fbm(n, 3, 44), [(0, '443b32'), (.4, '6d6253'), (.65, '8b7e6b'), (1, 'b3a58e')]); c *= (1 - .35 * cr - .3 * pit)[..., None]
    out('plain', c, .12 * f + .04 * f2 - .25 * cr - .25 * pit, 6, .8 + .06 * f)
def floor():
    n = 1024; x, y = grid(n); ix, iy = (x * 2).astype(int), (y * 2).astype(int); fx, fy = (x * 2) % 1, (y * 2) % 1; dark = (ix + iy) % 2
    e = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)); g = sm(.006, .016, e)
    v = lambda s, w: (1 - sm(0, w, np.abs(fbm(n, 2.7, s, 2)))) * sm(-.4, 1.2, fbm(n, 3, s + 5, 1, 8))
    f = fbm(n, 2.4, 61)
    lt = ramp(.62 + .12 * f, [(0, '8f7f68'), (.5, 'b3a288'), (1, 'd3c5ac')]) * (1 - .45 * v(63, .16) - .25 * v(66, .06))[..., None]
    dk = ramp(.45 + .16 * f, [(0, '0d0a0a'), (.6, '1c1514'), (1, '33241f')]) + (v(71, .09) * .30 + v(75, .03) * .25)[..., None] * col('c79a63')
    c = np.where(dark[..., None] == 1, dk, lt)
    # inlaid diamond at tile corners
    cd = np.abs(((x * 2 + .5) % 1) - .5) + np.abs(((y * 2 + .5) % 1) - .5); dia = 1 - sm(.115, .12, cd); c = c * (1 - dia[..., None]) + dia[..., None] * ramp(.5 + .1 * f, [(0, '3a0f12'), (1, '6e2020')])
    ring = sm(.112, .117, cd) * (1 - sm(.129, .134, cd)); g2 = np.maximum(g, dia); c *= (.25 + .75 * g2)[..., None]; c = c * (1 - ring[..., None]) + ring[..., None] * col('8a6a35')
    wear = sm(.2, 1.8, fbm(n, 2.2, 80)); sc = cracks(n, 85, .012, 6)
    out('floor', c * (1 - .12 * wear - .15 * sc)[..., None], g2 * .3 + .012 * f - .03 * sc, 5, .2 + .2 * wear + .5 * (1 - g2) + .12 * sc, .8 * ring, ao=.6 + .4 * g2)
def woodfn(n, seed, stretch=(1, 14)):
    a = fbm(n, 2.0, seed, 1, 1e9, stretch); b = fbm(n, 1.2, seed + 1, 1, 1e9, (1, 40)); w = fbm(n, 3.2, seed + 2, 1, 5, (1, 3))
    rings = .5 + .5 * np.sin((w * 2.3 + a * .25) * 5.0); return a, b, rings
def wood():  # grain runs along V (vertical)
    n = 1024; a, b, rg = woodfn(n, 101); a, b, rg = [np.ascontiguousarray(z) for z in (a, b, rg)]
    # stretch makes high freq along x => fine grain across x, long along y
    t = .42 + .13 * a + .08 * b + .16 * (rg - .5); pore = sm(1.3, 2.4, b)
    c = ramp(t, [(0, '150a06'), (.35, '2c170d'), (.65, '492a18'), (1, '6e4527')]) * (1 - .45 * pore)[..., None]; sc = cracks(n, 131, .015, 5)
    out('wood', c * (1 + .35 * sc)[..., None], .06 * a + .04 * b - .16 * pore - .08 * sc, 5, .42 + .07 * a + .18 * pore + .12 * sc)
def velvet():
    n = 1024; ins = cv2.imread(f'{ART}/carpet.png'); th = .5 + .5 * np.sin(np.arange(n) * np.pi / 2)[:, None] * np.sin(np.arange(n) * np.pi / 2)[None]
    x, y = grid(n); X, Y = (x * 3) % 1 - .5, (y * 3) % 1 - .5; X2, Y2 = ((x * 3 + .5) % 1) - .5, ((y * 3 + .5) % 1) - .5
    def orn(X, Y): R = np.hypot(X, Y * .8); A = np.arctan2(Y, X); return sm(.02, 0, np.abs(R - .16 - .07 * np.cos(4 * A))) + sm(.012, 0, np.abs(R - .30 - .05 * np.cos(8 * A))) + sm(.07, .055, R)
    o = np.clip(orn(X, Y) + orn(X2, Y2), 0, 1); f = fbm(n, 2.2, 151); f2 = fbm(n, .4, 152, 100)
    c = ramp(.45 + .1 * f + .06 * f2, [(0, '2a0509'), (.5, '5b0e17'), (1, '86202a')]); c = c * (1 - .5 * o[..., None]); out('velvet', c, .05 * f2 + .15 * blur(o, 1.5) + .03 * f, 5, .82 - .1 * o + .03 * f)
def fabric():  # neutral weave: normal/rough detail for costume
    n = 512; i = np.arange(n); w = np.sin(i * 2 * np.pi / 8); warp = np.abs(w)[None] * np.ones((n, 1)); weft = np.abs(w)[:, None] * np.ones((1, n)); chk = ((i[None] // 4 + i[:, None] // 4) % 2)
    h = np.where(chk, warp, weft).astype(np.float32) * .5 + .15 * fbm(n, 1.5, 161, 4); out('fabric', np.ones((n, n, 3), np.float32), h, 1.2, .72 + .05 * fbm(n, 2, 162))
def gold():
    n = 512; f = fbm(n, 2.1, 171); f2 = fbm(n, 1.0, 172, 20); d = sm(.3, 1.9, fbm(n, 2.3, 175)); sc = cracks(n, 176, .02, 6)
    c = ramp(.6 + .13 * f, [(0, '7a5222'), (.5, 'b07f36'), (1, 'dcae5c')]) * (1 - .55 * d)[..., None]; out('gold', c, .05 * f + .04 * f2 - .07 * d - .05 * sc, 5, .27 + .07 * f + .3 * d + .1 * sc, .97 - .25 * d)
def iron():
    n = 512; f = fbm(n, 1.8, 181); f2 = fbm(n, 1.0, 182, 20); d = sm(.6, 2, fbm(n, 2.1, 185))
    out('iron', ramp(.45 + .14 * f, [(0, '17150f'), (.6, '2d2a26'), (1, '4a443c')]) * (1 - d * .4)[..., None] + d[..., None] * .1 * col('8a4a20'), .09 * f + .05 * f2, 5, .5 + .08 * f + .25 * d, .85 - .5 * d)
def leather():
    n = 512; f = fbm(n, 1.4, 191, 14, 60); cre = 1 - sm(0, .5, np.abs(f)); g = fbm(n, 2.2, 192)
    out('leather', ramp(.45 + .12 * g, [(0, '24070a'), (.6, '4a1013'), (1, '6d2320')]) * (1 - .35 * cre)[..., None], -.22 * cre + .05 * g, 4, .48 + .08 * g + .12 * cre)
def table():
    N = 2048; y, x = np.mgrid[0:N, 0:N].astype(np.float32); x = (x - N / 2 + .5) / (N / 2); y = (y - N / 2 + .5) / (N / 2); R = np.hypot(x, y); A = np.arctan2(x, -y) % (2 * np.pi)
    a, b, rg = woodfn(N, 201, (1, 16)); base = .42 + .14 * a + .08 * b + .16 * (rg - .5); pore = sm(1.3, 2.4, b)
    def samp(src, ang, off):
        u = (x * np.cos(ang) + y * np.sin(ang)) * .5 + off; v = (-x * np.sin(ang) + y * np.cos(ang)) * .5 + off * 1.7
        return cv2.remap(src, ((u % 1) * (N - 1)).astype(np.float32), ((v % 1) * (N - 1)).astype(np.float32), cv2.INTER_LINEAR)
    t = np.zeros((N, N), np.float32); p = np.zeros_like(t); seam = np.ones_like(t); rr = np.random.default_rng(5)
    sec = (((A + np.pi / 8) % (2 * np.pi)) / (np.pi / 4)).astype(int)
    for s in range(8):
        ang = s * np.pi / 4; lx = x * np.cos(ang) + y * np.sin(ang); m = (sec == s) & (R > .4)
        # planks parallel to sector axis
        k = np.floor(lx / .13 + .5).astype(int)
        for q in np.unique(k[m]):
            mm = m & (k == q); o = rr.uniform(0, 1); t[mm] = samp(base, ang, o)[mm] + rr.uniform(-.07, .07); p[mm] = samp(pore, ang, o)[mm]
        e = np.abs((lx / .13 + .5) % 1 - .5); seam[m] = sm(0, .02, .5 - e)[m]
    sa = np.abs((A % (np.pi / 4)) - np.pi / 8) * R; seam = np.minimum(seam, np.where(R > .4, sm(0, .003, sa), 1))
    m = R <= .4; q = ((A / (np.pi / 8)).astype(int)); 
    for i in range(16): mm = m & (q == i); t[mm] = samp(base, i * np.pi / 8 + (.8 if i % 2 else -.8), i * .13)[mm] + (.10 if i % 2 else -.10)
    m2 = R < .25; t[m2] = samp(base, .4, .3)[m2] - .15
    rim = R > .955; t[rim] = samp(base, 0, .77)[rim] - .08
    c = ramp(t, [(0, '1a0c07'), (.35, '371c10'), (.65, '5a331c'), (1, '86552f')]) * (1 - .4 * p)[..., None] * (.35 + .65 * seam)[..., None]
    ink = cv2.resize(cv2.imread(f'{ART}/inlay.png', 0), (N, N), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    f = fbm(N, 2.2, 211); wear = sm(.2, 2, fbm(N, 2.4, 215)); sc = cracks(N, 221, .012, 9) + cracks(N, 231, .008, 14)
    g = ramp(.58 + .12 * f, [(0, '805823'), (.5, 'b98a40'), (1, 'e0b566')]) * (1 - .35 * wear)[..., None]
    c = c * (1 + .25 * sc - .12 * wear)[..., None]; i3 = ink[..., None]; c = c * (1 - i3) + g * i3
    halo = blur(ink, 2.2) * (1 - ink); c *= (1 - .45 * halo)[..., None]
    out('table', c, .05 * seam - .05 * p - .02 * sc + .06 * ink + .01 * f, 5, (.30 + .10 * wear + .15 * p + .12 * sc + .02 * f) * (1 - ink) + ink * (.28 + .22 * wear), ink * .95, q=90)
def art():
    for k in ('tap0', 'tap1', 'tap2', 'tap3', 'carpet'):
        im = cv2.imread(f'{ART}/{k}.png').astype(np.float32)[..., ::-1] / 255; H, W = im.shape[:2]; f = cv2.resize(fbm(1024, 2.4, 301 + len(k)), (W, H)); i = np.arange(W); jj = np.arange(H)
        th = (.9 + .1 * np.sin(i * np.pi / 2.2)[None] * np.sin(jj * np.pi / 2.2)[:, None]); save(k, im * (th * (1 + .09 * f))[..., None] * .95)
    for k in 'shdcr':
        im = cv2.imread(f'{ART}/glass_{k}.png').astype(np.float32)[..., ::-1] / 255; H, W = im.shape[:2]; f = cv2.resize(fbm(1024, 1.8, 320), (W, H)); save('glass_' + k, im * (1 + .12 * f)[..., None], 85)
    im = cv2.imread(f'{ART}/reel.png').astype(np.float32)[..., ::-1] / 255; save('reel', im, 90)
    im = cv2.imread(f'{ART}/cards.png').astype(np.float32)[..., ::-1] / 255; r = np.random.default_rng(1); save('cards', im + cv2.GaussianBlur(r.normal(0, 1, im.shape[:2]).astype(np.float32), (0, 0), 1)[..., None] * .03, 92)

def cloth_base(n, seed): f = fbm(n, 2.2, seed); f2 = fbm(n, .5, seed + 1, 60); return 1 + .10 * f + .05 * f2
def jester():
    n = 1024; x, y = grid(n); RD, VI, GO, BK, CR = col('9c1420'), col('3b1a66'), col('c08a2e'), col('120d12'), col('e6d6ae')
    # harlequin: 1 tile = 1 diamond column x 1 diamond row, thin gold seams and studs
    d = np.abs(x - .5) + np.abs(y - .5); k = sm(.496, .502, d)[..., None]; dd = np.abs(d - .5); c = RD * (1 - k) + BK * k
    inn = (sm(.018, .012, np.abs(d - .30)) * .55)[..., None]; c = c * (1 - inn) + (RD * .45) * inn
    se = sm(.020, .013, dd)[..., None]; c = c * (1 - se) + GO * .9 * se
    st = np.minimum(np.hypot(np.minimum(x, 1 - x), y - .5), np.hypot(x - .5, np.minimum(y, 1 - y))); st = sm(.050, .043, st)[..., None]; c = c * (1 - st) + col('e0b35a') * st
    save('j_harl', c * cloth_base(n, 401)[..., None], 90)
    # stripes: violet / gold / cream-edged, with a line of small diamonds on the violet
    u = x; c = np.where(((u < .5))[..., None], VI, GO); e = np.minimum(np.abs(u - .5), np.minimum(u, 1 - u)); l = sm(.030, .022, e)[..., None]; c = c * (1 - l) + CR * l; l2 = sm(.006, .002, np.abs(e - .055))[..., None]; c = c * (1 - .7 * l2) + BK * .7 * l2
    dm = np.abs(u - .25) / .07 + np.abs(((y * 4) % 1) - .5) / .34; m = sm(1.04, .96, dm)[..., None]; c = c * (1 - m) + GO * m
    save('j_strp', c * cloth_base(n, 411)[..., None], 90)
    # brocade violet & crimson
    for nm, b, hi in (('j_viol', VI, .75), ('j_crim', RD, .62)):
        def orn(X, Y): R = np.hypot(X, Y); A = np.arctan2(Y, X); return np.clip(sm(.02, 0, np.abs(R - .20 - .07 * np.cos(4 * A))) + sm(.05, .04, R) + sm(.014, 0, np.abs(R - .34 - .04 * np.cos(8 * A))), 0, 1)
        X, Y = (x * 4) % 1 - .5, (y * 4) % 1 - .5; o = orn(X, Y)[..., None]; save(nm, (b * (1 - o) + (b * hi + GO * .22) * o) * cloth_base(n, 421)[..., None], 90)
    f = fbm(n, 2.4, 431, 1, 1e9, (1, 6)); save('j_gold', ramp(.55 + .13 * f, [(0, '7a5018'), (.5, 'b9812a'), (1, 'e6bd63')]) * (cloth_base(n, 432)[..., None]), 90)
def mouth_v(u): return -.50 + .62 * u * u   # shared with jester.py
def mask():
    n = 1024; x, y = grid(n); u, v = x * 2 - 1, 1 - y * 2; f = fbm(n, 2.4, 451); cr = cracks(n, 455, .010, 3)
    c = ramp(.70 + .07 * f, [(0, 'b9ab97'), (.6, 'e6dccb'), (1, 'f6efe2')]) * (1 - .22 * cr)[..., None]
    def over(m, k, a=1.0):
        nonlocal c; m = (np.clip(m, 0, 1) * a)[..., None]; c = c * (1 - m) + (col(k) if isinstance(k, str) else k) * m
    g = lambda cx, cy, sx, sy: np.exp(-((np.abs(u) - cx) / sx) ** 2 - ((v - cy) / sy) ** 2)
    over(g(.42, .17, .26, .17), '6b5a62', .55); over(g(.17, -.10, .05, .2), '8b7c74', .35); over(g(.60, -.20, .05, .16), '8b7c74', .25); over(g(0, -.80, .2, .05), '8b7c74', .25)
    au = np.abs(u)
    # diamond marks through the eyes (crimson on one side, violet on the other)
    dm = np.abs(au - .42) / .115 + np.abs(v - .16) / np.where(v > .16, .47, .50); over(sm(1.03, .97, dm), np.where((u < 0)[..., None], col('8e1220'), col('3b1a66')), .95); over(sm(.035, .02, np.abs(dm - 1.02)), 'b78a38')
    # eye openings and liner
    ex = (au - .42) / .205; up = .150 * np.sqrt(np.clip(1 - ex ** 2, 0, 1)) * (1 + .25 * ex); lo = .085 * np.sqrt(np.clip(1 - ex ** 2, 0, 1)); ev = v - .155 - .045 * ex
    over(((ev < up + .040 * (1 - ex ** 2) + .012) & (ev > -lo - .022 * (np.abs(ex) < 1)) & (np.abs(ex) < 1.02)).astype(np.float32), '0c0708'); wing = sm(.02, .0, np.abs(ev - .02 - .28 * (ex - 1))) * (ex > .95) * (ex < 1.45); over(wing, '0c0708')
    # brows: thin arched
    bx = (au - .44) / .33; by = v - (.47 + .13 * (1 - bx ** 2) - .06 * bx * -1); over(sm(1, .6, np.abs(by) / (.024 * (1 - np.abs(bx) ** 3).clip(0) + 1e-4)) * (np.abs(bx) < 1), '120a0c')
    # cheeks
    over(sm(.115, .10, np.hypot((au - .66) * .8, v + .16)), 'b0202b', .92)
    # lips & teeth
    ml = mouth_v(u); W = .60; q = np.clip(1 - (u / W) ** 2, 0, 1); hu = .062 * q ** .8; hl = .070 * q ** .8; dy = v - ml
    upL = hu + (.050 + .022 * np.exp(-((au - .10) / .07) ** 2)) * q ** .55; loL = hl + .078 * q ** .6; over(((dy < upL) & (dy > -loL)).astype(np.float32), 'a3101c'); over(((dy < hu) & (dy > -hl)).astype(np.float32), '16060a')
    tw = .076; tx = (u + 5 * tw) % tw / tw; tb = sm(0, .12, np.minimum(tx, 1 - tx)); th = (dy < hu * .96) & (dy > -hl * .30 + .010 * np.cos(tx * 6.283)); over(th * tb * (au < W * .97), 'e9dcbb'); over(sm(.03, .0, np.abs(dy + loL * .72)) * q * (au < .25), 'd2505a', .5)
    tip = sm(.03, .018, np.hypot(au - .60, v - mouth_v(.60))); over(tip, 'a3101c')
    # forehead mark
    fd = np.abs(u) / .07 + np.abs(v - .74) / .13; over(sm(1.05, .95, fd), 'b78a38')
    save('j_mask', cv2.GaussianBlur(c.astype(np.float32), (0, 0), .8), 93)

if __name__ == '__main__':
    jobs = [jester, mask, stone_wall, stone_plain, floor, wood, velvet, fabric, gold, iron, leather, table, art]
    if len(sys.argv) > 3: jobs = [globals()[k] for k in sys.argv[3].split(',')]
    with Pool(4) as p: rs = [p.apply_async(j) for j in jobs]; [r.get() for r in rs]
